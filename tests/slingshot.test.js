import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.matchMedia = () => ({ matches: false }); globalThis.screen = { width: 1440, height: 810 }; globalThis.devicePixelRatio = 1;       // new/frames.js смотрит на размер экрана
globalThis.fetch = () => Promise.reject(new Error("в тесте картинок нет"));
const { AT, HAND, SHEETS } = await import("../site/new/sling-data.js");
const { WEAR } = await import("../site/new/wear-data.js");
const { SlingshotGame, fallen, rounds } = await import("../site/new/slingshot.js");
const two = (i) => String(i).padStart(2, "0"), POSES = { idle: 6, pull: 26, hold: 6, yes: 8, err: 6, joy: 12 };

test("«Рогатка»: все картинки на месте, в обоих размерах", () => {
  const names = ["horn00", "pouch00", "lamp00", "burst00", "crate00", "crate01", "cup00", "cupsh00", ...Array.from({ length: 5 }, (_, i) => `ball0${i}`), ...Array.from({ length: 5 }, (_, i) => `shade0${i}`), ...Array.from({ length: 10 }, (_, i) => [`can0${i}`, `lie0${i}`]).flat(), ...Array.from({ length: 60 }, (_, i) => `roll${two(i)}`)];
  assert.deepEqual(names.filter((name) => !AT[name]), []);
  for (const name of ["slingbg00", ...Array.from({ length: SHEETS }, (_, i) => `slingset${two(i)}`)]) for (const folder of ["img/", "img/s/"]) assert.ok(fs.existsSync(new URL(`../site/new/${folder}${name}.webp`, import.meta.url)), folder + name);
});

test("«Рогатка»: герой снят во всех позах, и у каждой известно, где мяч и резинка", () => {
  const poses = Object.entries(POSES).flatMap(([name, count]) => Array.from({ length: count }, (_, i) => name + two(i)));
  assert.deepEqual(poses.filter((pose) => !WEAR.sling.body[pose]), []);
  for (const name of ["idle", "pull", "hold", "err"]) { assert.equal(HAND[name].length, POSES[name]); assert.ok(HAND[name].every((hand) => hand.length === 8)); }
});

test("«Рогатка»: каждый повтор что-то сбивает, а последний сбивает всё, сколько бы повторов ни было", () => {
  for (let total = 1; total <= 20; total += 1) {
    assert.equal(rounds(total).reduce((a, b) => a + b, 0), total);
    for (let shot = 1; shot <= total; shot += 1) { const before = fallen(total, shot - 1, true), after = fallen(total, shot); assert.ok(after.length > before.length && before.every((can) => after.includes(can)), `${total}: ${shot}`); }
    assert.equal(fallen(total, total, true).length, 10);
  }
});

test("«Рогатка»: мяч летит, когда удержание засчитано, а незасчитанный повтор возвращает банку", () => {
  const game = new SlingshotGame(), coach = { phase: "work", step: "down", progress: 0, holdProgress: 0, mistake: null, attempt: null, repsDone: 0, targetReps: 8, enough: false }, run = (seconds) => { for (let i = 0; i < seconds * 60; i += 1) game.step(1 / 60, coach); }, down = () => game.cans.filter(({ v }) => v === 1).length;
  run(0.5); assert.equal(game.ball.mode, "hand");
  Object.assign(coach, { attempt: {}, step: "hold", progress: 1, holdProgress: 0.6 }); run(0.5); assert.equal(down(), 0); assert.ok(game.lamps > 5 && game.lamps < 9);
  Object.assign(coach, { attempt: { hit: true }, step: "back" }); run(2); assert.equal(down(), 1);
  Object.assign(coach, { attempt: null, step: "down", progress: 0 }); run(3); assert.equal(down(), 0); assert.equal(game.ball.mode, "hand");       // возвращал слишком резко, повтор не засчитан
  coach.attempt = { hit: true }; run(1.5); Object.assign(coach, { attempt: null, repsDone: 1 }); run(2); assert.equal(down(), 1); assert.equal(game.ball.mode, "hand");
  Object.assign(coach, { attempt: { hit: true }, repsDone: 7 }); run(0.1); Object.assign(coach, { attempt: null, repsDone: 8, phase: "done" }); run(3); assert.equal(down(), 10); assert.ok(game.won > 0);
});

test("«Рогатка»: попытки кончились раньше повторов, и кубка нет", () => {
  const game = new SlingshotGame(), coach = { phase: "work", step: "down", progress: 0, holdProgress: 0, mistake: null, attempt: null, repsDone: 3, targetReps: 8, enough: false };
  for (let i = 0; i < 60; i += 1) game.step(1 / 60, coach); Object.assign(coach, { phase: "done", enough: true }); for (let i = 0; i < 180; i += 1) game.step(1 / 60, coach);
  assert.equal(game.won, 0); assert.ok(game.end > 0); assert.equal(game.cans.filter(({ v }) => v === 1).length, 3);
});
