// Запасной путь для точек, когда телефон и экран в разных сетях и не могут соединиться напрямую.
// Точки идут через бесплатный общедоступный сервер сообщений (протокол MQTT). Их два, на случай если один не работает.
// Там всё видно посторонним, поэтому каждое сообщение зашифровано.
//
// Как получается общий секрет: у экрана и у телефона есть по паре ключей. Открытыми половинками они обмениваются,
// и каждый из своей закрытой половинки и чужой открытой вычисляет один и тот же ключ (ECDH). Кто просто читает сообщения
// на сервере, ключ не узнает. От того, кто подменит сами открытые половинки, это не защищает: для точек тела мы сочли это приемлемым.
// Если телефон и экран уже знакомы, у них есть общая тайна (link.js), и к ключу подмешивается она. Тогда подмена тоже не поможет.

const text = new TextEncoder(), CURVE = { name: "ECDH", namedCurve: "P-256" }, PUBLIC = 65, IV = 12;   // длина открытого ключа и случайной добавки в байтах

// ---------- MQTT: ровно столько, сколько нужно, чтобы слать и получать короткие сообщения ----------
const join = (...parts) => { const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; } return all; };
const string = (s) => { const bytes = text.encode(s); return join([bytes.length >> 8, bytes.length & 255], bytes); };
export function mqttPacket(type, ...parts) {
  const body = join(...parts), size = [];                             // длина пишется по 7 бит, старший бит значит «есть продолжение»
  let left = body.length;
  do { size.push((left % 128) | (left > 127 ? 128 : 0)); left = Math.floor(left / 128); } while (left);
  return join([type], size, body);
}
// Достаёт из потока байтов целые сообщения: возвращает их и остаток, который ещё не пришёл полностью
export function mqttParse(bytes) {
  const packets = [];
  let start = 0;
  for (;;) {
    let size = 0, shift = 0, at = start + 1, more = true;
    while (more && at < bytes.length) { size += (bytes[at] & 127) << shift; shift += 7; more = bytes[at] > 127; at += 1; }
    if (more || at + size > bytes.length) return { packets, rest: bytes.slice(start) };
    const type = bytes[start] >> 4, body = bytes.slice(at, at + size);
    packets.push(type === 3 ? { type, payload: body.slice(2 + body[0] * 256 + body[1]) } : { type });
    start = at + size;
  }
}

class Channel {
  constructor(url, listen, onmessage) { this.url = url; this.listen = listen; this.onmessage = onmessage; this._open(); }
  _open() {
    if (this.closed) return;
    this.rest = new Uint8Array(0); this.ready = false;
    const socket = this.socket = new WebSocket(this.url, "mqtt"); socket.binaryType = "arraybuffer";
    socket.onopen = () => socket.send(mqttPacket(0x10, string("MQTT"), [4, 2, 0, 60], string(`vzlet${Math.random().toString(36).slice(2, 14)}`)));
    socket.onmessage = ({ data }) => {
      const { packets, rest } = mqttParse(join(this.rest, new Uint8Array(data))); this.rest = rest;
      for (const packet of packets) {
        if (packet.type === 2) socket.send(mqttPacket(0x82, [0, 1], string(this.listen), [0]));     // нас впустили, подписываемся
        if (packet.type === 9) this.ready = true;                                                  // подписка готова
        if (packet.type === 3) this.onmessage(packet.payload);
      }
    };
    socket.onclose = () => { this.ready = false; setTimeout(() => this._open(), 2000); };
    clearInterval(this.ping); this.ping = setInterval(() => { if (this.ready) socket.send(mqttPacket(0xc0)); }, 30000);   // иначе сервер отключит за молчание
  }
  send(topic, payload) { if (this.ready && this.socket.bufferedAmount < 4000) this.socket.send(mqttPacket(0x30, string(topic), payload)); }
  close() { this.closed = true; clearInterval(this.ping); this.socket.close(); }
}

// ---------- шифрование ----------
export async function keyPair() {
  const pair = await crypto.subtle.generateKey(CURVE, false, ["deriveKey", "deriveBits"]);
  return { secret: pair.privateKey, open: new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)) };
}
// Короткий отпечаток строки: по нему саму строку не восстановить
export async function digest(words) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", text.encode(words))).slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
export async function sharedKey(secret, open, pact = null) {
  const other = await crypto.subtle.importKey("raw", open, CURVE, false, []);
  if (pact) {
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: other }, secret, 256));
    return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", join(bits, text.encode(pact))), "AES-GCM", false, ["encrypt", "decrypt"]);
  }
  return crypto.subtle.deriveKey({ name: "ECDH", public: other }, secret, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export async function seal(key, open, packet) {
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  return join(open, iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, text.encode(JSON.stringify(packet)))));
}
export async function unseal(key, message) {
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: message.slice(PUBLIC, PUBLIC + IV) }, key, message.slice(PUBLIC + IV))));
}

// ---------- две стороны ----------
const topic = (code, side) => `vzlet/${code}/${side}`;

// Экран каждые две секунды объявляет свой открытый ключ и что искать на картинке (последний байт), и расшифровывает то, что шлёт телефон
export class RelayScreen {
  // code: адрес, по которому нас ищут. pact: общая тайна знакомых устройств или null. admit(метка телефона): пускать ли новый телефон
  constructor(url, code, onpacket, { pact = null, admit = () => true } = {}) { Object.assign(this, { url, code, onpacket, pact, admit, known: new Set(), current: null, key: null, kind: "pose" }); }
  want(kind) { this.kind = kind; if (this.announce) this.announce(); }
  async open() {
    this.pair = await keyPair();
    this.channel = new Channel(this.url, topic(this.code, "phone"), (message) => this._receive(message).catch(() => {}));   // чужое или испорченное сообщение пропускаем
    this.announce = () => this.channel.send(topic(this.code, "screen"), join(this.pair.open, [this.kind === "hand" ? 1 : 0]));
    await new Promise((resolve) => { const timer = setInterval(() => { if (this.channel.ready) { clearInterval(timer); resolve(); } }, 100); });
    this.announce(); setInterval(this.announce, 2000);
  }
  // Новости занятия: шифруем тем же ключом, прочитать их может только подключённый телефон
  async say(news) {
    if (this.current) this.channel.send(topic(this.code, "screen"), await seal(this.key, this.pair.open, news));
  }
  async _receive(message) {
    const phone = String(message.slice(0, PUBLIC));
    if (phone !== this.current) {
      if (this.known.has(phone)) return;                                        // его уже сменил другой телефон: слушаем только последний
      const key = await sharedKey(this.pair.secret, message.slice(0, PUBLIC), this.pact), packet = await unseal(key, message);
      if (this.known.has(phone) || !this.admit(packet.me)) return;
      this.known.add(phone); this.current = phone; this.key = key;
      return this.onpacket(packet);
    }
    this.onpacket(await unseal(this.key, message));
  }
}

// Телефон ждёт ключ экрана и потом шлёт ему зашифрованные кадры
export class RelayPhone {
  constructor(url, code, onwant, onnews, pact = null) { this.url = url; this.code = code; this.onwant = onwant; this.onnews = onnews; this.pact = pact; this.heard = -Infinity; this.last = 0; this._start(); }
  async _start() {
    this.pair = await keyPair();
    if (this.closed) return;
    this.channel = new Channel(this.url, topic(this.code, "screen"), async (message) => {
      if (message.length > PUBLIC + IV) { if (this.key && String(message.slice(0, PUBLIC)) === this.screen) this.onnews(await unseal(this.key, message).catch(() => null)); return; }   // не расшифровалось: это не нам
      if (message.length !== PUBLIC + 1) return;
      const open = message.slice(0, PUBLIC);
      if (String(open) !== this.screen) { this.screen = String(open); this.key = await sharedKey(this.pair.secret, open, this.pact); }
      this.heard = performance.now(); this.onwant(message[PUBLIC] ? "hand" : "pose");
    });
  }
  get ready() { return Boolean(this.key) && performance.now() - this.heard < 7000; }                              // экран молчит дольше: значит, его закрыли
  async send(packet) {
    if (!this.ready || packet.t - this.last < 60) return;                                                        // до 15 кадров в секунду: тренеру хватает, а чужой сервер не перегружаем
    this.last = packet.t;
    this.channel.send(topic(this.code, "phone"), await seal(this.key, this.pair.open, packet));
  }
  close() { this.closed = true; if (this.channel) this.channel.close(); }
}
