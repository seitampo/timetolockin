// Связь телефона и большого экрана. По ней идут точки тела или кисти, а при прямой связи ещё и видео, чтобы человек видел себя в углу экрана.
// Обратно экран говорит телефону, что искать на картинке: "pose" тело или "hand" кисть, и новости занятия: какое упражнение, сколько повторов, что делать (remote.js).
//
// Три пути, снаружи одинаковые:
//   напрямую         PeerJS знакомит устройства по коду, дальше точки идут прямо между ними (WebRTC, зашифровано)
//   через сервер     если сети разные и напрямую не вышло за 5 секунд, точки идут зашифрованными через relay.js. Видео на сервер не отправляем никогда
//   без интернета    ноутбук сам работает сервером (npm start), телефон в той же сети Wi-Fi шлёт точки ему
import { Peer } from "../vendor/peerjs.js";
import { CONFIG } from "./config.js";
import { RelayPhone, RelayScreen, digest } from "./relay.js";

const DEAD = 4000;                                                        // мс: телефон шлёт кадры, а экран столько молчит. Значит, связь оборвалась, хотя браузер этого ещё не понял
const PREFIX = "vzlet-", ICE = { config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] } };   // STUN подсказывает устройству его адрес в интернете
const LOCAL_HOST = /^(localhost|(127|10)(\.\d+){3}|(192\.168|172\.(1[6-9]|2\d|3[01]))(\.\d+){2})$/;                 // адреса домашней сети
export const LOCAL = LOCAL_HOST.test(location.hostname);
export const newCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);

// ---------- код, который телефон прочитал с экрана ----------
// Что прочитали: { code } для нашего кода, { url } если телефону надо перейти по ссылке, иначе null.
// Переходим в двух случаях: занятие уже выбрали на ноутбуке и телефон нужен только как камера (phone/), или экран работает без интернета и сайт открыт с него
export function readCode(text) {
  const digits = /^\d{3} ?\d{3}$/.test(text.trim()) ? text.replace(/\s/g, "") : null;
  if (digits) return { code: digits };
  let url; try { url = new URL(text); } catch { return null; }
  const code = url.hash.match(/^#(\d{6})h?$/)?.[1];
  if (!code) return null;
  const ours = url.origin === location.origin || text.startsWith(CONFIG.site), camera = url.pathname.endsWith("/phone/");
  if (ours) return camera ? { url: url.href } : { code };
  return url.protocol === "https:" && LOCAL_HOST.test(url.hostname) ? { url: `${url.origin}/${camera ? "phone/" : ""}${url.search}${url.hash}` } : null;
}

// ---------- телефон и экран помнят друг друга ----------
// После первого QR-кода экран говорит телефону свою тайну: 32 случайных знака. Дальше телефон находит экран по ней сам.
// Адрес это отпечаток тайны, поэтому посторонний, увидев адрес, саму тайну не узнает. При встрече каждый показывает другому, что знает её
const SECRET = /^[0-9a-f]{32}$/;
export const isSecret = (v) => typeof v === "string" && SECRET.test(v);
const hex = (bytes) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (byte) => byte.toString(16).padStart(2, "0")).join("");
export const newSecret = () => hex(16);
const addressOf = (secret) => digest(`movemo:${secret}`), proofOf = (secret, side, id) => digest(`${secret}:${side}:${id}`);

// ---------- большой экран: ждёт телефон ----------
export class ScreenLink {
  // onpacket получает каждое сообщение телефона. secret: тайна этого экрана, если браузер её сохранил
  constructor(onpacket) { this.onpacket = onpacket; this.code = null; this.url = null; this.secret = null; this.kind = "pose"; this.relays = []; this.source = null; this.guest = null; this.gone = new Set(); this.locked = () => false; }

  // Что сейчас должен искать телефон. Можно менять, не прерывая связь
  want(kind) {
    this.kind = kind;
    if (this.local) for (const id of this.local) fetch(`/link/want?code=${id}&kind=${kind}`, { method: "POST" }).catch(() => {});
    if (this.phone && this.phone.open) this.phone.send({ want: kind });
    for (const relay of this.relays) relay.want(kind);
  }

  // Новости занятия для телефона. Сеть может потерять сообщение, поэтому каждое описывает всё целиком, а не одно изменение
  say(news) {
    news = { ...news, me: this.guest };
    if (this.local) for (const id of this.local) fetch(`/link/say?code=${id}`, { method: "POST", body: JSON.stringify(news) }).catch(() => {});
    else if (this.phone && this.phone.open) this.phone.send({ want: this.kind, news });
    else if (this.source) this.source.say(news).catch(() => {});
  }

  // Слушаем один телефон, последний. Пока он занимается (locked), чужого не пускаем, а его самого пускаем: он мог вернуться после обрыва.
  // me: метка, которую телефон придумал себе сам
  _admit(me, source) {
    if (this.gone.has(me) || (this.locked() && me !== this.guest)) return false;
    if (this.phone) { const old = this.phone; if (me !== this.guest && old.open) old.send({ bye: true }); setTimeout(() => old.close(), 500); }
    if (this.guest && me !== this.guest) this.gone.add(this.guest);
    for (const relay of this.relays) if (relay !== source) relay.current = null;
    this.guest = me; this.phone = null; this.source = source; return true;
  }

  // Отключить телефон: он решит, что его сменил другой
  dismiss() { this.gone.add(this.guest); this.guest = "-"; this.say({}); this.source = null; }

  // Адрес самого приложения с тем же кодом: по нему телефон открывает меню, а не только камеру
  get appUrl() { return this.url.replace("phone/#", "#"); }

  // Начинает ждать телефон. После этого в url лежит адрес, который надо открыть на телефоне.
  // Код один на всё время, поэтому второй вызов ждёт первый, а не начинает заново
  open() {
    this.opening = this.opening || this._open().catch((error) => { this.opening = null; throw error; });
    return this.opening;
  }

  async _open() {
    this.code = newCode();
    const home = this.secret && await addressOf(this.secret);                   // второй адрес, постоянный: для телефона, который нас помнит
    if (LOCAL) {
      const info = await fetch("/link/info").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (info) return this._openLocal(info, home);
    }
    // Ждём телефон сразу на всех путях. Код можно показывать, как только готов хотя бы один
    const relays = (id, pact) => CONFIG.relays.map((url) => { const relay = new RelayScreen(url, id, this.onpacket, { pact, admit: (me) => this._admit(me, relay) }); return relay; });
    const byCode = relays(this.code, null), known = home ? relays(home, this.secret) : [];
    this.relays = [...byCode, ...known]; this.want(this.kind);
    if (home) this._waitKnown(home, known);
    await Promise.any([this._openPeer(this.code), ...byCode.map((relay) => Promise.race([relay.open(), wait(15000)]))]);
    this.url = `${CONFIG.site}phone/#${this.code}`;
  }
  _waitKnown(home, relays) {
    for (const relay of relays) relay.open().catch(() => {});
    const peer = () => this._openPeer(home, this.secret).catch(() => setTimeout(peer, 10000));      // страницу только что обновили, и адрес ещё занят прошлой: пробуем снова
    peer();
  }

  _openLocal(info, home) {
    this.local = [this.code, home].filter(Boolean);
    for (const id of this.local) {
      const stream = new EventSource(`/link/listen?code=${id}`);                // если связь прервётся, браузер сам подключится снова
      stream.onmessage = (event) => { const packet = JSON.parse(event.data); if (packet.me === this.guest || this._admit(packet.me, null)) this.onpacket(packet); };
      stream.onopen = () => this.want(this.kind);
    }
    this.url = `${info.url}#${this.code}`;
  }

  _openPeer(id, secret = null) {
    return new Promise((resolve, reject) => {
      const peer = new Peer(PREFIX + id, ICE);
      peer.on("open", resolve);
      peer.on("connection", (link) => {
        const { me, proof } = link.metadata || {}, opened = new Promise((done) => { link.on("open", done); });
        link.on("data", (packet) => { if (this.phone === link) this.onpacket(packet); });
        Promise.all([secret && proofOf(secret, "phone", link.peer), secret && proofOf(secret, "screen", link.peer), opened]).then(([right, ours]) => {
          if (secret && proof !== right) return link.close();
          if (!this._admit(me, null)) { link.send({ busy: true }); setTimeout(() => link.close(), 500); return; }
          this.phone = link; link.send({ proof: ours, want: this.kind });
        });
      });
      // Видео берём только от того телефона, который шлёт точки. 700 килобит в секунду хватает для угла экрана и не греет телефон
      peer.on("call", (call) => {
        if (!this.phone || call.peer !== this.phone.peer) return;
        let video = null;                                                       // у каждого звонка свой <video>: прошлый звонок браузер закрывает с опозданием, и он не должен погасить новый
        call.on("stream", (stream) => { if (video) return; video = Object.assign(document.createElement("video"), { muted: true, playsInline: true, srcObject: stream }); video.play().catch(() => {}); if (this.video) this.video.srcObject = null; this.video = video; });
        call.on("close", () => { if (video) video.srcObject = null; if (this.video === video) this.video = null; });
        call.answer(undefined, { sdpTransform: (sdp) => sdp.replace(/(m=video.*\r\n(?:i=.*\r\n)?c=.*\r\n)/, "$1b=AS:700\r\n") });
      });
      peer.on("disconnected", () => { if (!peer.destroyed) setTimeout(() => peer.reconnect(), 2000); });   // уже подключённый телефон это не трогает
      peer.on("error", (error) => { reject(error); if (secret && !peer.id) peer.destroy(); });      // после open уже ничего не меняет
    });
  }
}
const wait = (ms) => new Promise((_, reject) => { setTimeout(() => reject(new Error("долго нет ответа")), ms); });

// ---------- телефон: шлёт точки ----------
export class PhoneLink {
  // where: { code } с экрана или { secret } знакомого экрана.
  // onstate(true или false): экран на связи или нет. onwant("pose" или "hand"): что экран просит искать. onnews: новости занятия, ещё не проверенные.
  // onaway("bye" или "busy"): экран занял другой телефон. После "bye" связь закрыта, после "busy" пробуем снова сами. stream: видео с камеры телефона
  constructor(where, { stream = null, ...handlers } = {}) {
    this.stream = stream; this.code = where.code; this.secret = where.secret ?? null; this.me = hex(6); this.ready = false; this.busy = false; this.closed = false; this.mine = false; this.tries = 0; this.relays = [];
    this.listen(handlers);
    if (LOCAL) { this.ready = true; return; }
    this._connect(); this._waitDirect();
  }
  // Кто слушает: связь живёт дольше, чем одно занятие
  listen({ onstate = () => {}, onwant = () => {}, onnews = () => {}, onaway = () => {} }) { Object.assign(this, { onstate, onwant, onnews, onaway }); }
  // Экран сказал свою тайну. Следующий раз ищем его по ней: код живёт, только пока открыта страница на экране
  remember(secret) { this.secret = secret; }
  get id() { return this.secret ? addressOf(this.secret) : Promise.resolve(this.code); }

  _state(ready) { if (this.ready !== ready) { this.ready = ready; this.onstate(ready); } }
  _want(kind) { if (kind === "pose" || kind === "hand") this.onwant(kind); }
  _news(news) {
    if (!news) return;
    if (news.me && news.me !== this.me) { if (this.mine) this._away("bye"); return; }          // экран говорит уже с другим телефоном. Пока он не ответил нам ни разу, это просто старые новости
    this.mine = true; this.wantsPicture = news.pic === true; this.onnews(news);
  }
  _away(why) { if (this.closed) return; if (why === "bye") this.close(); this._state(false); this.onaway(why); }
  _waitDirect() {
    setTimeout(async () => {
      const { secret } = this, id = await this.id;
      if (!this.link && !this.relays.length && !this.closed) this.relays = CONFIG.relays.map((url) => new RelayPhone(url, id, (kind) => this._want(kind), (news) => this._news(news), secret));
    }, 5000);
  }

  // Прямая связь. Пока её нет, пробуем снова: быстро, а если точки уже идут через сервер, то редко
  async _connect() {
    const { secret } = this, id = PREFIX + await this.id, name = PREFIX + newCode() + newCode();
    const [proof, right] = secret ? await Promise.all([proofOf(secret, "phone", name), proofOf(secret, "screen", name)]) : [];
    if (this.closed) return;
    const peer = this.peer = new Peer(name, ICE);
    const again = this.again = (pause = 0) => {
      if (this.peer !== peer) return;
      this.tries += 1;
      const lost = Boolean(this.link);                                          // связь была и пропала: первый раз пробуем сразу
      if (lost) this._waitDirect();
      this.peer = this.link = this.call = null; this.heard = 0; peer.destroy();
      setTimeout(() => this._connect(), pause || (this.relays.length && this.relays.some((r) => r.ready) ? 20000 : lost ? 300 : Math.min(8000, 1500 + this.tries * 500)));
    };
    const broken = () => again();
    peer.on("open", () => {
      const link = peer.connect(id, { serialization: "json", reliable: false, metadata: { me: this.me, proof } });
      link.on("data", (message) => {
        if (!message) return;
        if (message.bye) return this._away("bye");
        if (message.busy) { this._away("busy"); return again(10000); }
        if (this.link !== link) {                                               // первое сообщение: экран нас принял
          if (secret && message.proof !== right) return;
          this.link = link; this.tries = 0; this._closeRelays(); this._call();
        }
        if (message.news) this.heard = performance.now();
        this._want(message.want); this._news(message.news);
      });
      link.on("close", broken); link.on("error", broken);
      setTimeout(() => { if (this.link !== link) again(); }, 12000);
    });
    peer.on("error", broken);                                                   // экран закрыт или нет сети: пробуем снова
  }

  _call() { if (this.stream && this.link) this.call = this.peer.call(this.link.peer, this.stream); }
  // Камеру включили или переключили. hide: занятие кончилось, видео больше не нужно, а связь остаётся
  show(stream) {
    this.stream = stream;
    const sender = this.call?.peerConnection?.getSenders().find((s) => s.track?.kind === "video");
    if (sender) sender.replaceTrack(stream.getVideoTracks()[0]).catch(() => {}); else this._call();
  }
  hide() { this.stream = null; this.call?.close(); this.call = null; }

  // Экран просит снимки, потому что видео у него не показывается. Шлём их, только если до экрана ничего чужого нет: на сервер картинку не отправляем
  get pictures() { return Boolean(this.wantsPicture) && !this.closed && (LOCAL ? !this.busy : Boolean(this.link?.open) && this.link.dataChannel.bufferedAmount === 0); }

  // Отправляет кадр. Если прошлый ещё не ушёл, этот пропускаем: опоздавшие точки не нужны
  send(packet) {
    if (this.closed) return;
    packet = { ...packet, me: this.me };
    if (LOCAL) { this._post(packet); return; }
    const now = performance.now();
    if (this.heard && now - this.sent > 1500) this.heard = now;                   // сами молчали, например страница была свёрнута: экран тут ни при чём
    this.sent = now;
    if (this.link && this.heard && now - this.heard > DEAD) this.again();
    const direct = Boolean(this.link && this.link.open), relay = this.relays.find((r) => r.ready);
    this._state(direct || Boolean(relay));
    if (direct) { if (this.link.dataChannel.bufferedAmount < 4000) this.link.send(packet); }
    else if (relay) { delete packet.pic; relay.send(packet).catch(() => {}); }        // связь могла оборваться только что: снимок на сервер не уходит никогда
  }

  async _post(packet) {
    if (this.busy) return;
    this.busy = true;
    try { const answer = await fetch(`/link/send?code=${await this.id}`, { method: "POST", body: JSON.stringify(packet) }); const { screens, want, news } = await answer.json(); if (!this.closed) { this._state(screens > 0); this._want(want); this._news(news); } }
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
export function packFrame(time, points, width, height, kind = "pose", hand = 0) {
  return { ...(kind === "hand" ? { s: round(hand, 100) } : {}), t: Math.round(time), w: width, h: height, k: kind, p: points ? points.flatMap((q) => [round(q.x, 1e4), round(q.y, 1e4), kind === "hand" ? round(q.z, 1e4) : round(q.visibility, 100)]) : null };
}
// Снимок с камеры: маленький JPEG в base64. PeerJS не отправляет сообщения длиннее 16 килобайт
export const PICTURE = 12000;
export const readPicture = (packet) => (typeof packet?.pic === "string" && packet.pic.length <= PICTURE && /^[A-Za-z0-9+/]+=*$/.test(packet.pic) ? packet.pic : null);
// Возвращает null, если пришло что-то непонятное
export function unpackFrame(packet) {
  const { t, w, h, k, p, s } = packet || {}, count = k === "hand" ? HAND : POSE;
  if (![t, w, h].every((n) => Number.isFinite(n) && n >= 0) || !w || !h) return null;
  if (k !== "hand" && k !== "pose") return null;
  if (p === null) return { time: t, width: w, height: h, kind: k, points: null };
  if (!Array.isArray(p) || p.length !== count * 3 || !p.every(Number.isFinite)) return null;
  return { time: t, width: w, height: h, kind: k, hand: Math.abs(s) <= 1 ? s : 0, points: Array.from({ length: count }, (_, i) => ({ x: p[i * 3], y: p[i * 3 + 1], ...(k === "hand" ? { z: p[i * 3 + 2], visibility: 1 } : { visibility: p[i * 3 + 2] }) })) };
}
