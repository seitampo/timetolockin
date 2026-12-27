// Вещи героя: каждая открывается, порядок без повторов, второе занятие за день ничего не добавляет
import test from "node:test";
import assert from "node:assert";
import { PRIZES, daysUntil, nextPrize, prizeFor } from "../site/js/wardrobe.js";
globalThis.matchMedia = () => ({ matches: false }); globalThis.screen = { width: 1440, height: 810 }; globalThis.devicePixelRatio = 1;       // new/frames.js смотрит на размер экрана
globalThis.localStorage = { data: { "movemo-outfit": JSON.stringify({ top: "vest", glasses: "ski" }) }, getItem(key) { return this.data[key] ?? null; }, setItem(key, value) { this.data[key] = value; } };
const { Outfit, SLOTS } = await import("../site/new/wear.js");

const session = (day, reps = 8) => ({ day, items: [{ exercise: "seated", leg: "right", target: 8, reps, misses: 0, best: 170, errors: {} }] }), person = (...days) => ({ sessions: days.map((day) => session(day)) });

test("в списке все вещи гардероба, кроме начальных", () => {
  const starters = SLOTS.map(({ items }) => items[0][0]), rest = SLOTS.flatMap(({ items }) => items.slice(1).map(([item]) => item));
  assert.deepEqual([...PRIZES].sort(), rest.sort()); for (const item of starters) assert.equal(daysUntil(person(), item), 0);
});
test("один день с занятием открывает одну вещь", () => {
  assert.equal(daysUntil(person(), PRIZES[0]), 1); assert.equal(nextPrize(person()), PRIZES[0]);
  const p = person("2026-12-20", "2026-12-20", "2026-12-22"); assert.equal(daysUntil(p, PRIZES[1]), 0); assert.equal(daysUntil(p, PRIZES[2]), 1); assert.equal(nextPrize(p), PRIZES[2]);
  assert.equal(nextPrize(person(...Array.from({ length: 28 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`))), null);
});
test("вещь дают за первое занятие дня, в котором засчитан хотя бы один повтор", () => {
  const p = person("2026-12-20", "2026-12-22"); assert.equal(prizeFor(p, p.sessions[1]), PRIZES[1]);
  p.sessions.push(session("2026-12-22")); assert.equal(prizeFor(p, p.sessions[2]), null);
  p.sessions.push(session("2026-12-23", 0)); assert.equal(prizeFor(p, p.sessions[3]), null); assert.equal(prizeFor(p, session("2026-12-24")), null);
});
test("закрытую вещь не надеть, даже если она осталась в сохранённом наряде", () => {
  assert.equal(Outfit.now.top, "jersey"); assert.equal(Outfit.now.glasses, "");                          // дневника нет: только начальные вещи
  const wear = (player) => { Outfit.player = player; };
  wear(person("2026-12-20")); Outfit.wear("top", "bomber"); assert.equal(Outfit.now.top, "jersey"); Outfit.wear("shoes", "keds"); assert.equal(Outfit.now.shoes, "keds");
  wear(person(...Array.from({ length: 16 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`))); assert.equal(Outfit.now.top, "vest");      // открылась: выбор вспомнился
});
test("наряд с телефона: надеваем только вещи, которые бывают", () => {
  Outfit.player = null; Outfit.guest = { top: "bomber", shoes: "constructor", key: 5 };
  assert.deepEqual(Outfit.now, { top: "bomber", shoes: "trainers", key: "loop", glasses: "", phones: "", pack: "" });
  Outfit.guest = null; assert.equal(Outfit.now.top, "jersey");
});
