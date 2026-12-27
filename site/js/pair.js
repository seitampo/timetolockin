// Связь с большим экраном, пока на телефоне открыто меню. Первый раз экран находят по QR-коду, потом телефон помнит его и подключается сам.
// Дневник, программа и наряд лежат здесь, на телефоне. Экран получает только занятие, когда оно начинается (screens/remote.js).
import { LANG } from "./i18n.js";
import { PhoneLink, isSecret } from "./link.js";

const KEY = "vzlet-screen", QUIET = 5000, PATIENCE = 12000;                        // мс: экран молчит, значит его нет; сколько ищем, прежде чем сказать, что не нашли

export const Pair = {
  link: null, shooter: null, onchange: () => {},                                   // shooter: занятие, которое сейчас снимает этот телефон (shooter.js)
  known: null, state: "none", oops: null,                                          // known: тайна экрана. state: none, seek, on, lost, busy, away. oops: последняя ошибка игры на экране
  heard: -Infinity, since: 0,

  // Открыли приложение: если экран знаком, ищем его
  start() {
    try { const saved = localStorage.getItem(KEY); this.known = isSecret(saved) ? saved : null; } catch { /* память браузера закрыта: каждый раз по коду */ }
    setInterval(() => this.tick(), 1000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { this.since = performance.now(); this.tick(); } });
    if (this.known) this.connect({ secret: this.known });
  },

  connect(where) {
    this.link?.close(); this.heard = -Infinity; this.since = performance.now();
    this.link = new PhoneLink(where, { onstate: () => { this.shooter?.onchange(); this.look(); }, onwant: (kind) => this.shooter?._want(kind), onnews: (raw) => { this.hear(raw); this.shooter?.onnews?.(raw); }, onaway: (why) => this.look(why) });
    this.look(); this.tick();
  },
  again() { if (this.known) this.connect({ secret: this.known }); },
  forget() {
    if (this.link) this._send(true);
    const { link } = this; this.link = null; setTimeout(() => link?.close(), 500);
    this.known = this.oops = null; try { localStorage.removeItem(KEY); } catch { /* нечего забывать */ }
    this.look();
  },

  get on() { return this.state === "on"; },
  // Что показать на кнопке. why: экран занят другим телефоном ("bye": нас сменили, "busy": там идёт занятие)
  look(why = null) {
    const now = performance.now(), fresh = Boolean(this.link?.ready) && now - this.heard < QUIET;
    const next = !this.link ? "none" : this.link.closed ? "away" : fresh ? "on" : why === "busy" || (this.state === "busy" && now - this.since < PATIENCE) ? "busy" : now - this.since < PATIENCE ? "seek" : "lost";
    if (why === "busy" || (next !== "on" && this.state === "on")) this.since = now;
    if (next !== this.state) { this.state = next; this.onchange(); }
  },

  // ask: ещё не знаем тайну экрана и просим её
  _send(leave = false) { this.link.send({ t: Math.round(performance.now()), hi: { lang: LANG, ask: !this.link.secret, leave } }); },
  tick() {
    if (!this.link || this.link.closed || document.visibilityState !== "visible") return;
    if (!this.shooter?.active) this._send();                                       // во время занятия связь держат кадры
    this.look();
  },

  hear(raw) {
    if (!raw || typeof raw !== "object") return;
    this.heard = performance.now(); this.oops = typeof raw.oops === "string" ? raw.oops.slice(0, 200) : null;
    if (isSecret(raw.pair) && this.link.secret !== raw.pair) { this.known = raw.pair; this.link.remember(raw.pair); try { localStorage.setItem(KEY, raw.pair); } catch { /* память браузера закрыта */ } }
    this.look();
  },

  // Занятие: та же связь, к ней добавляется камера
  join(shooter) { this.shooter = shooter; },
  part(shooter) { if (this.shooter !== shooter) return; this.shooter = null; this.link?.hide(); },
};
