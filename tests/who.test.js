// Меню телефона на большом экране: данные доходят, боль остаётся на телефоне, испорченное и чужое отбрасывается
import test from "node:test";
import assert from "node:assert";
import { packWho, packWish, numbered, readBegin, readHi, readWho, readWish } from "../site/js/who.js";
import { Dates, daysThisWeek, examplePlayer, failsIn, repsIn, streak, trainedDays } from "../site/js/storage.js";
import { nearest } from "../site/js/arrows.js";

const over = (thing) => JSON.parse(JSON.stringify(thing)), today = "2026-12-27", look = { top: "bomber", pack: "" };
const player = { ...examplePlayer(today), id: "p1", name: "Асан", mode: "serious", restDays: ["2026-12-19", "2026-12-28"] };
const raw = over(packWho(player, look, "ru", today)), read = readWho(raw).player;

test("экран получает имя, режим, программу, наряд и дни занятий", () => {
  assert.deepEqual([read.name, read.mode, read.area, read.leg, read.arm, read.look], ["Асан", "serious", "knee", "right", "right", look]); assert.deepEqual(read.plan, player.plan); assert.deepEqual(read.restDays, player.restDays);
  assert.deepEqual(trainedDays(read), trainedDays(player)); assert.equal(streak(read, today), streak(player, today)); assert.equal(daysThisWeek(read, today), daysThisWeek(player, today));
  const total = (p, count) => p.sessions.reduce((n, s) => n + count(s), 0); assert.equal(total(read, repsIn), total(player, repsIn)); assert.equal(total(read, failsIn), total(player, failsIn));
});
test("ответы про боль экран не получает", () => {
  assert.ok(!/pain/i.test(JSON.stringify(raw))); assert.ok(read.sessions.every((s) => s.painBefore === null && s.painAfter === null && !s.stopped));
});
test("длинный дневник помещается в одно сообщение, а дни не теряются", () => {
  const sessions = Array.from({ length: 300 }, (_, i) => ({ ...player.sessions[0], day: Dates.shift(today, -i), items: player.sessions.at(-1).items.flatMap((item) => [item, { ...item, leg: "left" }]) })), long = over(packWho({ ...player, sessions }, look, "ru", today));
  assert.ok(JSON.stringify(long).length < 15000, String(JSON.stringify(long).length)); assert.equal(trainedDays(readWho(long).player).length, 300);
});
test("до знакомства телефон без имени", () => { assert.deepEqual(readWho(packWho(null, {}, "en")), { lang: "en", today: null, player: null }); });
test("испорченные данные экран не берёт", () => {
  for (const change of [{ name: 5 }, { plan: null }, { plan: [[1, 5, 5]] }, { plan: raw.plan.map(() => [1, 999, 1]) }, { today: "завтра" }, { area: "__proto__" }, { leg: "up" }, { days: [-1] }, { days: ["1"] }, { days: Array(5000).fill(1) }, { rows: [[1, 99, 1, 1, 1]] }, { rows: [[1, 1, 1, 1]] }, { rest: [1.5] }]) assert.equal(readWho({ ...raw, ...change }), null, JSON.stringify(change).slice(0, 80));
  assert.equal(readWho(null), null); assert.deepEqual(readWho({ ...raw, look: { top: "<img>", "a b": "x", shoes: 5, key: "star" } }).player.look, { key: "star" });
});
test("просьбы с экрана: программа, наряд и «Начать»", () => {
  assert.deepEqual(readWish(over(packWish(read))), { area: "knee", leg: "right", arm: "right", plan: player.plan, look });
  for (const bad of [null, {}, { ...packWish(read), area: "nose" }, { ...packWish(read), plan: [] }]) assert.equal(readWish(bad), null);
  assert.deepEqual(numbered([5, "x"]), { id: 5, what: "x" }); for (const bad of [null, 5, [0, 1], ["1", 1], [1, 2, 3]]) assert.equal(numbered(bad), null);
  assert.equal(readBegin("squat"), "squat"); assert.equal(readBegin("constructor"), null); assert.equal(readBegin(null), null);
});
test("сообщение из меню проверяется целиком", () => {
  const hi = { rev: 7, page: [3, "program"], ask: true, did: [1, 2], who: raw }, ok = readHi(over(hi)); assert.deepEqual([ok.rev, ok.visit, ok.page, ok.ask, ok.leave, ok.did, ok.who.player.name], [7, 3, "program", true, false, [1, 2], "Асан"]);
  assert.equal(readHi({ ...hi, page: [3, "evil"] }).page, "other"); for (const bad of [null, {}, { ...hi, rev: "7" }, { ...hi, page: null }]) assert.equal(readHi(bad), null);
});
test("стрелка пульта выбирает ближайшую кнопку в свою сторону", () => {
  const points = [[0, 0], [100, 0], [200, 5], [0, 100], [110, 130]];
  assert.equal(nearest([0, 0], points, [1, 0]), 1); assert.equal(nearest([100, 0], points, [1, 0]), 2); assert.equal(nearest([0, 0], points, [0, 1]), 3); assert.equal(nearest([110, 130], points, [0, -1]), 1); assert.equal(nearest([0, 0], points, [-1, 0]), -1);
});
