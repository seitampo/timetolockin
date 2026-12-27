import test from "node:test";
import assert from "node:assert";
import { CONFIG } from "../site/js/config.js";
import { Dates, daysThisWeek, diaryCsv, examplePlayer, isBackup, levelOf, sessionPoints, streak, todayPlan, trainedArea, upgrade, weekOf } from "../site/js/storage.js";

const TODAY = "2026-12-24", item = (exercise = "seated", reps = 8) => ({ exercise, leg: "right", target: 8, reps, misses: 0, best: 170, errors: {} });
const person = (days, restDays = [], leg = "right") => ({ id: "a", name: "А", area: "knee", leg, arm: "right", plan: structuredClone(CONFIG.plan), restDays, sessions: days.map((day) => ({ day, time: "10:00", view: "game", painBefore: 0, painAfter: 0, stopped: false, points: 100, items: [item()] })) });

test("серия: один пропуск можно, два нельзя, отдых из-за боли не считается пропуском", () => {
  assert.equal(streak(person([]), TODAY), 0);
  assert.equal(streak(person(["2026-12-22", "2026-12-23"]), TODAY), 2);
  assert.equal(streak(person(["2026-12-20", "2026-12-22", "2026-12-24"]), TODAY), 3);
  assert.equal(streak(person(["2026-12-20", "2026-12-23"]), TODAY), 1);
  assert.equal(streak(person(["2026-12-20", "2026-12-23"], ["2026-12-21"]), TODAY), 2);
  assert.equal(streak(person(["2026-12-21"]), TODAY), 0);
});
test("даты считаются через границу года", () => { assert.equal(Dates.shift("2026-12-31", 1), "2027-01-01"); assert.equal(Dates.between("2026-12-30", "2027-01-02"), 3); });
test("неделя идёт с понедельника, день считается один раз", () => {
  assert.deepEqual([weekOf("2026-12-24")[0], weekOf("2026-12-24")[6], weekOf("2026-12-27")[0], weekOf("2026-12-28")[0]], ["2026-12-21", "2026-12-27", "2026-12-21", "2026-12-28"]);
  assert.equal(daysThisWeek(person(["2026-12-20", "2026-12-21", "2026-12-21", "2026-12-24"]), TODAY), 2);
});
test("очки только за первое занятие дня", () => {
  assert.equal(sessionPoints([item("seated", 6)], true, false), 6 * 15 + 30); assert.equal(sessionPoints([item()], true, true), 0);
});
test("план зависит от боли", () => {
  const p = person([]);
  assert.deepEqual(todayPlan(p, 0).map((i) => [i.exercise, i.reps]), [["seated", 8], ["raise", 8], ["squat", 8]]);
  assert.deepEqual(todayPlan(p, 3).map((i) => [i.exercise, i.reps]), [["seated", 4], ["raise", 4]]);
  assert.deepEqual(todayPlan(p, 5), []);
  assert.deepEqual(todayPlan(person([], [], "both"), 0).map((i) => i.leg), ["right", "left", "right", "left", "right"]);
});
test("разделы: у плеча и пальцев свой план и своя сторона", () => {
  const p = { ...person([], [], "left"), arm: "both" };
  assert.deepEqual(todayPlan(p, 0, "shoulder").map((i) => [i.exercise, i.leg]), [["arm_side", "right"], ["arm_side", "left"], ["arm_back", "right"], ["arm_back", "left"]]);
  assert.deepEqual(todayPlan(p, 3, "hand").map((i) => i.reps), [4, 4, 4, 4]); assert.deepEqual(todayPlan(p, 5, "hand"), []);
  assert.equal(todayPlan(p, 0).every((i) => i.leg === "left"), true);
});
test("дневник, сделанный до плеча и пальцев, открывается и получает новые упражнения", () => {
  const old = person(["2026-12-20"]); delete old.area; delete old.arm; for (const id of ["arm_side", "arm_back", "fist", "pinch"]) delete old.plan[id]; old.plan.squat.reps = 5;
  assert.ok(isBackup({ players: [old] })); const [p] = upgrade({ players: [old] }).players;
  assert.equal(p.area, "knee"); assert.equal(p.arm, "right"); assert.equal(p.plan.squat.reps, 5); assert.equal(p.plan.fist.on, true); assert.equal(p.sessions.length, 1);
  assert.equal(trainedArea(p, "2026-12-20", "knee"), true); assert.equal(trainedArea(p, "2026-12-20", "hand"), false);
});
test("уровни", () => { assert.equal(levelOf(0).level, 1); assert.equal(levelOf(250).level, 2); assert.equal(levelOf(99999).to, null); });
test("копия дневника проверяется", () => {
  const ok = { players: [person(["2026-12-20"]), examplePlayer(TODAY)], current: "a" };
  assert.ok(isBackup(JSON.parse(JSON.stringify(ok))));
  for (const bad of [null, {}, { players: [{}] }, { players: [{ ...person([]), sessions: [{ day: "вчера" }] }] }]) assert.equal(isBackup(bad), false);
});
test("таблица для врача", () => { const csv = diaryCsv(person(["2026-12-20"])); assert.match(csv, /Разгибание сидя/); assert.equal(csv.split("\r\n").length, 2); assert.doesNotMatch(csv, /170|°/, "углы с камеры неточные, врачу их не отдаём"); });
test("старый дневник: повторы с ошибкой перестают считаться", () => {
  const old = { players: [person(["2026-12-20"])] }; Object.assign(old.players[0].sessions[0].items[0], { reps: 8, clean: 5, errors: { lean_back: 3 } });
  const [fixed] = upgrade(old).players[0].sessions[0].items; assert.equal(fixed.reps, 5); assert.equal("clean" in fixed, false);
});
test("режим у каждого человека свой, старые дневники остаются в игровом", () => {
  const plan = structuredClone(CONFIG.plan), person = (extra) => ({ id: "a", name: "Аня", area: "knee", leg: "right", arm: "right", plan, sessions: [], restDays: [], ...extra });
  assert.equal(upgrade({ players: [person({})] }).players[0].mode, "game"); assert.equal(upgrade({ players: [person({ mode: "serious" })] }).players[0].mode, "serious"); assert.equal(upgrade({ players: [person({ mode: "?" })] }).players[0].mode, "game");
});
