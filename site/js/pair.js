// Связь с большим экраном, пока на телефоне открыто меню. Первый раз экран находят по QR-коду, потом телефон помнит его и подключается сам.
// Дневник, программа и наряд лежат здесь, на телефоне. Экран показывает их копию, а то, что поменяли на экране, сохраняем тоже здесь.
import { Awake } from "./awake.js";
import { LANG } from "./i18n.js";
import { PhoneLink, isSecret } from "./link.js";
import { Store } from "./storage.js";
import { Outfit } from "../new/wear.js";
import { numbered, packWho, readBegin, readWish } from "./who.js";

const KEY = "vzlet-screen", QUIET = 5000, PATIENCE = 12000, AWAKE = 10 * 60000;    // мс: экран молчит, значит его нет; сколько ищем, прежде чем сказать, что не нашли; сколько не гасим телефон, если его не трогают

export const Pair = {
  link: null, shooter: null, onchange: () => {}, onbegin: () => {},                // shooter: занятие, которое сейчас снимает этот телефон (shooter.js)
  known: null, state: "none",                                                      // known: тайна экрана. state: none, seek, on, lost, busy, away
  page: "home", visit: 0, rev: 0, body: "", did: [0, 0], seen: null, heard: -Infinity, since: 0, touched: 0,

  // Открыли приложение: если экран знаком, ищем его
  start() {
    try { const saved = localStorage.getItem(KEY); this.known = isSecret(saved) ? saved : null; } catch { /* память браузера закрыта: каждый раз по коду */ }
    setInterval(() => this.tick(), 1000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { this.touched = this.since = performance.now(); this.tick(); } });
    addEventListener("pointerdown", () => { this.touched = performance.now(); }, true);
    Store.onsave = () => this.tick();
    if (this.known) this.connect({ secret: this.known });
  },

  connect(where) {
    this.link?.close(); this.seen = null; this.heard = -Infinity; this.since = this.touched = performance.now(); this.byCode = Boolean(where.code);
    this.link = new PhoneLink(where, { onstate: () => { this.shooter?.onchange(); this.look(); }, onwant: (kind) => this.shooter?._want(kind), onnews: (raw) => { this.hear(raw); this.shooter?.onnews?.(raw); }, onaway: (why) => this.look(why) });
    this.look(); this.tick();
  },
  again() { if (this.known) this.connect({ secret: this.known }); },
  forget() {
    if (this.link) this._send({ ...this.hi(), leave: true });
    const { link } = this; this.link = null; setTimeout(() => link?.close(), 500);
    this.known = null; try { localStorage.removeItem(KEY); } catch { /* нечего забывать */ }
    this.look();
  },

  get on() { return this.state === "on"; },
  // Что показать на кнопке. why: экран занят другим телефоном ("bye": нас сменили, "busy": там идёт занятие)
  look(why = null) {
    const now = performance.now(), fresh = Boolean(this.link?.ready) && now - this.heard < QUIET;
    const next = !this.link ? "none" : this.link.closed ? "away" : fresh ? "on" : why === "busy" || (this.state === "busy" && now - this.since < PATIENCE) ? "busy" : now - this.since < PATIENCE ? "seek" : "lost";
    if (why === "busy" || (next !== "on" && this.state === "on")) this.since = now;
    if (next === this.state) return;
    if (next === "on") Awake.on(); else if (this.state === "on" && !this.shooter) Awake.off();
    this.state = next; this.onchange();
  },

  // Что сейчас открыто на телефоне: экран откроет то же самое
  show(page) { this.page = page; this.visit += 1; this.tick(); },

  hi() {
    Outfit.player = Store.player;
    const who = packWho(Store.player, Outfit.now, LANG), body = JSON.stringify(who);
    if (body !== this.body) { this.body = body; this.rev = Math.max(this.rev + 1, Date.now()); }
    return { rev: this.rev, page: [this.visit, this.page], ask: !this.link.secret, did: this.did, who: this.seen === this.rev ? undefined : who };
  },
  _send(hi) { this.link.send({ t: Math.round(performance.now()), hi }); },
  tick() {
    if (!this.link || this.link.closed || document.visibilityState !== "visible") return;
    if (this.shooter?.active) return this.look();                                  // занятие идёт: кадры сами держат связь
    this._send(this.hi()); this.look();
    if (this.on && performance.now() - this.touched > AWAKE) Awake.off();
  },

  hear(raw) {
    if (!raw || typeof raw !== "object") return;
    this.heard = performance.now(); this.seen = Number.isInteger(raw.seen) ? raw.seen : null;
    if (isSecret(raw.pair) && this.link.secret !== raw.pair) { this.known = raw.pair; this.link.remember(raw.pair); try { localStorage.setItem(KEY, raw.pair); } catch { /* память браузера закрыта */ } }
    const wish = numbered(raw.wish), begin = numbered(raw.begin); let news = false;
    if (wish && wish.id !== this.did[0]) { this.did = [wish.id, this.did[1]]; news = true; this.save(readWish(wish.what)); }
    if (begin && begin.id !== this.did[1]) { this.did = [this.did[0], begin.id]; news = true; this.onbegin(readBegin(begin.what)); }
    if (news) { this.touched = performance.now(); this.tick(); }
    this.look();
  },
  save(wish) {
    const player = Store.player; if (!wish || !player) return;
    Object.assign(player, { area: wish.area, leg: wish.leg, arm: wish.arm }); for (const [id, plan] of Object.entries(wish.plan)) Object.assign(player.plan[id], plan);
    Outfit.player = player; for (const [slot, item] of Object.entries(wish.look)) if (Outfit.now[slot] !== item) Outfit.wear(slot, item);       // закрытую вещь гардероб не наденет
    Store.save(); this.onchange(true);
  },

  // Занятие: та же связь, к ней добавляется камера
  join(shooter) { this.shooter = shooter; },
  part(shooter) { if (this.shooter !== shooter) return; this.shooter = null; this.link?.hide(); if (this.on) Awake.on(); },
};
