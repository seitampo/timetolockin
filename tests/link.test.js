// Связь с телефоном: кадр доходит без потерь, неровная сеть и пропавший телефон не ломают счёт
import test from "node:test";
import assert from "node:assert";
globalThis.location = { hostname: "example.com", origin: "https://example.com" };                 // link.js смотрит на адрес страницы
const { packFrame, readCode, unpackFrame } = await import("../site/js/link.js");
const { PhoneCamera } = await import("../site/js/phone-camera.js");
const { mannequinPoints } = await import("../site/js/mannequin.js");
const { Coach } = await import("../site/js/coach.js");
const { CONFIG } = await import("../site/js/config.js");
const { EXERCISES } = await import("../site/js/exercises.js");

const points = mannequinPoints("squat", 0.5, "right"), camera = () => new PhoneCamera({});

test("кадр упаковывается и распаковывается, весит меньше килобайта", () => {
  const packet = JSON.parse(JSON.stringify(packFrame(1234.6, points, 640, 480))), frame = unpackFrame(packet);
  assert.ok(JSON.stringify(packet).length < 1500); assert.equal(frame.time, 1235); assert.equal(frame.points.length, 33);
  frame.points.forEach((q, i) => assert.ok(Math.abs(q.x - points[i].x) < 1e-4 && Math.abs(q.y - points[i].y) < 1e-4));
  assert.equal(unpackFrame(packFrame(5, null, 640, 480)).points, null);
});
test("кисть: 21 точка с глубиной доходит, кадр другой модели экран не принимает", () => {
  const hand = mannequinPoints("fist", 1, "right"), frame = unpackFrame(JSON.parse(JSON.stringify(packFrame(5, hand, 640, 480, "hand"))));
  assert.equal(frame.points.length, 21); frame.points.forEach((q, i) => assert.ok(Math.abs(q.z - hand[i].z) < 1e-4 && q.visibility === 1)); assert.equal(frame.hand, 0);
  assert.equal(unpackFrame(packFrame(5, hand, 640, 480, "hand", -0.954)).hand, -0.95); for (const s of [5, "x", null, undefined]) assert.equal(unpackFrame({ ...packFrame(5, hand, 640, 480, "hand"), s }).hand ?? 0, 0);
  const c = camera(); c.kind = "hand"; c.receive(packFrame(100, points, 640, 480), 5000); c.detect(5050); assert.equal(c.points, null); assert.equal(c.ready, false);
  c.receive(packFrame(200, hand, 640, 480, "hand"), 5100); assert.ok(c.detect(5101)); assert.equal(c.points.length, 21);
});
test("чужое сообщение не ломает экран", () => {
  for (const bad of [null, 5, "x", {}, { t: 1, w: 0, h: 0, k: "pose", p: null }, { t: 1, w: 640, h: 480, p: null }, { t: 1, w: 640, h: 480, k: "pose", p: [1, 2] }, { t: 1, w: 640, h: 480, k: "hand", p: Array(99).fill(0) }, { t: 1, w: 640, h: 480, k: "pose", p: Array(99).fill("a") }]) assert.equal(unpackFrame(bad), null);
});
test("опоздавший кадр выбрасывается, время идёт только вперёд", () => {
  const c = camera(); c.receive(packFrame(100, points, 640, 480), 5000); assert.ok(c.detect(5001)); const first = c.time;
  c.receive(packFrame(180, points, 640, 480), 5080); c.receive(packFrame(140, points, 640, 480), 5090);
  assert.ok(c.detect(5095)); assert.equal(Math.round(c.time - first), 80); assert.equal(c.detect(5096), false);
});
test("телефон замолчал: точек нет; вернулся после перезагрузки: снова видно", () => {
  const c = camera(); c.receive(packFrame(90000, points, 640, 480), 1000); c.detect(1001); assert.ok(c.points);
  assert.ok(!c.detect(1900)); assert.ok(c.points);                                                          // короткая заминка сети счёт не прерывает
  assert.ok(c.detect(2600)); assert.equal(c.points, null);
  c.receive(packFrame(10, points, 640, 480), 6000); assert.ok(c.detect(6001)); assert.ok(c.points); assert.ok(c.time > 2600);
});
test("три повтора по неровной сети засчитаны", () => {
  const c = camera(), coach = new Coach(EXERCISES.seated, { reps: 3, hold: 1, leg: "right" }, CONFIG);
  const steps = [[2, 0], [1, 1], [1, 1], [1, 0], [0.6, 0], ...Array(3).fill([[1, 1], [1.4, 1], [1, 0], [0.6, 0]]).flat()], sent = [];
  let p = 0, t = 0;
  for (const [seconds, to] of steps) { const from = p, n = Math.round(seconds * 25); for (let i = 1; i <= n; i += 1) { p = from + ((to - from) * i) / n; t += 40; sent.push([t, p]); } }
  let arrival = 0;
  const queue = sent.map(([time, q], i) => { arrival = Math.max(arrival, time + 20 + (i % 40 === 0 ? 250 : (i * 37) % 60)); return { time, q, at: arrival }; });   // дрожание до 60 мс и редкие заторы
  for (let now = 0; queue.length || now < t; now += 16) {
    while (queue.length && queue[0].at <= now) { const f = queue.shift(); c.receive(packFrame(f.time + 777000, mannequinPoints("seated", f.q, "right"), 640, 480), now); }
    if (c.detect(now)) coach.update(c.time / 1000, c.points, c.width, c.height);
  }
  assert.equal(coach.reps.length, 3); assert.equal(coach.failedCount, 0); assert.equal(coach.misses, 0);
});

const { RelayPhone, RelayScreen, keyPair, sharedKey, seal, unseal, mqttPacket, mqttParse } = await import("../site/js/relay.js");
test("через чужой сервер: экран читает кадр, посторонний нет, подделка отвергается", async () => {
  const screen = await keyPair(), phone = await keyPair(), stranger = await keyPair(), frame = packFrame(7, points, 640, 480);
  const message = await seal(await sharedKey(phone.secret, screen.open), phone.open, frame), open = message.slice(0, 65);
  assert.deepEqual(await unseal(await sharedKey(screen.secret, open), message), frame);
  assert.ok(!Buffer.from(message).toString("latin1").includes('"w":640'));
  await assert.rejects(unseal(await sharedKey(stranger.secret, open), message));
  message[100] ^= 1; await assert.rejects(unseal(await sharedKey(screen.secret, open), message));
});
test("сообщения MQTT собираются из кусков любой длины", () => {
  const topic = [0, 1, 65], long = new Uint8Array(900).fill(7), stream = [...mqttPacket(0x30, topic, long), ...mqttPacket(0xd0), ...mqttPacket(0x30, topic, [1, 2])];
  for (const size of [1, 7, 500, 5000]) {
    let rest = new Uint8Array(0); const got = [];
    for (let i = 0; i < stream.length; i += size) { const r = mqttParse(Uint8Array.from([...rest, ...stream.slice(i, i + size)])); rest = r.rest; got.push(...r.packets); }
    assert.deepEqual(got.map((p) => p.type), [3, 13, 3]); assert.deepEqual([...got[0].payload], [...long]); assert.deepEqual([...got[2].payload], [1, 2]); assert.equal(rest.length, 0);
  }
});

test("код с экрана: наш принимаем, камеру и домашний адрес открываем, чужой нет", () => {
  assert.deepEqual(readCode("482 915"), { code: "482915" }); assert.deepEqual(readCode("https://example.com/?lang=ru#482915"), { code: "482915" }); assert.deepEqual(readCode(`${CONFIG.site}?lang=en#482915`), { code: "482915" });
  assert.deepEqual(readCode(`${CONFIG.site}phone/?lang=ru#482915h`), { url: `${CONFIG.site}phone/?lang=ru#482915h` });      // занятие выбрали на ноутбуке, телефон только снимает
  assert.deepEqual(readCode("https://192.168.0.5:8443/?lang=ru#482915"), { url: "https://192.168.0.5:8443/?lang=ru#482915" });
  for (const bad of ["", "48291", "4829155", "https://evil.com/#482915", "https://192.168.0.5.evil.com/#482915", "http://192.168.0.5/#482915", "javascript:alert(1)#482915", `${CONFIG.site}#abc`]) assert.equal(readCode(bad), null, bad);
});
// Сервер MQTT в памяти: кто на какую тему подписан. until ждёт, пока случится нужное
function server(context) {
  const rooms = new Map(), sent = [];                                    // сервер MQTT в памяти: кто на какую тему подписан
  class Socket {
    bufferedAmount = 0;
    constructor() { setTimeout(() => this.onopen()); }
    send(bytes) {
      const type = bytes[0] >> 4, at = bytes[1] < 128 ? 2 : 3, name = (i) => Buffer.from(bytes.slice(i + 2, i + 2 + bytes[i] * 256 + bytes[i + 1])).toString(), reply = (socket, data) => setTimeout(() => socket.onmessage({ data: Uint8Array.from(data).buffer }));
      if (type === 1) reply(this, [0x20, 2, 0, 0]);
      if (type === 8) { rooms.set(name(at + 2), this); reply(this, [0x90, 3, 0, 1, 0]); }
      if (type === 3) { sent.push(Buffer.from(bytes).toString("latin1")); const other = rooms.get(name(at)); if (other) reply(other, bytes); }
    }
    close() {}
  }
  context.mock.timers.enable({ apis: ["setInterval"] }); const real = globalThis.WebSocket; globalThis.WebSocket = Socket; context.after(() => { globalThis.WebSocket = real; });
  const until = async (ready) => { for (let i = 0; i < 200 && !ready(); i += 1) { context.mock.timers.tick(100); await new Promise((r) => { setTimeout(r, 2); }); } assert.ok(ready()); };
  return { sent, until };
}
test("через чужой сервер: кадр доходит до экрана, новости занятия до телефона", async (context) => {
  const { sent, until } = server(context);
  const packets = [], news = [], screen = new RelayScreen("wss://test", "482915", (p) => packets.push(p)); screen.open();
  await until(() => screen.channel?.ready);
  const phone = new RelayPhone("wss://test", "482915", () => {}, (n) => news.push(n)); await until(() => phone.ready);
  await phone.send({ t: 100, job: "занятие" }); await until(() => packets.length); assert.deepEqual(packets[0], { t: 100, job: "занятие" });
  await screen.say({ stage: "work", title: "secret" }); await until(() => news.length); assert.deepEqual(news[0], { stage: "work", title: "secret" });
  assert.ok(!sent.some((text) => text.includes("secret"))); phone.close();
});
test("знакомые телефон и экран: без общей тайны не войти, новый телефон сменяет старый, занятый экран чужого не пускает", async (context) => {
  const { until } = server(context), packets = [], news = { a: [], b: [] }; let guest = null, busy = false;
  const screen = new RelayScreen("wss://test", "home", (p) => packets.push(p.me), { pact: "тайна", admit: (me) => { if (busy && me !== guest) return false; guest = me; return true; } }); screen.open(); await until(() => screen.channel?.ready);
  const phone = async (pact, name) => { const one = new RelayPhone("wss://test", "home", () => {}, (n) => n && news[name]?.push(n), pact); await until(() => one.ready); return one; };
  const stranger = await phone(null, "x"); await stranger.send({ t: 100, me: "x" }); await until(() => true); await new Promise((r) => { setTimeout(r, 30); }); assert.deepEqual(packets, []); stranger.close();
  const a = await phone("тайна", "a"); await a.send({ t: 100, me: "a" }); await until(() => packets.length === 1); await screen.say({ n: 1 }); await until(() => news.a.length === 1);
  const b = await phone("тайна", "b"); busy = true; await b.send({ t: 100, me: "b" }); await new Promise((r) => { setTimeout(r, 30); }); assert.deepEqual(packets, ["a"]);
  busy = false; await b.send({ t: 200, me: "b" }); await until(() => packets.length === 2); await screen.say({ n: 2 }); await until(() => news.b.length === 1);
  await a.send({ t: 200, me: "a" }); await new Promise((r) => { setTimeout(r, 30); }); assert.deepEqual(packets, ["a", "b"]); assert.equal(news.a.length, 1);      // старый телефон больше не слышим и он нас тоже
  a.close(); b.close();
});

test("снимок с камеры идёт только напрямую: на чужой сервер не попадает, даже если связь только что оборвалась", async () => {
  const { PICTURE, PhoneLink, readPicture } = await import("../site/js/link.js"), sent = { direct: [], relay: [] };
  const phone = Object.assign(Object.create(PhoneLink.prototype), { relays: [{ ready: true, send: async (packet) => { sent.relay.push(packet); } }], onstate() {}, onnews() {}, again() {}, me: "a", mine: true });
  const link = { open: true, dataChannel: { bufferedAmount: 0 }, send: (packet) => sent.direct.push(packet) };
  phone._news({ me: "a", pic: true }); assert.equal(phone.pictures, false, "прямой связи нет, снимок не делаем");
  phone.send({ t: 1, pic: "AAAA" }); assert.equal("pic" in sent.relay[0], false); assert.equal(sent.relay[0].t, 1);
  phone.link = link; assert.equal(phone.pictures, true); phone.send({ t: 2, pic: "AAAA" }); assert.equal(sent.direct[0].pic, "AAAA"); assert.equal(sent.relay.length, 1);
  link.open = false; assert.equal(phone.pictures, false); phone.send({ t: 3, pic: "AAAA" }); assert.equal("pic" in sent.relay[1], false);
  phone._news({ me: "a" }); link.open = true; assert.equal(phone.pictures, false, "экран больше не просит");
  for (const bad of [null, {}, { pic: 5 }, { pic: "<svg>" }, { pic: "A".repeat(PICTURE + 1) }]) assert.equal(readPicture(bad), null);
});
