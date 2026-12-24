import test from "node:test";
import assert from "node:assert";
import { EXERCISES, RepCounter, framingProblem } from "../site/record/reps.js";

// Кривая: секунда покоя, потом повторы от rest до top по period секунд
function run(rest, top, count, period = 3, noise = 0) {
  const counter = new RepCounter();
  for (let t = 0; t < 1.5 + count * period + 1; t += 0.04) {
    const phase = (t - 1.5) / period, moving = phase > 0 && phase < count;
    const lift = moving ? Math.sin(Math.PI * (phase % 1)) ** 2 : 0;
    counter.update(t, rest + (top - rest) * lift + noise * Math.sin(t * 40));
  }
  return counter.reps;
}
test("считает повторы вверх и вниз", () => {
  assert.equal(run(90, 175, 5).length, 5);      // разгибание сидя
  assert.equal(run(175, 110, 5).length, 5);     // приседание
  assert.equal(run(90, 125, 5).length, 5);      // не довёл
  assert.equal(run(90, 175, 5, 1.2).length, 5); // рывком
});
test("дрожание точек не считается повтором", () => assert.equal(run(90, 90, 3, 3, 4).length, 0));
test("границы повтора охватывают движение", () => {
  const [rep] = run(90, 175, 1);
  assert.ok(rep.start >= 1.4 && rep.start < 2.1 && rep.end > 3.9 && rep.end < 4.7, JSON.stringify(rep));
});
test("замечает стопу у края", () => {
  const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
  assert.equal(framingProblem(points, "right"), null);
  points[32].y = 0.98;
  assert.match(framingProblem(points, "right"), /стопа/);
});
test("у каждого упражнения есть правильный вариант", () => {
  for (const e of Object.values(EXERCISES)) assert.ok(e.tasks.correct);
});
