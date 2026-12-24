// Связь телефона и большого экрана. По ней идут только точки тела, видео остаётся на телефоне.
//
// Три пути, снаружи одинаковые:
//   напрямую         PeerJS знакомит устройства по коду, дальше точки идут прямо между ними (WebRTC, зашифровано)
//   через сервер     если сети разные и напрямую не вышло за 5 секунд, точки идут зашифрованными через relay.js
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
  constructor(onpacket) { this.onpacket = onpacket; this.code = null; this.url = null; }

  // Начинает ждать телефон. После этого в url лежит адрес, который надо открыть на телефоне
  async open() {
    if (this.url) return;
    if (LOCAL) {
      const info = await fetch("/link/info").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (info) return this._openLocal(info);
    }
    // Ждём телефон сразу на всех путях. Код можно показывать, как только готов хотя бы один
    this.code = newCode();
    await Promise.any([this._openPeer(), ...CONFIG.relays.map((url) => Promise.race([new RelayScreen(url, this.code, this.onpacket).open(), wait(15000)]))]);
    this.url = `${CONFIG.site}phone/#${this.code}`;
  }

  _openLocal(info) {
    this.local = true; this.code = newCode();
    const stream = new EventSource(`/link/listen?code=${this.code}`);           // если связь прервётся, браузер сам подключится снова
    stream.onmessage = (event) => this.onpacket(JSON.parse(event.data));
    this.url = `${info.url}#${this.code}`;
  }

  _openPeer() {
    return new Promise((resolve, reject) => {
      const peer = new Peer(PREFIX + this.code, ICE);
      peer.on("open", resolve);
      peer.on("connection", (link) => {
        if (this.phone) this.phone.close();                                     // слушаем только последний подключённый телефон
        this.phone = link;
        link.on("data", (packet) => { if (this.phone === link) this.onpacket(packet); });
      });
      peer.on("disconnected", () => { if (!peer.destroyed) setTimeout(() => peer.reconnect(), 2000); });   // уже подключённый телефон это не трогает
      peer.on("error", reject);                                                 // после open уже ничего не меняет
    });
  }
}
const wait = (ms) => new Promise((_, reject) => { setTimeout(() => reject(new Error("долго нет ответа")), ms); });

// ---------- телефон: шлёт точки ----------
export class PhoneLink {
  // onstate(true или false): экран на связи или нет
  constructor(code, onstate) {
    this.code = code; this.onstate = onstate; this.ready = false; this.busy = false; this.closed = false; this.relays = [];
    if (LOCAL) { this.ready = true; return; }
    this._connect(); this._waitDirect();
  }

  _state(ready) { if (this.ready !== ready) { this.ready = ready; this.onstate(ready); } }
  _waitDirect() { setTimeout(() => { if (!this.link && !this.relays.length && !this.closed) this.relays = CONFIG.relays.map((url) => new RelayPhone(url, this.code)); }, 5000); }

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
      link.on("open", () => { this.link = link; this._closeRelays(); });
      link.on("close", again); link.on("error", again);
      setTimeout(() => { if (!link.open) again(); }, 12000);
    });
    peer.on("error", again);                                                    // экран закрыт или нет сети: пробуем снова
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
    try { const answer = await fetch(`/link/send?code=${this.code}`, { method: "POST", body: JSON.stringify(packet) }); this._state((await answer.json()).screens > 0); }
    catch { this._state(false); }
    this.busy = false;
  }

  _closeRelays() { this.relays.forEach((relay) => relay.close()); this.relays = []; }
  close() { this.closed = true; if (this.peer) this.peer.destroy(); this._closeRelays(); }
}

// ---------- кадр в пути ----------
// Кадр это время, размеры картинки и 33 точки тела подряд: x, y, уверенность. Всего около 600 байт.
export function packFrame(time, points, width, height) {
  return { t: Math.round(time), w: width, h: height, p: points ? points.flatMap((q) => [Math.round(q.x * 1e4) / 1e4, Math.round(q.y * 1e4) / 1e4, Math.round(q.visibility * 100) / 100]) : null };
}
// Возвращает null, если пришло что-то непонятное
export function unpackFrame(packet) {
  const { t, w, h, p } = packet || {};
  if (![t, w, h].every((n) => Number.isFinite(n) && n >= 0) || !w || !h) return null;
  if (p === null) return { time: t, width: w, height: h, points: null };
  if (!Array.isArray(p) || p.length !== 99 || !p.every(Number.isFinite)) return null;
  return { time: t, width: w, height: h, points: Array.from({ length: 33 }, (_, i) => ({ x: p[i * 3], y: p[i * 3 + 1], visibility: p[i * 3 + 2] })) };
}
