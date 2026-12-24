// Связь телефона и большого экрана. По ней идут только точки тела, видео остаётся на телефоне.
//
// Два способа, снаружи одинаковые:
//   через интернет   PeerJS знакомит устройства по коду, дальше точки идут напрямую между ними (WebRTC, зашифровано)
//   без интернета    ноутбук сам работает сервером (npm start), телефон в той же сети Wi-Fi шлёт точки ему
import { Peer } from "../vendor/peerjs.js";
import { CONFIG } from "./config.js";

const PREFIX = "vzlet-";
export const LOCAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
export const newCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);

// ---------- большой экран: ждёт телефон ----------
export class ScreenLink {
  // onpacket получает каждое сообщение телефона
  constructor(onpacket) { this.onpacket = onpacket; this.code = null; this.url = null; this.connected = false; }

  // Начинает ждать телефон. После этого в url лежит адрес, который надо открыть на телефоне
  async open() {
    if (this.url) return;
    if (LOCAL) {
      const info = await fetch("/link/info").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (info) return this._openLocal(info);
    }
    await this._openPeer();
  }

  _openLocal(info) {
    this.local = true; this.code = newCode();
    const stream = new EventSource(`/link/listen?code=${this.code}`);           // если связь прервётся, браузер сам подключится снова
    stream.onmessage = (event) => { this.connected = true; this.onpacket(JSON.parse(event.data)); };
    this.url = `${info.url}#${this.code}`;
  }

  _openPeer() {
    return new Promise((resolve, reject) => {
      const code = newCode(), peer = new Peer(PREFIX + code);
      peer.on("open", () => { this.code = code; this.url = `${CONFIG.site}phone/#${code}`; resolve(); });
      peer.on("connection", (link) => {
        if (this.phone) this.phone.close();                                     // слушаем только последний подключённый телефон
        this.phone = link;
        link.on("open", () => { this.connected = true; });
        link.on("data", (packet) => { if (this.phone === link) this.onpacket(packet); });
        link.on("close", () => { if (this.phone === link) { this.phone = null; this.connected = false; } });
      });
      peer.on("disconnected", () => { if (!peer.destroyed) setTimeout(() => peer.reconnect(), 2000); });   // уже подключённый телефон это не трогает
      peer.on("error", (error) => {
        if (this.url) return;
        peer.destroy();
        if (error.type === "unavailable-id") this._openPeer().then(resolve, reject); else reject(error);
      });
    });
  }
}

// ---------- телефон: шлёт точки ----------
export class PhoneLink {
  // onstate(true или false): экран на связи или нет
  constructor(code, onstate) { this.code = code; this.onstate = onstate; this.ready = false; this.busy = false; this.closed = false; if (LOCAL) this.ready = true; else this._connect(); }

  _state(ready) { if (this.ready !== ready) { this.ready = ready; this.onstate(ready); } }

  _connect() {
    if (this.closed) return;
    const peer = this.peer = new Peer(PREFIX + newCode() + newCode());
    const again = () => { if (this.peer !== peer) return; this.peer = null; this._state(false); peer.destroy(); setTimeout(() => this._connect(), 2000); };
    peer.on("open", () => {
      const link = peer.connect(PREFIX + this.code, { serialization: "json", reliable: false });
      link.on("open", () => { this.link = link; this._state(true); });
      link.on("close", again); link.on("error", again);
      setTimeout(() => { if (!link.open) again(); }, 12000);
    });
    peer.on("error", again);                                                    // экран закрыт или нет сети: пробуем снова
  }

  // Отправляет кадр. Если прошлый ещё не ушёл, этот пропускаем: опоздавшие точки не нужны
  send(packet) {
    if (LOCAL) return this._post(packet);
    if (this.ready && this.link.open && this.link.dataChannel.bufferedAmount < 4000) this.link.send(packet);
  }

  async _post(packet) {
    if (this.busy) return;
    this.busy = true;
    try { const answer = await fetch(`/link/send?code=${this.code}`, { method: "POST", body: JSON.stringify(packet) }); this._state((await answer.json()).screens > 0); }
    catch { this._state(false); }
    this.busy = false;
  }

  close() { this.closed = true; if (this.peer) this.peer.destroy(); }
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
