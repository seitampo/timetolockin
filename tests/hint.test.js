// Точная подсказка (site/hint): образец, причина, молчание, потеря кадра
import test from "node:test";
import assert from "node:assert";
import { CONFIG } from "../site/js/config.js";
import { EXERCISES } from "../site/js/exercises.js";
import { Coach } from "../site/js/coach.js";
import { mannequinPoints } from "../site/js/mannequin.js";
import { CAUSE } from "../site/hint/cause-model.js";
import { CAUSE_SQUAT } from "../site/hint/cause-model-squat.js";
import { KneeModel } from "../site/js/knee-model.js";
import { Judge, describeLeg } from "../site/hint/judge.js";

// Пороги тренера выключены: проверяем только модель. slips: ошибка в каждом повторе после пробного, null это пропажа из кадра
function play(slips, side = "right", id = "arm_back") {
  const judge = new Judge(id), quiet = Object.fromEntries(Object.entries(EXERCISES[id].errors).map(([key, { test, ...error }]) => [key, error]));
  const coach = new Coach({ ...EXERCISES[id], errors: quiet }, { reps: 99, hold: 0.5, leg: side }, CONFIG, { start: () => judge }), answers = [];
  judge.stand = () => coach.rest;
  let frame = 0, p = 0;
  const go = (seconds, target, slip) => { const from = p, count = Math.round(seconds * 25); for (let i = 1; i <= count; i += 1) { p = from + (target - from) * i / count; frame += 1; for (const e of coach.update(frame / 25, slip === null ? null : pose(id, p, side, slip), 640, 480)) if (e.type === "rep") answers.push(judge.last); } };
  const rep = (slip) => { go(1, 1, slip); go(0.8, 1, slip); go(1, 0, slip); go(0.6, 0, {}); };
  go(2, 0, {}); rep({});
  for (const slip of slips) { if (slip === null) { go(1, 0, null); go(2, 0, {}); } else rep(slip); }
  return { answers, coach, judge };
}
// heel: на сколько долей роста поднята пятка в глубине приседания
function pose(id, p, side, { heel = 0, ...slip }) {
  const points = mannequinPoints(id, p, side, slip);
  if (heel) for (const i of [29, 30]) points[i] = { ...points[i], y: points[i].y - heel * p };
  return points;
}
const kinds = (answers) => answers.map((a) => a.cause ?? a.kind);

for (const side of ["right", "left"]) test(`${side}: три повтора в образец, такой же повтор не ругаем, наклон называем`, () => {
  const { answers, coach } = play([{}, {}, {}, {}, { lean: 22 }], side);
  assert.deepEqual(kinds(answers), ["sample", "sample", "sample", "same", "lean_forward"]);
  assert.equal(coach.failedCount, 0);                                    // подсказка повтор не отменяет
  assert.equal(answers[4].own.length, answers[4].now.length); assert.ok(answers[4].at < answers[4].now.length);
});
test("пропал из кадра: повторы на месте, образец берём заново, но хватает одного", () => {
  const { answers, coach } = play([{}, {}, {}, null, {}, { lean: 22 }]);
  assert.deepEqual(kinds(answers), ["sample", "sample", "sample", "sample", "lean_forward"]);
  assert.equal(answers[3].need, 1); assert.equal(coach.reps.length, 5);
});
test("не уверена или рука ушла вбок: причину не называет", () => {
  const judge = new Judge("arm_back", { ...CAUSE, limit: 0.5 }), rep = { numbers: CAUSE.usual.flatMap(() => [0, 0, 0]), path: [] };
  judge.own = [rep];
  const answer = (c, bias) => { judge.model = { ...CAUSE, bias: CAUSE.classes.map((k) => (k === c ? bias : 0)) }; const path = [Object.fromEntries(["shoulder", "elbow", "wrist", "hip", "other_shoulder", "other_hip", "ear", "nose"].map((n) => [n, { x: 0, y: 0 }]))]; judge.own = [{ ...rep, path }]; return judge.compare({ ...rep, path }).kind; };
  assert.equal(answer("turn", 9), "cause"); assert.equal(answer("turn", 0.5), "unsure"); assert.equal(answer("reach", 9), "unsure"); assert.equal(answer(null, 9), "same");
  assert.equal(answer(null, 0.5), "same");
});
test("приседание: наклон и пятки называет, такой же повтор не ругает", () => {
  const { answers, coach } = play([{}, {}, {}, {}, { lean: 30 }, {}, { heel: 0.03 }], "right", "squat");
  assert.deepEqual(kinds(answers), ["sample", "sample", "sample", "same", "lean_forward", "same", "heels_up"]);
  assert.equal(coach.failedCount, 0);
  const { own, now, at } = answers.at(-1); assert.ok(now[at].heel.y > own[at].heel.y);      // на рисунке пятка этого повтора выше
});
test("приседание: про колено и про то, чего сбоку не видно, молчит", () => assert.deepEqual([...CAUSE_SQUAT.silent].sort(), ["knee_forward", "other"]));
test("приседание: числа те же, что у модели сайта", () => {
  const points = Array.from({ length: 40 }, (_, i) => Math.sin(i / 39 * Math.PI)).map((p) => { const at = mannequinPoints("squat", p * 0.7, "right", { lean: 8 * p }), j = {}; for (const [name, k] of Object.entries({ shoulder: 12, hip: 24, knee: 26, ankle: 28, heel: 30, toe: 32 })) j[name] = { x: at[k].x * 640, y: at[k].y * 480 }; return j; });
  const face = Math.sign(points[0].toe.x - points[0].heel.x), site = KneeModel.settings.exercises.squat, both = [describeLeg(points, face, 5, site), KneeModel.describe(points, face, 5, site)];
  both[0].forEach((n, i) => assert.ok(Math.abs(n - both[1][i]) < 1e-9));
});
for (const [id, slip, cause] of [["arm_back", { lean: 22 }, "lean_forward"], ["squat", { heel: 0.03 }, "heels_up"]]) test(`${id}: эталон ловит ошибку до образца и в образец её не берёт`, () => {
  const { answers } = play([slip, slip, {}, {}, {}, slip, {}], "right", id);
  assert.deepEqual(kinds(answers), [cause, cause, "sample", "sample", "sample", cause, "same"]);
  assert.ok(answers[0].early); assert.ok(!answers[5].early);
  const { own, now, at } = answers[0]; assert.deepEqual(Object.keys(own[at]).sort(), Object.keys(now[at]).sort());      // эталон можно нарисовать поверх попытки
  for (const p of Object.values(own[at])) assert.ok(Number.isFinite(p.x) && Math.abs(p.x) < 2 && Math.abs(p.y) < 4);
});
test("человек всегда двигается не как эталон: после трёх отказов берём как есть", () => {
  const slip = { lean: 22 };
  assert.deepEqual(kinds(play([slip, slip, slip, slip]).answers), ["lean_forward", "lean_forward", "lean_forward", "sample"]);
});
test("рука назад: эталон и образец отсчитываем от одного обычного движения", () => assert.deepEqual(CAUSE.template.usual, CAUSE.usual));
