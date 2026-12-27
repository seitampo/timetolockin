// Перебежка музея, где зал рисует видеокарта телевизора: идёт по часам, а слабая или недоступная видеокарта игру не останавливает
import test from "node:test";
import assert from "node:assert/strict";
Object.assign(globalThis, { matchMedia: () => ({ matches: false }), screen: { width: 1920, height: 1080 }, devicePixelRatio: 1 });
const { Screen, Walk } = await import("../site/new/hall.js");

const COUNT = 120, ctx = { clearRect() {} }, path = Array.from({ length: COUNT }, (_, i) => [i >> 1, 0, 0]);
Screen.show = () => {};
async function play({ pose = () => true, fps = 60, card = true, limit = 900 } = {}) {
  Object.assign(Screen, { none: !card, gl: card ? { isContextLost: () => false, getExtension: () => null } : null, canvas: { remove() {} } });
  const log = [], cast = { stale: false, async load() {}, fetch() {}, free() {}, need(list) { assert.ok(list.length <= 11, `${list.length}`); }, has: pose, draw() {} };
  const spare = { loads: 0, plays: 0, over: true, load() { this.loads += 1; return Promise.resolve(); }, fetch() {}, free() {}, rewind() {}, play() { this.plays += 1; return true; }, draw: () => true };
  const walk = new Walk("run", cast, path, spare); walk.hall = { ready: false, async load() { this.ready = true; }, free() { this.ready = false; }, need() {}, mark() {}, draw(frame) { log.push(frame); return true; } };
  await walk.load(); const started = walk.play(); let n = 0; while (!walk.over && n < limit) { walk.draw(ctx, 1 / fps); n += 1; }
  return { walk, spare, log, started, seconds: n / fps };
}

test("зал на видеокарте: две секунды, кадры по порядку до последнего", async () => { const { log, seconds, spare } = await play(); assert.ok(Math.abs(seconds - 2) < 0.1, `${seconds}`); assert.deepEqual(log, [...log].sort((a, b) => a - b)); assert.equal(log.at(-1), COUNT - 1); assert.equal(spare.loads, 0); });
test("зал на видеокарте: поза героя не распаковалась, игра идёт дальше", async () => { const { seconds, log } = await play({ pose: () => false }); assert.ok(seconds < 2, `${seconds}`); assert.equal(log.length, 0); });
test("зал на видеокарте: она не успевает, со следующего раза прежний способ", async () => { const { walk, spare, seconds } = await play({ fps: 12 }); assert.ok(Math.abs(seconds - 2) < 0.2, `${seconds}`); walk.rewind(); assert.ok(Screen.none); assert.equal(spare.loads, 1); assert.ok(walk.play()); assert.equal(spare.plays, 1); });
test("зал на видеокарте: её нет, сразу прежний способ", async () => { const { spare, log, started } = await play({ card: false }); assert.ok(started); assert.equal(spare.loads, 1); assert.equal(spare.plays, 1); assert.equal(log.length, 0); });
