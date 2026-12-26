// Связь телефона и большого экрана. По ней идут точки тела или кисти, а при прямой связи ещё и видео, чтобы человек видел себя в углу экрана.
// Обратно экран говорит телефону, что искать на картинке: "pose" тело или "hand" кисть.
//
// Три пути, снаружи одинаковые:
//   напрямую         PeerJS знакомит устройства по коду, дальше точки идут прямо между ними (WebRTC, зашифровано)
//   через сервер     если сети разные и напрямую не вышло за 5 секунд, точки идут зашифрованными через relay.js. Видео на сервер не отправляем никогда
//   без интернета    ноутбук сам работает сервером (npm start), телефон в той же сети Wi-Fi шлёт точки ему
import { Peer } from "../vendor/peerjs.js";
import { CONFIG } from "./config.js";
import { RelayPhone, RelayScreen } from "./relay.js";

const PREFIX = "vzlet-", ICE = { config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] } };   // STUN подсказывает устройству его адрес в интернете
export const LOCAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
export const newCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);

// ---------- большой экран: ждёт телефон ----------
export class ScreenLink {
  // onpacket получает каждое сообщение телефона
  constructor(onpacket) { this.onpacket = onpacket; this.code = null; this.url = null; this.kind = "pose"; this.relays = []; }

  // Что сейчас должен искать телефон. Можно менять, не прерывая связь
  want(kind) {
    this.kind = kind;
    if (this.local) fetch(`/link/want?code=${this.code}&kind=${kind}`, { method: "POST" }).catch(() => {});
    if (this.phone && this.phone.open) this.phone.send({ want: kind });
    for (const relay of this.relays) relay.want(kind);
  }

  // Начинает ждать телефон. После этого в url лежит адрес, который надо открыть на телефоне.
  // Код один на всё время, поэтому второй вызов ждёт первый, а не начинает заново
  open() {
    this.opening = this.opening || this._open().catch((error) => { this.opening = null; throw error; });
    return this.opening;
  }

  async _open() {
    if (LOCAL) {
      const info = await fetch("/link/info").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (info) return this._openLocal(info);
    }
    // Ждём телефон сразу на всех путях. Код можно показывать, как только готов хотя бы один
    this.code = newCode();
    this.relays = CONFIG.relays.map((url) => new RelayScreen(url, this.code, this.onpacket)); this.want(this.kind);
    await Promise.any([this._openPeer(), ...this.relays.map((relay) => Promise.race([relay.open(), wait(15000)]))]);
    this.url = `${CONFIG.site}phone/#${this.code}`;
  }

  _openLocal(info) {
    this.local = true; this.code = newCode();
    const stream = new EventSource(`/link/listen?code=${this.code}`);           // если связь прервётся, браузер сам подключится снова
    stream.onmessage = (event) => this.onpacket(JSON.parse(event.data));
    stream.onopen = () => this.want(this.kind);
    this.url = `${info.url}#${this.code}`;
  }

  _openPeer() {
    return new Promise((resolve, reject) => {
      const peer = new Peer(PREFIX + this.code, ICE);
      peer.on("open", resolve);
      peer.on("connection", (link) => {
        if (this.phone) this.phone.close();                                     // слушаем только последний подключённый телефон
        this.phone = link;
        link.on("open", () => link.send({ want: this.kind }));
        link.on("data", (packet) => { if (this.phone === link) this.onpacket(packet); });
      });
      // Видео берём только от того телефона, который шлёт точки. 700 килобит в секунду хватает для угла экрана и не греет телефон
      peer.on("call", (call) => {
        if (!this.phone || call.peer !== this.phone.peer) return;
        call.on("stream", (stream) => { this.video = this.video || Object.assign(document.createElement("video"), { muted: true, playsInline: true }); this.video.srcObject = stream; this.video.play().catch(() => {}); });
        call.on("close", () => { if (this.video) this.video.srcObject = null; });
        call.answer(undefined, { sdpTransform: (sdp) => sdp.replace(/(m=video.*\r\n(?:i=.*\r\n)?c=.*\r\n)/, "$1b=AS:700\r\n") });
      });
      peer.on("disconnected", () => { if (!peer.destroyed) setTimeout(() => peer.reconnect(), 2000); });   // уже подключённый телефон это не трогает
      peer.on("error", reject);                                                 // после open уже ничего не меняет
    });
  }
}
const wait = (ms) => new Promise((_, reject) => { setTimeout(() => reject(new Error("долго нет ответа")), ms); });

// ---------- телефон: шлёт точки ----------
export class PhoneLink {
  // onstate(true или false): экран на связи или нет. onwant("pose" или "hand"): что экран просит искать. stream: видео с камеры телефона
  constructor(code, onstate, onwant, stream) {
    this.stream = stream; this.code = code; this.onstate = onstate; this.onwant = (kind) => { if (kind === "pose" || kind === "hand") onwant(kind); }; this.ready = false; this.busy = false; this.closed = false; this.relays = [];
    if (LOCAL) { this.ready = true; return; }
    this._connect(); this._waitDirect();
  }

  _state(ready) { if (this.ready !== ready) { this.ready = ready; this.onstate(ready); } }
  _waitDirect() { setTimeout(() => { if (!this.link && !this.relays.length && !this.closed) this.relays = CONFIG.relays.map((url) => new RelayPhone(url, this.code, this.onwant)); }, 5000); }

  // Прямая связь. Пока её нет, пробуем снова: быстро, а если точки уже идут через сервер, то редко
  _connect() {
    if (this.closed) return;
    const peer = this.peer = new Peer(PREFIX + newCode() + newCode(), ICE);
    const again = () => {
      if (this.peer !== peer) return;
      if (this.link) this._waitDirect();
      this.peer = this.link = null; peer.destroy();
      setTimeout(() => this._connect(), this.relays.length ? 20000 : 2000);
    };
    peer.on("open", () => {
      const link = peer.connect(PREFIX + this.code, { serialization: "json", reliable: false });
      link.on("open", () => { this.link = link; this._closeRelays(); if (this.stream) this.call = peer.call(PREFIX + this.code, this.stream); });
      link.on("data", (message) => this.onwant(message && message.want));
      link.on("close", again); link.on("error", again);
      setTimeout(() => { if (!link.open) again(); }, 12000);
    });
    peer.on("error", again);                                                    // экран закрыт или нет сети: пробуем снова
  }

  // Камеру переключили: то же видео, но с другой камеры
  show(stream) {
    this.stream = stream;
    const sender = this.call?.peerConnection?.getSenders().find((s) => s.track?.kind === "video");
    if (sender) sender.replaceTrack(stream.getVideoTracks()[0]).catch(() => {});
  }

  // Отправляет кадр. Если прошлый ещё не ушёл, этот пропускаем: опоздавшие точки не нужны
  send(packet) {
    if (LOCAL) { this._post(packet); return; }
    const direct = Boolean(this.link && this.link.open), relay = this.relays.find((r) => r.ready);
    this._state(direct || Boolean(relay));
    if (direct) { if (this.link.dataChannel.bufferedAmount < 4000) this.link.send(packet); }
    else if (relay) relay.send(packet).catch(() => {});
  }

  async _post(packet) {
    if (this.busy) return;
    this.busy = true;
    try { const answer = await fetch(`/link/send?code=${this.code}`, { method: "POST", body: JSON.stringify(packet) }); const { screens, want } = await answer.json(); this._state(screens > 0); this.onwant(want); }
    catch { this._state(false); }
    this.busy = false;
  }

  _closeRelays() { this.relays.forEach((relay) => relay.close()); this.relays = []; }
  close() { this.closed = true; if (this.peer) this.peer.destroy(); this._closeRelays(); }
}

// ---------- кадр в пути ----------
// Кадр это время, размеры картинки и точки подряд, по три числа. У 33 точек тела третье число уверенность,
// у 21 точки кисти глубина z: по ней видно согнутые пальцы. Всего около 600 байт.
const POSE = 33, HAND = 21, round = (value, digits) => Math.round(value * digits) / digits;
export function packFrame(time, points, width, height, kind = "pose") {
  return { t: Math.round(time), w: width, h: height, k: kind, p: points ? points.flatMap((q) => [round(q.x, 1e4), round(q.y, 1e4), kind === "hand" ? round(q.z, 1e4) : round(q.visibility, 100)]) : null };
}
// Возвращает null, если пришло что-то непонятное
export function unpackFrame(packet) {
  const { t, w, h, k, p } = packet || {}, count = k === "hand" ? HAND : POSE;
  if (![t, w, h].every((n) => Number.isFinite(n) && n >= 0) || !w || !h) return null;
  if (k !== "hand" && k !== "pose") return null;
  if (p === null) return { time: t, width: w, height: h, kind: k, points: null };
  if (!Array.isArray(p) || p.length !== count * 3 || !p.every(Number.isFinite)) return null;
  return { time: t, width: w, height: h, kind: k, points: Array.from({ length: count }, (_, i) => ({ x: p[i * 3], y: p[i * 3 + 1], ...(k === "hand" ? { z: p[i * 3 + 2], visibility: 1 } : { visibility: p[i * 3 + 2] }) })) };
}
