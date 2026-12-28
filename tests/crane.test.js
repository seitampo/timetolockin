import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.matchMedia = () => ({ matches: false }); globalThis.screen = { width: 1440, height: 810 }; globalThis.devicePixelRatio = 1;       // new/frames.js смотрит на размер экрана
const { AT, KEY } = await import("../site/new/crane-data.js");
const { WEAR } = await import("../site/new/wear-data.js");
const { CraneGame } = await import("../site/new/crane.js");

test("«Переезд на кране»: у каждой картинки есть место на сцене и оба размера", () => {
  const names = ["crane00", "truck00", "chook00", "cshade00", ...["hang", "load", "put", "shad"].flatMap((name) => Array.from({ length: 8 }, (_, i) => `${name}0${i}`))];
  assert.deepEqual(Object.keys(AT).sort(), names.sort());
  for (const name of [...names, "cbg00"]) for (const folder of ["img/", "img/s/"]) assert.ok(fs.existsSync(new URL(`../site/new/${folder}${name}.webp`, import.meta.url)), folder + name);
});

test("«Переезд на кране»: герой снят во всех позах, ключ отмечен там, где за него цепляется крюк", () => {
  const poses = { idle: 12, ready: 20, tug: 10, yank: 16, err: 8, cheer: 12, snag: 8, fly: 16, sit: 10 }, frames = Object.entries(poses).flatMap(([name, count]) => Array.from({ length: count }, (_, i) => name + String(i).padStart(2, "0")));
  assert.deepEqual(frames.filter((frame) => !WEAR.crane.body[frame]), []);
  for (const name of ["tug", "cheer", "snag", "fly", "sit"]) assert.equal(KEY[name].length, poses[name]);
});

test("«Переезд на кране»: засчитанный повтор ставит вещь в комнату, после последнего начинается концовка", () => {
  globalThis.fetch = () => Promise.reject(new Error("в тесте картинок нет"));
  const game = new CraneGame();
  for (let count = 1; count <= 10; count += 1) game.onEvent({ type: "rep", count });
  assert.deepEqual(game.room, [0, 1, 2, 3, 4, 5, 6, 7]);          // девятая вещь уехала в соседнюю комнату
  assert.equal(game.end, null); game.onEvent({ type: "done" }); assert.equal(game.end, 0);
});
