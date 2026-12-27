// Запуск всех тестов: node --test
import test from "node:test";
import assert from "node:assert";
import { CONFIG } from "../site/js/config.js";
import { EXERCISES } from "../site/js/exercises.js";
import { Coach } from "../site/js/coach.js";
import { KneeModel } from "../site/js/knee-model.js";
import { mannequinPoints } from "../site/js/mannequin.js";
import { check } from "./people.js";

const FPS = 25;
// Человечек выполняет сценарий. steps: [секунды, куда прийти p, ошибка]. p между шагами меняется плавно.
function play(exercise, steps, { reps = 3, hold = 1, leg = "right", noise = 0, change, model = null } = {}) {
  const coach = new Coach(EXERCISES[exercise], { reps, hold, leg }, CONFIG, model), events = [];
  let p = 0, frame = 0;
  for (const [seconds, target, slip = {}] of steps) {
    const from = p, count = Math.round(seconds * FPS);
    for (let i = 1; i <= count; i += 1) {
      p = from + ((target - from) * i) / count; frame += 1;
      let points = mannequinPoints(exercise, p, leg, { part: coach.part, ...slip });
      if (noise) points = points.map((q, n) => ({ ...q, x: q.x + Math.sin(frame * 1.7 + n) * noise, y: q.y + Math.cos(frame * 2.3 + n) * noise }));
      if (change) points = change(points, frame / FPS);
      events.push(...coach.update(frame / FPS, points, 640, 480));
    }
  }
  return { coach, events, types: events.map((e) => e.type) };
}
const start = [[2, 0], [1, 1], [1, 1], [1, 0], [0.6, 0]];          // замер, пробный повтор, вернулся
const good = [[1, 1], [1.4, 1], [1, 0], [0.6, 0]];
const names = Object.keys(EXERCISES);

for (const id of names) for (const leg of ["left", "right"]) {
  test(`${id}, ${leg}: три чистых повтора`, () => {
    const { coach } = play(id, [...start, ...good, ...good, ...good], { leg });
    assert.equal(coach.phase, "done"); assert.equal(coach.reps.length, 3); assert.equal(coach.failedCount, 0);
  });
}
test("дрожание точек не мешает считать", () => {
  for (const id of names) { const { coach } = play(id, [...start, ...good, ...good, ...good], { noise: 0.004 }); assert.equal(coach.reps.length, 3, id); }
});
test("просто сидит и дрожит: повторов нет", () => {
  for (const id of names) assert.equal(play(id, [...start, [20, 0]], { noise: 0.005 }).coach.reps.length, 0, id);
});

const SLIPS = [["seated", { lean: 25 }, "lean_back"], ["seated", { hipLift: 22 }, "hip_lift"], ["raise", { knee: 40 }, "knee_bend"], ["squat", { lean: 34 }, "lean_forward"], ["squat", { heel: 28 }, "heels_up"],
  ["arm_side", { lean: 18 }, "lean_away"], ["arm_side", { elbow: 50 }, "elbow_bend"], ["arm_back", { lean: 20 }, "lean_forward"], ["arm_back", { elbow: 50 }, "elbow_bend"],
  ["fist", { finger: 1 }, "finger_out"], ["fist", { tilt: 40 }, "wrist_tilt"], ["pinch", { wrong: 1 }, "other_finger"], ["pinch", { tilt: 40 }, "wrist_tilt"]];
for (const [id, slip, key] of SLIPS) test(`${id}: ошибка ${key} не засчитывается, следующий хороший повтор засчитывается`, () => {
  const wrong = play(id, [...start, [1, 1, slip], [1.4, 1, slip], [1, 0, slip], [0.6, 0]]);
  assert.equal(wrong.coach.reps.length, 0); assert.deepEqual(wrong.coach.failed, { [key]: 1 }); assert.ok(!wrong.types.includes("hit"));
  const { coach } = play(id, [...start, [1, 1, slip], [1.4, 1, slip], [1, 0, slip], [0.6, 0], ...good]);
  assert.equal(coach.reps.length, 1); assert.equal(coach.misses, 0);
});
test("плечо к уху: камера видит это плохо, поэтому совет, а повтор засчитан", () => {
  const s = { shrug: 20 }, { coach, events } = play("arm_side", [...start, [1, 1, s], [1.4, 1, s], [1, 0, s], [0.6, 0]]);
  assert.equal(coach.reps.length, 1); assert.equal(coach.failedCount, 0); assert.ok(events.some((e) => e.type === "advice" && e.key === "shrug"));
});
test("касания: пальцы идут по кругу, каждый до касания", () => {
  const rounds = Array(5).fill(good).flat(), order = [], coach = new Coach(EXERCISES.pinch, { reps: 5, hold: 1, leg: "right" }, CONFIG);
  let p = 0, frame = 0;
  for (const [seconds, target] of [...start, ...rounds]) { const from = p, count = seconds * FPS; for (let i = 1; i <= count; i += 1) { p = from + ((target - from) * i) / count; frame += 1; const part = coach.part; if (coach.update(frame / FPS, mannequinPoints("pinch", p, "right", { part }), 640, 480).some((e) => e.type === "rep")) order.push(part); } }
  assert.deepEqual(order, [0, 1, 2, 3, 0]); assert.equal(coach.failedCount, 0);
});
test("касания: кулак вместо касания не засчитывается, хотя кончики пальцев рядом", () => {
  const coach = new Coach(EXERCISES.pinch, { reps: 3, hold: 1, leg: "right" }, CONFIG); let p = 0, frame = 0;
  const run = (steps, id) => { for (const [seconds, target] of steps) { const from = p, count = seconds * FPS; for (let i = 1; i <= count; i += 1) { p = from + ((target - from) * i) / count; frame += 1; coach.update(frame / FPS, mannequinPoints(id, p, "right", { part: coach.part }), 640, 480); } } };
  run(start, "pinch"); run(good, "fist"); assert.equal(coach.reps.length, 0); assert.equal(coach.failedCount, 1);
  run(good, "pinch"); assert.equal(coach.reps.length, 1);
});
test("палец, который не сгибается после травмы, видно в пробном повторе, и его не ругаем", () => {
  const stiff = { finger: 0.6 }, rep = (s) => [[1, 1, s], [1.4, 1, s], [1, 0, s], [0.6, 0, s]];
  assert.equal(play("fist", [[2, 0], ...rep(stiff), ...rep(stiff), ...rep(stiff)], { reps: 2 }).coach.reps.length, 2);
  assert.deepEqual(play("fist", [...start, ...rep(stiff)]).coach.failed, { finger_out: 1 });
});
test("кулак: ладонь раскрыта не до конца, это совет, а повторы засчитаны", () => {
  const half = [[1, 1], [1.4, 1], [1, 0.15], [0.3, 0.15]], pause = [[1, 1], [1.4, 1], [1, 0.15], [4, 0.15]], slow = [[1, 1], [1.4, 1], [1, 0.15], [2, 0.15], [0.5, 0]], advice = (r) => r.events.filter((e) => e.type === "advice").map((e) => e.key);
  for (const steps of [[...half, ...good], [...pause, ...good]]) { const r = play("fist", [...start, ...steps]); assert.deepEqual(advice(r), ["half_open"]); assert.equal(r.coach.reps.length, 2); assert.equal(r.coach.failedCount, 0); }
  assert.deepEqual(advice(play("fist", [...start, ...slow, ...good])), []);                       // раскрыл медленно, но до конца
  const stiff = [[1, 1], [1.4, 1], [1, 0.15], [0.6, 0.15]];                                     // ладонь и в начале не раскрывалась
  assert.deepEqual(advice(play("fist", [[0.5, 0.15], [2, 0.15], [1, 1], [1, 1], [1, 0.15], [0.6, 0.15], ...stiff, ...stiff])), []);
});
test("ладонь ребром и слишком далеко, спиной или боком вместо лица: причина названа", () => {
  const near = (scale) => (pts) => pts.map((q) => ({ ...q, x: 0.5 + (q.x - 0.5) * scale[0], y: 0.5 + (q.y - 0.5) * scale[1] }));
  assert.equal(play("fist", [[3, 0]], { change: near([0.3, 1]) }).coach.problem, "edgeOn");
  assert.equal(play("fist", [[3, 0]], { change: near([0.2, 0.2]) }).coach.problem, "far");
  assert.equal(play("arm_side", [[3, 0]], { change: near([0.3, 1]) }).coach.problem, "sideways");
});
test("после ошибки удержание сбрасывается, пока нога не вернётся", () => {
  const { coach } = play("seated", [...start, [1, 1], [0.6, 1], [0.5, 1, { lean: 25 }], [2, 1]], { hold: 2 });
  assert.equal(coach.mistake, "lean_back"); assert.equal(coach.holdProgress, 0); assert.equal(coach.step, "back");
});
test("рывок вверх и падение вниз не засчитываются", () => {
  const { coach } = play("seated", [...start, [0.12, 1], [1.4, 1], [1, 0], [0.6, 0], [1, 1], [1.4, 1], [0.1, 0], [0.8, 0]]);
  assert.deepEqual(coach.failed, { fast: 1, drop: 1 }); assert.equal(coach.reps.length, 0);
});
test("совет не портит повтор: слишком высоко поднятая нога засчитывается", () => {
  const { coach, types } = play("raise", [...start, [1.5, 1.7], [1.4, 1.7], [1.5, 0], [0.6, 0]]);
  assert.equal(coach.reps.length, 1); assert.ok(types.includes("advice"));
});
test("много ошибок подряд: упражнение заканчивается, чтобы не перегрузить колено", () => {
  const slip = { lean: 25 }, wrong = [[1, 1, slip], [1.4, 1, slip], [1, 0], [0.6, 0]];
  const { coach } = play("seated", [...start, ...Array(6).fill(wrong).flat()]);
  assert.equal(coach.phase, "done"); assert.equal(coach.enough, true); assert.equal(coach.reps.length, 0);
});
test("не дошёл или рано опустил: не считаем, после трёх раз цель легче", () => {
  const short = [[1, 0.6], [0.5, 0.6], [1, 0], [0.6, 0]];
  const { coach, types } = play("seated", [...start, ...short, ...short, ...short]);
  assert.equal(coach.reps.length, 0); assert.equal(coach.misses, 3); assert.ok(types.includes("easier"));
  const early = play("seated", [...start, [1, 1], [0.8, 1], [1, 0], [0.6, 0]], { hold: 3 });
  assert.equal(early.events.find((e) => e.type === "miss").reason, "hold");
});
test("цель личная: кто выпрямляет ногу наполовину, тоже занимается", () => {
  const half = [[1, 0.5], [1.4, 0.5], [1, 0], [0.6, 0]];
  assert.equal(play("seated", [[2, 0], ...half, ...half, ...half, ...half]).coach.phase, "done");
});
test("цель не выше предела упражнения", () => {
  const { coach } = play("raise", [[2, 0], [1.5, 1.6], [1, 1.6], [1.5, 0]]);
  assert.equal(coach.range, EXERCISES.raise.cap);
});
test("стоит лицом, ушёл из кадра, не та нога: занятие не начинается и причина названа", () => {
  const front = play("squat", [[3, 0]], { change: (pts) => { const q = [...pts]; q[11] = { ...q[11], x: q[11].x + 0.1 }; q[12] = { ...q[12], x: q[12].x - 0.1 }; return q; } });
  assert.equal(front.coach.problem, "front");
  assert.equal(play("seated", [[3, 0]], { change: () => null }).coach.problem, "nobody");
  assert.equal(play("seated", [[3, 0]], { change: (pts) => pts.map((q) => ({ ...q, y: q.y + 0.4 })) }).coach.problem, "edge");
  const coach = new Coach(EXERCISES.seated, { reps: 3, hold: 1, leg: "left" }, CONFIG);
  for (let i = 0; i < 75; i += 1) coach.update(i / FPS, mannequinPoints("seated", 0, "right"), 640, 480);
  assert.equal(coach.problem, "otherSide");
});
test("пропал из кадра посреди повтора: пауза, повтор не засчитан и не наказан", () => {
  const { coach } = play("seated", [...start, [1, 1], [2, 1], [1, 0], [0.6, 0], ...good], { hold: 1.5, change: (pts, t) => (t > 7 && t < 9 ? null : pts) });
  assert.equal(coach.misses, 0); assert.equal(coach.problem, null); assert.ok(coach.reps.length <= 1);
});
test("пропал из кадра и сел чуть иначе: счёт продолжается", () => {
  const rep = [[1.2, 1], [1.8, 1], [1.2, 0.35], [1.2, 0.35]];
  const { coach } = play("seated", [...start, ...good, [2, 0.35], [3.5, 0.35], ...rep, ...rep], { hold: 1, reps: 9, change: (pts, t) => (t > 11 && t < 13 ? null : pts) });
  assert.equal(coach.misses, 0); assert.equal(coach.reps.length, 3);
});
test("движения 27 реальных людей: засчитан каждый повтор", () => {
  for (const id of ["seated", "raise"]) { const t = check(id); assert.equal(t.people.size, 27); assert.deepEqual(t.wrong, [], id); }
});

const bent = (lean) => [[1, 1, { lean }], [1.4, 1, { lean }], [1, 0, { lean }], [0.6, 0]];
test("модель: одинаковые хорошие приседания засчитаны без замечаний", () => {
  const { coach, types } = play("squat", [...start, ...good, ...good, ...good], { noise: 0.002, model: KneeModel });
  assert.equal(coach.reps.length, 3); assert.ok(!types.includes("advice"));
});
test("модель замечает наклон, который простое правило пропускает", () => {
  const steps = [...start, ...good, ...good, ...bent(19)];
  assert.equal(play("squat", steps).coach.reps.length, 3);                       // без модели засчитали все три
  const { coach } = play("squat", steps, { model: KneeModel });
  assert.equal(coach.reps.length, 2); assert.deepEqual(coach.failed, { lean_forward: 1 });
});
test("модель сомневается: повтор засчитан, но совет дан", () => {
  const found = [6, 8, 10, 12, 14].map((lean) => play("squat", [...start, ...good, ...good, ...bent(lean), ...good], { reps: 9, model: KneeModel }))
    .find(({ coach, events }) => coach.failedCount === 0 && events.some((e) => e.type === "advice" && e.late && e.key === "lean_forward"));
  assert.ok(found); assert.equal(found.coach.reps.length, 4);
});
test("пропал из кадра: модель берёт личный образец заново", () => {
  let forgot = 0;
  const model = { start: (id) => { const judge = KneeModel.start(id); return { look: (rep) => judge.look(rep), forget() { forgot += 1; judge.forget(); } }; } };
  const run = (change) => play("squat", [...start, ...good, [3, 0], ...good, ...good], { reps: 9, model, change }).coach;
  assert.equal(run().reps.length, 3); assert.equal(forgot, 0);
  assert.equal(run((pts, t) => (t > 10 && t < 11.2 ? null : pts)).reps.length, 3); assert.ok(forgot > 0);
});
test("для сидя и лёжа модели пока нет, работают правила", () => {
  for (const id of ["seated", "raise"]) assert.equal(new Coach(EXERCISES[id], { reps: 3, hold: 1, leg: "right" }, CONFIG, KneeModel).judge, null);
});

// ---------- левая и правая рука ----------
// hand(секунда): что говорит модель кисти, от -1 левая до 1 правая. mirror: в кадре другая рука, то есть зеркальные точки
function showHand(id, leg, steps, hand, { reps = 3 } = {}) {
  const coach = new Coach(EXERCISES[id], { reps, hold: 1, leg }, CONFIG), events = []; let p = 0, frame = 0;
  for (const [seconds, target] of steps) { const from = p, count = Math.round(seconds * FPS); for (let i = 1; i <= count; i += 1) { p = from + ((target - from) * i) / count; frame += 1; const h = hand(frame / FPS, frame); events.push(...coach.update(frame / FPS, h === null ? null : mannequinPoints(id, p, h < 0 ? "left" : "right", { part: coach.part }), 640, 480, h ?? 0)); } }
  return { coach, events };
}
const reps3 = [...start, ...good, ...good, ...good];
for (const id of ["fist", "pinch"]) {
  test(`${id}: другая рука не засчитывается, и видно, какую показать`, () => {
    for (const [leg, other, need] of [["right", -0.95, "needRight"], ["left", 0.95, "needLeft"]]) {
      const { coach } = showHand(id, leg, reps3, () => other);
      assert.equal(coach.reps.length, 0); assert.equal(coach.problem, need); assert.ok(coach.wrongHand); assert.ok(coach.checks.some((c) => !c.ok && c.text === coach.body.sides[leg]));
      const right = showHand(id, leg, reps3, () => -other); assert.equal(right.coach.reps.length, 3); assert.equal(right.coach.phase, "done");
    }
  });
  test(`${id}: сменил руку посреди занятия, счёт стоит, вернул и продолжил`, () => {
    const away = [[1, 0]], begin = [...start, ...good], seconds = begin.reduce((sum, [s]) => sum + s, 0), swap = [...away, ...good, ...good], gone = seconds + 0.4, back = seconds + swap.reduce((sum, [s]) => sum + s, 0);
    const { coach, events } = showHand(id, "right", [...begin, ...swap, [2.5, 0], ...good], (t) => (t > seconds && t < gone ? null : t >= gone && t < back ? -0.95 : 0.95));
    assert.equal(coach.reps.length, 2); assert.ok(events.some((e) => e.type === "problem" && e.problem === "needRight")); assert.equal(coach.failedCount, 0);
  });
  test(`${id}: модель изредка путает руку, занятие не прерывается`, () => {
    const { coach, events } = showHand(id, "right", reps3, (_, frame) => 0.95); assert.equal(coach.reps.length, 3);
    const c = new Coach(EXERCISES[id], { reps: 3, hold: 1, leg: "right" }, CONFIG); let p = 0, frame = 0, problems = 0;
    for (const [s, target] of reps3) { const from = p, count = Math.round(s * FPS); for (let i = 1; i <= count; i += 1) { p = from + ((target - from) * i) / count; frame += 1; problems += c.update(frame / FPS, mannequinPoints(id, p, "right", { part: c.part }), 640, 480, frame % 12 < 2 ? -0.9 : 0.95).filter((e) => e.type === "problem").length; } }
    assert.equal(c.reps.length, 3); assert.equal(problems, 0); assert.ok(!events.some((e) => e.type === "problem"));
  });
}
test("рука неизвестна, например на странице без нового кода: считаем как раньше", () => { assert.equal(showHand("fist", "left", reps3, () => 0).coach.reps.length, 3); });
test("плечо: движение другой рукой не засчитывается", () => {
  for (const id of ["arm_side", "arm_back"]) for (const [leg, other] of [["left", "right"], ["right", "left"]]) {
    const coach = new Coach(EXERCISES[id], { reps: 3, hold: 1, leg }, CONFIG); let p = 0, frame = 0;
    for (const [s, target] of reps3) { const from = p, count = Math.round(s * FPS); for (let i = 1; i <= count; i += 1) { p = from + ((target - from) * i) / count; frame += 1; coach.update(frame / FPS, mannequinPoints(id, p, other), 640, 480); } }
    assert.equal(coach.reps.length, 0, id); if (id === "arm_back") assert.equal(coach.problem, "otherSide");
  }
});
// both: вместе с нужной рукой поднимается и другая
function frontArms(leg, steps, { hip = false } = {}) {
  const coach = new Coach(EXERCISES.arm_side, { reps: 3, hold: 1, leg }, CONFIG), events = [], other = leg === "left" ? "right" : "left"; let p = [0, 0], frame = 0;
  const [mine, his] = [leg, other].map((side) => (side === "left" ? [13, 15] : [14, 16]));
  for (const [seconds, a, b] of steps) { const from = p, count = Math.round(seconds * FPS); for (let i = 1; i <= count; i += 1) {
    p = [a, b].map((goal, k) => from[k] + ((goal - from[k]) * i) / count); frame += 1;
    const points = mannequinPoints("arm_side", p[0], leg), shown = mannequinPoints("arm_side", p[1], other);
    // локоть и кисть другой руки берём у человечка, который поднимает именно её
    const [os, s] = leg === "left" ? [12, 12] : [11, 11]; for (const n of his) points[n] = { ...points[n], x: points[os].x + shown[n].x - shown[s].x, y: points[os].y + shown[n].y - shown[s].y };
    if (hip) { const e = points[his[0]], out = Math.sign(points[os].x - points[leg === "left" ? 11 : 12].x); points[his[0]] = { ...e, x: points[os].x + out * 0.08, y: points[os].y + 0.1 }; points[his[1]] = { ...e, x: points[os].x + out * 0.01, y: points[os].y + 0.19 }; }
    events.push(...coach.update(frame / FPS, points, 640, 480));
  } }
  return { coach, problems: events.filter((e) => e.type === "problem").map((e) => e.problem) };
}
const arms = (list, k) => list.map(([s, p]) => (k === "both" ? [s, p, p] : k === "other" ? [s, 0, p] : [s, p, 0]));
test("рука в сторону: поднял не ту руку, видно, какую нужно", () => {
  for (const [leg, need] of [["left", "needLeft"], ["right", "needRight"]]) {
    const wrong = frontArms(leg, arms(reps3, "other")); assert.equal(wrong.coach.reps.length, 0); assert.ok(wrong.problems.includes(need));
    const mixed = frontArms(leg, [...arms([...start, ...good], "own"), ...arms(good, "other"), [2.5, 0, 0], ...arms(good, "own")]);
    assert.equal(mixed.coach.reps.length, 2); assert.deepEqual(mixed.problems, [need]); assert.equal(mixed.coach.failedCount, 0);
  }
});
test("рука в сторону: обе руки сразу или вторая на поясе, подсказки нет, повторы идут", () => {
  for (const leg of ["left", "right"]) for (const run of [frontArms(leg, arms(reps3, "both")), frontArms(leg, arms(reps3, "own")), frontArms(leg, arms(reps3, "own"), { hip: true })]) { assert.equal(run.coach.reps.length, 3); assert.deepEqual(run.problems, []); }
});
