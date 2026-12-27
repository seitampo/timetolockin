// Перебежка музея для телевизора: кадры идут по часам, а медленная распаковка и сбой не останавливают игру
import test from "node:test";
import assert from "node:assert/strict";
Object.assign(globalThis, { matchMedia: () => ({ matches: false }), screen: { width: 1920, height: 1080 }, devicePixelRatio: 1 });
const { Reel } = await import("../site/new/frames.js");

const COUNT = 30, ctx = { drawImage() {} }, turn = () => new Promise((done) => setImmediate(done));
const file = () => { const head = new Uint32Array([COUNT, ...Array(COUNT).fill(1)]), body = Uint8Array.from({ length: COUNT }, (_, i) => i); return new Blob([head, body]); };
const cast = { stale: false, async load() {}, fetch() {}, free() {}, need() {}, has: () => true, draw() {} };                    // герой всегда готов, проверяем только зал
// decode(кадр): сколько кадров экрана ждать распаковки, null: не распакуется
async function play(decode, { speed = 1, limit = 600 } = {}) {
  let frame = 0, open = 0, most = 0; const wait = [], shown = [];
  globalThis.fetch = async () => ({ ok: true, blob: async () => file() });
  globalThis.createImageBitmap = async (blob) => {
    const id = new Uint8Array(await blob.arrayBuffer())[0], delay = decode(id); if (delay === null) throw new Error("не распаковался");
    if (delay) await new Promise((done) => wait.push([frame + delay, done]));
    open += 1; most = Math.max(most, open); return { id, close() { open -= 1; } };
  };
  const reel = new Reel(`run${Math.random()}`, cast, Array.from({ length: 2 * COUNT }, (_, i) => [i >> 1, 0, 0])); await reel.load(); for (let i = 0; i < 5; i += 1) await turn();
  assert.ok(reel.play());
  while (!reel.over && frame < limit) { frame += 1; for (const [at, done] of wait) if (at <= frame) done(); reel.speed = speed; reel.draw(ctx, 1 / 60); shown.push(reel.now); await turn(); await turn(); }
  const seconds = frame / 60; reel.free(); for (const [, done] of wait) done(); for (let i = 0; i < 5; i += 1) await turn();
  return { reel, seconds, shown, most, open };
}

test("перебежка: секунда ролика идёт секунду, кадры по порядку, в памяти их немного", async () => {
  const { seconds, shown, most, open } = await play(() => 0);
  assert.ok(Math.abs(seconds - 1) < 0.1, `${seconds}`); assert.deepEqual(shown, [...shown].sort((a, b) => a - b)); assert.equal(shown.at(-1), COUNT - 1); assert.ok(most <= 8, `${most}`); assert.equal(open, 0);
});
test("перебежка: втрое быстрее, когда просит игра", async () => { const { seconds } = await play(() => 0, { speed: 3 }); assert.ok(seconds < 0.5, `${seconds}`); });
test("перебежка: распаковка не успевает, ролик всё равно доходит до конца", async () => { const { seconds, open } = await play(() => 20); assert.ok(seconds < 4, `${seconds}`); assert.equal(open, 0); });
test("перебежка: кадры не распаковались, игра не ждёт дольше двух секунд", async () => {
  for (const bad of [() => null, (id) => (id > 10 ? null : 0)]) { const { seconds, reel } = await play(bad); assert.ok(reel.stuck); assert.ok(seconds < 2.5, `${seconds}`); }
});
