// Сверка с Python на настоящих повторах. Примеры сначала надо сделать: python ml/tests/make_cases.py (скачает наборы, около 500 МБ).
// Без них эти проверки пропускаются. Как модель работает внутри тренера, проверяет tests/coach.test.js.
import baseTest from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import { KneeModel } from "../../site/js/knee-model.js";

const file = new URL("cases.json", import.meta.url), cases = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
const test = (name, check) => baseTest(name, { skip: cases ? false : "нет ml/tests/cases.json" }, check);

test("в браузере получаются те же числа, что при обучении", () => {
  for (const [exercise, model] of Object.entries(KneeModel.settings.exercises)) for (const c of cases[exercise]) {
    KneeModel.describe(c.points, c.face, c.rest, model).forEach((n, i) => assert.ok(Math.abs(n - c.numbers[i]) < 0.01, `${exercise}: ${n} и ${c.numbers[i]}`));
  }
});

test("первый повтор образец, такой же второй не ошибка", () => {
  const judge = KneeModel.start("squat");
  assert.deepStrictEqual(judge.look(cases.squat[0]), { ready: false });
  const second = judge.look(cases.squat[0]);
  assert.strictEqual(second.ready, true); assert.strictEqual(second.wrong, false);
});

test("сильный наклон спины считается ошибкой, и причина названа", () => {
  const judge = KneeModel.start("squat"), good = cases.squat[0];
  judge.look(good);
  const bent = { ...good, points: good.points.map((j, i) => {                   // наклоняем спину ещё на 25 градусов в нижней точке
    const angle = 25 / 57.3 * Math.sin(Math.PI * i / good.points.length) * good.face, x = j.shoulder.x - j.hip.x, y = j.shoulder.y - j.hip.y;
    return { ...j, shoulder: { x: j.hip.x + x * Math.cos(angle) - y * Math.sin(angle), y: j.hip.y + x * Math.sin(angle) + y * Math.cos(angle) } };
  }) };
  const result = judge.look(bent);
  assert.strictEqual(result.wrong, true); assert.strictEqual(result.sure, true); assert.strictEqual(result.cause, "trunk");
});

test("рука в сторону: сильно согнутый локоть считается ошибкой, и причина названа", () => {
  const judge = KneeModel.start("arm_side"), good = cases.arm_side[0];
  judge.look(good);
  assert.strictEqual(judge.look(good).wrong, false);
  const bent = { ...good, points: good.points.map((j) => {                       // поворачиваем предплечье на 60 градусов вокруг локтя
    const angle = 60 / 57.3 * good.face, x = j.wrist.x - j.elbow.x, y = j.wrist.y - j.elbow.y;
    return { ...j, wrist: { x: j.elbow.x + x * Math.cos(angle) - y * Math.sin(angle), y: j.elbow.y + x * Math.sin(angle) + y * Math.cos(angle) } };
  }) };
  const result = judge.look(bent);
  assert.strictEqual(result.wrong, true); assert.strictEqual(result.cause, "elbow");
});

test("для упражнения без модели возвращается null", () => assert.strictEqual(KneeModel.start("raise"), null));
