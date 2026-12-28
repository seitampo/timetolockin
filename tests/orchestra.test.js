import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.window = {}; globalThis.matchMedia = () => ({ matches: false }); globalThis.screen = { width: 1440, height: 810 }; globalThis.devicePixelRatio = 1;       // new/frames.js смотрит на размер экрана
const { AT, GEO, SHEETS } = await import("../site/new/band-data.js");
const { WEAR } = await import("../site/new/wear-data.js");
const { OrchestraGame } = await import("../site/new/orchestra.js");
const { Sound } = await import("../site/js/voice.js");
const two = (i) => String(i).padStart(2, "0"), row = (name, count) => Array.from({ length: count }, (_, i) => name + two(i));

test("«Оркестр»: сняты все клавиши, окошки, музыканты и ноты, картинки есть в обоих размерах", () => {
  const names = [...row("win", 4), ...row("up", 4), ...row("down", 4), ...row("note", 8), ...[0, 1, 2, 3].flatMap((i) => [`nap${i}00`, ...row(`play${i}`, 11)])];
  assert.deepEqual(Object.keys(AT).sort(), names.sort()); assert.equal(GEO.keys.length, 4);
  for (const name of ["bandbg00", ...row("bandall", SHEETS)]) for (const folder of ["img/", "img/s/"]) assert.ok(fs.existsSync(new URL(`../site/new/${folder}${name}.webp`, import.meta.url)), folder + name);
});

test("«Оркестр»: герой и каждая вещь сняты во всех позах", () => {
  const frames = Object.entries({ idle: 12, duck: 10, leap: 10, hold: 12, err: 10, joy: 16 }).flatMap(([name, count]) => row(name, count));
  for (const item of ["body", "jersey", "trainers", "loop"]) assert.deepEqual(frames.filter((frame) => !WEAR.band[item][frame]), [], item);
  for (const [item, all] of Object.entries(WEAR.band)) assert.ok(all.sheets > 0, item);
  assert.deepEqual(Object.keys(WEAR.band).filter((item) => item !== "body").sort(), Object.keys(WEAR.crane).filter((item) => item !== "body" && item !== "m23l").sort());
});

test("«Оркестр»: чем дальше клавиша, тем дольше герой летит, но всегда успевает за секунду удержания", () => {
  globalThis.fetch = () => Promise.reject(new Error("в тесте картинок нет"));
  const game = new OrchestraGame(); game.x = GEO.keys[0][0];
  const spans = [0, 1, 2, 3].map((key) => game.span(key)); assert.deepEqual([...spans].sort((a, b) => a - b), spans); assert.ok(spans[3] < 0.5);
  game.leap(3); for (let i = 0; i < 60; i += 1) game.fly(1 / 60); assert.equal(game.at, 3); assert.equal(game.x, GEO.keys[3][0]); assert.equal(game.lift, 0);
});

test("«Оркестр»: играют только проснувшиеся, и без звука ничего не ломается", () => {
  const game = new OrchestraGame(), heard = new Set(), { note, hiss } = Sound;
  Sound.note = () => heard.add("ноты"); Sound.hiss = () => heard.add("шорох");
  game.awake = [-1, 1, -1, -1]; for (let i = 0; i < 300; i += 1) game.music(1 / 60, false, true);
  Sound.note = note; Sound.hiss = hiss; assert.deepEqual([...heard], ["шорох"]);              // не спит одна утка с маракасами
  game.awake = [1, 1, 1, 1]; for (let i = 0; i < 300; i += 1) game.music(1 / 60, true, true);
});
