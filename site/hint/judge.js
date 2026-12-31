// Точная подсказка для «Руки назад». Стоит на месте обычной модели тренера, но в счёт повторов не вмешивается.
// Первые три повтора становятся личным образцом. Каждый следующий сравниваем с ним, ответ лежит в last:
//   { kind: "sample", count, need }                   повтор пошёл в образец
//   { kind: "same" | "cause" | "unsure", cause, own, now, at }
//     same    похоже на образец
//     cause   модель называет ошибку: cause это ключ из errors в exercises.js
//     unsure  движение другое, но причину модель назвать не берётся
//     own, now  позы образца и попытки на одних и тех же долях движения, at: где смотреть
// Веса и проверка: ml/cause.py и ml/plan_cause.md.
import { KneeModel } from "../js/knee-model.js";
import { CAUSE } from "./cause-model.js";

const LEVELS = [0.3, 0.45, 0.6, 0.75, 0.9, 1], PLACES = { bottom: LEVELS.length - 1, there: 2, back: 2 * LEVELS.length - 3 };   // сначала путь туда, потом обратно
const JOINTS = ["shoulder", "elbow", "wrist", "hip", "other_shoulder", "other_hip", "ear", "nose"];
const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;

export class Judge {
  constructor(model = CAUSE) { this.model = model; this.own = []; this.need = model.samples; this.last = null; }
  get full() { return this.own.length >= this.need; }

  // Тренер зовёт после каждого засчитанного повтора. Ему отвечаем «ошибок нет»: подсказку показывает страница
  look({ points, face, rest }) {
    const rep = { numbers: KneeModel.describe(points, face, rest, this.model), path: trace(points, face, rest) };
    if (this.full) this.last = this.compare(rep); else { this.own.push(rep); this.last = { kind: "sample", count: this.own.length, need: this.need }; }
    return { ready: false };
  }

  compare({ numbers, path }) {
    const { weights, bias, classes, silent, limit } = this.model;
    const extra = numbers.map((n, i) => n - average(this.own.map((o) => o.numbers[i])));
    const sums = weights.map((row, c) => bias[c] + row.reduce((sum, w, i) => sum + w * extra[i], 0)), top = Math.max(...sums), powers = sums.map((s) => Math.exp(s - top)), all = powers.reduce((a, b) => a + b, 0);
    const best = sums.indexOf(top), cause = classes[best], chance = powers[best] / all, sure = chance >= limit;
    const own = path.map((pose, k) => Object.fromEntries(JOINTS.map((name) => [name, ["x", "y"].map((axis) => average(this.own.map((o) => o.path[k][name][axis])))]).map(([name, [x, y]]) => [name, { x, y }])));
    const kind = !sure || silent.includes(cause) ? "unsure" : cause ? "cause" : "same";
    let at = PLACES.bottom;
    if (kind === "cause") {                                                    // показываем ту часть движения, которая убедила модель сильнее всего
      const part = (p) => average(extra.map((e, i) => (i % 3 === p ? e * weights[best][i] : 0)));
      at = [PLACES.bottom, PLACES.there, PLACES.back][[0, 1, 2].sort((a, b) => part(b) - part(a))[0]];
    } else if (kind === "unsure") {
      const apart = path.map((pose, k) => average(JOINTS.map((name) => Math.hypot(pose[name].x - own[k][name].x, pose[name].y - own[k][name].y))));
      at = apart.indexOf(Math.max(...apart));
    }
    return { kind, cause: kind === "cause" ? cause : null, chance, own, now: path, at };
  }

  // Человек пропадал из кадра или камеру сдвинули: старый образец уже не подходит. Если он был готов, хватит одного нового повтора
  forget() { this.need = Math.max(1, this.need - this.own.length); this.own = []; }
}

// Позы на заданных долях движения. Начало отсчёта это таз в начале повтора, x вперёд, y вверх, длина спины равна 1
function trace(points, face, rest) {
  const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const { hip, other_hip, shoulder, other_shoulder } = points[0], zero = middle(hip, other_hip), chest = middle(shoulder, other_shoulder), size = Math.hypot(chest.x - zero.x, chest.y - zero.y);
  const poses = points.map((j) => Object.fromEntries(JOINTS.map((name) => [name, { x: (j[name].x - zero.x) * face / size, y: (zero.y - j[name].y) / size }])));
  const arm = poses.map((p) => Math.atan2(p.shoulder.x - p.elbow.x, p.shoulder.y - p.elbow.y) * 180 / Math.PI), peak = arm.indexOf(Math.max(...arm)), share = arm.map((a) => (a - rest) / (arm[peak] - rest));
  const there = LEVELS.map((level) => Math.min(peak, share.findIndex((s) => s >= level))), back = LEVELS.map((level) => Math.max(peak, share.findLastIndex((s) => s >= level))).reverse();
  return [...there, ...back].map((i) => poses[i]);
}
