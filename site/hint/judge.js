// Точная подсказка для «Руки назад» и «Приседания». Стоит на месте обычной модели тренера, но в счёт повторов не вмешивается.
// Эталон, то есть верное движение других людей, уже лежит в весах и работает с первого повтора. Личный образец из трёх повторов
// подстраивает его под человека, и дальше сравниваем с ним. Повтор, где эталон уверенно видит ошибку, в образец не идёт. Ответ лежит в last:
//   { kind: "sample", count, need, own }              повтор пошёл в образец. own: эталон спорил три раза подряд, берём движение человека как есть
//   { kind: "cause", early: true, cause, ... }        образца ещё нет, ошибку назвал эталон, own это его поза
//   { kind: "same" | "cause" | "unsure", cause, own, now, at }
//     same    похоже на образец. sure: false значит, что ошибки не видно, но уверенности нет (только у «Руки назад», см. calm в модели)
//     cause   модель называет ошибку: cause это ключ из errors в exercises.js
//     unsure  движение другое, но причину модель назвать не берётся
//     own, now  позы образца и попытки на одних и тех же долях движения, at: где смотреть
// Веса и проверка: ml/cause.py и ml/plan_cause.md, для приседания ml/cause_squat.py и ml/plan_cause_squat.md, для эталона ml/template.py и ml/plan_template.md.
import { DEG, bodyAngles } from "../js/geometry.js";
import { KneeModel } from "../js/knee-model.js";
import { CAUSE } from "./cause-model.js";
import { CAUSE_SQUAT } from "./cause-model-squat.js";

const LEVELS = [0.3, 0.45, 0.6, 0.75, 0.9, 1], PLACES = { bottom: LEVELS.length - 1, there: 2, back: 2 * LEVELS.length - 3 };   // сначала путь туда, потом обратно
// Какие точки рисуем, где начало отсчёта и что двигается. У приседания на месте стоит стопа, у руки назад таз
const ARM = {
  joints: ["shoulder", "elbow", "wrist", "hip", "other_shoulder", "other_hip", "ear", "nose"],
  zero: (j) => middle(j.hip, j.other_hip), chest: (j) => middle(j.shoulder, j.other_shoulder), pelvis: (j) => middle(j.hip, j.other_hip),
  main: (p) => Math.atan2(p.shoulder.x - p.elbow.x, p.shoulder.y - p.elbow.y) * DEG,
  bones: [["hip"], ["other_hip"], ["shoulder", "hip"], ["other_shoulder", "other_hip"], ["elbow", "shoulder"], ["wrist", "elbow"], ["ear", "shoulder"], ["nose", "ear"]],      // от какой точки откладываем каждую
};
const LEG = {
  joints: ["ear", "shoulder", "hip", "knee", "ankle", "heel", "toe"],
  zero: (j) => j.ankle, chest: (j) => j.shoulder, pelvis: (j) => j.hip,
  main: (p) => bodyAngles(Object.fromEntries(Object.entries(p).map(([name, { x, y }]) => [name, { x, y: -y }])), 1).knee,
  bones: [["ankle"], ["heel", "ankle"], ["toe", "ankle"], ["knee", "ankle"], ["hip", "knee"], ["shoulder", "hip"], ["ear", "shoulder"]],
};
const MODELS = { arm_back: CAUSE, squat: CAUSE_SQUAT };
const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;

export class Judge {
  constructor(exercise = "arm_back", model = MODELS[exercise]) { this.model = model; this.body = model.main === "knee" ? LEG : ARM; this.own = []; this.need = model.samples; this.last = null; this.refused = 0; this.stand = null; }
  // stand: функция, которая отдаёт углы тренера в исходном положении. От них эталон приседания отсчитывает наклон
  get full() { return this.own.length >= this.need; }

  // Тренер зовёт после каждого засчитанного повтора. Ему отвечаем «ошибок нет»: подсказку показывает страница
  look({ points, face, rest }) {
    const rep = { numbers: (this.body === LEG ? describeLeg : KneeModel.describe)(points, face, rest, this.model), path: trace(this.body, points, face, rest) };
    const own = this.refused >= this.model.template.refusals, early = this.full || own ? null : this.check(points, face, rest, rep);      // own: человек всегда двигается не как эталон, берём как есть
    if (this.full) this.last = this.compare(rep);
    else if (early) { this.refused += 1; this.last = early; }
    else { this.refused = 0; this.own.push(rep); this.last = { kind: "sample", count: this.own.length, need: this.need, own }; }
    return { ready: false };
  }

  // Повтор против эталона. null: ошибки не видно или уверенности нет
  check(points, face, rest, { numbers, path }) {
    const { template, other } = this.model, { stand, usual } = template;
    let extra = numbers;
    if (stand) { const still = this.stand(); extra = describeLeg(points, face, rest, { other, usual }).map((n, i) => n - still[other[Math.floor(i / 3)]]); }      // по три числа на угол
    const { best, cause, chance } = this.guess(extra, template);
    if (!cause || chance < this.model.limit || this.model.silent.includes(cause)) return null;
    return { kind: "cause", early: true, cause, chance, own: path.map((pose) => ideal(this.body, template, pose, path[0])), now: path, at: this.place(extra, template.weights[best]) };
  }

  guess(extra, { weights, bias }) {
    const sums = weights.map((row, c) => bias[c] + row.reduce((sum, w, i) => sum + w * extra[i], 0)), top = Math.max(...sums), powers = sums.map((s) => Math.exp(s - top)), best = sums.indexOf(top);
    return { best, cause: this.model.classes[best], chance: powers[best] / powers.reduce((a, b) => a + b, 0) };
  }

  // Показываем ту часть движения, которая убедила модель сильнее всего
  place(extra, weights) {
    const part = (p) => average(extra.map((e, i) => (i % 3 === p ? e * weights[i] : 0)));
    return [PLACES.bottom, PLACES.there, PLACES.back][[0, 1, 2].sort((a, b) => part(b) - part(a))[0]];
  }

  compare({ numbers, path }) {
    const { weights, silent, limit } = this.model, { joints } = this.body;
    const extra = numbers.map((n, i) => n - average(this.own.map((o) => o.numbers[i])));
    const { best, cause, chance } = this.guess(extra, this.model), sure = chance >= limit;
    const own = path.map((pose, k) => Object.fromEntries(joints.map((name) => [name, ["x", "y"].map((axis) => average(this.own.map((o) => o.path[k][name][axis])))]).map(([name, [x, y]]) => [name, { x, y }])));
    const kind = !cause && (sure || this.model.calm) ? "same" : !sure || silent.includes(cause) ? "unsure" : "cause";
    let at = PLACES.bottom;
    if (kind === "cause") at = this.place(extra, weights[best]);
    else if (kind === "unsure") {
      const apart = path.map((pose, k) => average(joints.map((name) => Math.hypot(pose[name].x - own[k][name].x, pose[name].y - own[k][name].y))));
      at = apart.indexOf(Math.max(...apart));
    }
    return { kind, sure, cause: kind === "cause" ? cause : null, chance, own, now: path, at };
  }

  // Человек пропадал из кадра или камеру сдвинули: старый образец уже не подходит. Если он был готов, хватит одного нового повтора
  forget() { this.refused = 0; this.need = Math.max(1, this.need - this.own.length); this.own = []; }
}

// Позы на заданных долях движения. Начало отсчёта это таз (рука) или лодыжка (приседание) в начале повтора, x вперёд, y вверх, длина спины равна 1
function trace(body, points, face, rest) {
  const zero = body.zero(points[0]), chest = body.chest(points[0]), pelvis = body.pelvis(points[0]), size = Math.hypot(chest.x - pelvis.x, chest.y - pelvis.y);
  const poses = points.map((j) => Object.fromEntries(body.joints.map((name) => [name, { x: (j[name].x - zero.x) * face / size, y: (zero.y - j[name].y) / size }])));
  const main = poses.map(body.main), peak = main.indexOf(Math.max(...main)), share = main.map((a) => (a - rest) / (main[peak] - rest));
  const there = LEVELS.map((level) => Math.min(peak, share.findIndex((s) => s >= level))), back = LEVELS.map((level) => Math.max(peak, share.findLastIndex((s) => s >= level))).reverse();
  return [...there, ...back].map((i) => poses[i]);
}

// Поза эталона при том же угле, что у человека, с длинами его собственных костей: рост и пропорции на рисунке не мешают
function ideal(body, { grid, joints, poses }, pose, first) {
  const angle = Math.min(grid.at(-1), Math.max(grid[0], body.main(pose))), i = Math.min(grid.length - 2, grid.findLastIndex((g) => g <= angle)), v = (angle - grid[i]) / (grid[i + 1] - grid[i]);
  const point = (name) => { const k = joints.indexOf(name), [a, b] = [poses[i][k], poses[i + 1][k]]; return { x: a[0] + (b[0] - a[0]) * v, y: a[1] + (b[1] - a[1]) * v }; };
  const zero = { x: 0, y: 0 }, result = {};
  for (const [name, from] of body.bones) {
    const to = point(name), start = from ? point(from) : zero, own = from ? first[from] : zero, long = Math.hypot(first[name].x - own.x, first[name].y - own.y), size = Math.hypot(to.x - start.x, to.y - start.y) || 1, at = from ? result[from] : zero;
    result[name] = { x: at.x + (to.x - start.x) / size * long, y: at.y + (to.y - start.y) / size * long };
  }
  return result;
}

// То же, что KneeModel.describe, но видит ещё и стопу: модель на сайте её не знает, а менять её ради пробы нельзя. Совпадение проверяет тест.
// Глубже, чем просит игра, модель не училась, поэтому такие кадры пропускаем, как в ml/cause_squat.py
export function describeLeg(points, face, rest, { other, usual }, cap = 75) {
  let angles = points.map((joints) => bodyAngles(joints, face));
  const shallow = angles.filter((a) => a.knee <= cap);
  if (shallow.length >= 12) angles = shallow;
  const knee = angles.map((a) => a.knee), top = Math.max(...knee), share = knee.map((k) => (k - rest) / (top - rest));
  const cross = (level, first) => {
    const i = first ? share.findIndex((s) => s >= level) : share.findLastIndex((s) => s >= level), j = first ? i - 1 : i + 1;
    return j < 0 || j >= share.length ? i : i + (j - i) * (share[i] - level) / (share[i] - share[j]);
  };
  return other.flatMap((name, k) => {
    const extra = angles.map((a, i) => a[name] - usual[k].reduce((sum, c, power) => sum + c * (knee[i] / 100) ** power, 0));
    const at = (place) => { const i = Math.floor(place), next = Math.min(i + 1, extra.length - 1); return extra[i] + (extra[next] - extra[i]) * (place - i); };
    return [average(extra.filter((_, i) => share[i] >= 0.9)), ...[true, false].map((first) => average(KneeModel.settings.levels.map((level) => at(cross(level, first)))))];
  });
}
