// Точная подсказка (site/hint): образец, причина, молчание, потеря кадра
import test from "node:test";
import assert from "node:assert";
import { CONFIG } from "../site/js/config.js";
import { EXERCISES } from "../site/js/exercises.js";
import { Coach } from "../site/js/coach.js";
import { mannequinPoints } from "../site/js/mannequin.js";
import { CAUSE } from "../site/hint/cause-model.js";
import { Judge } from "../site/hint/judge.js";

const { errors } = EXERCISES.arm_back;
// Пороги тренера выключены: проверяем только модель. slips: ошибка в каждом повторе после пробного, null это пропажа из кадра
function play(slips, side = "right") {
  const judge = new Judge(), quiet = Object.fromEntries(Object.entries(errors).map(([key, { test, ...error }]) => [key, error]));
  const coach = new Coach({ ...EXERCISES.arm_back, errors: quiet }, { reps: 99, hold: 0.5, leg: side }, CONFIG, { start: () => judge }), answers = [];
  let frame = 0, p = 0;
  const go = (seconds, target, slip) => { const from = p, count = Math.round(seconds * 25); for (let i = 1; i <= count; i += 1) { p = from + (target - from) * i / count; frame += 1; for (const e of coach.update(frame / 25, slip === null ? null : mannequinPoints("arm_back", p, side, slip), 640, 480)) if (e.type === "rep") answers.push(judge.last); } };
  const rep = (slip) => { go(1, 1, slip); go(0.8, 1, slip); go(1, 0, slip); go(0.6, 0, {}); };
  go(2, 0, {}); rep({});
  for (const slip of slips) { if (slip === null) { go(1, 0, null); go(2, 0, {}); } else rep(slip); }
  return { answers, coach, judge };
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
  const judge = new Judge({ ...CAUSE, limit: 0.5 }), rep = { numbers: CAUSE.usual.flatMap(() => [0, 0, 0]), path: [] };
  judge.own = [rep];
  const answer = (c, bias) => { judge.model = { ...CAUSE, bias: CAUSE.classes.map((k) => (k === c ? bias : 0)) }; const path = [Object.fromEntries(["shoulder", "elbow", "wrist", "hip", "other_shoulder", "other_hip", "ear", "nose"].map((n) => [n, { x: 0, y: 0 }]))]; judge.own = [{ ...rep, path }]; return judge.compare({ ...rep, path }).kind; };
  assert.equal(answer("turn", 9), "cause"); assert.equal(answer("turn", 0.5), "unsure"); assert.equal(answer("reach", 9), "unsure"); assert.equal(answer(null, 9), "same");
});
