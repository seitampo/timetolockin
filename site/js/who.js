// Что телефон и экран говорят друг другу в меню, пока занятия нет. Главный здесь телефон: дневник лежит только в нём.
// Как и в remote.js, здесь только упаковка и проверка. Сообщения теряются, поэтому каждое повторяется, пока другая сторона не ответит, что получила.
//
// Телефон -> экран, раз в секунду:
//   hi    { rev, page: [номер, экран], ask, did, who, leave }
//         rev: номер нынешних данных. who: сами данные, их шлём, пока экран не назовёт тот же rev. page: что открыто на телефоне.
//         ask: телефон ещё не знает тайну экрана и просит её (link.js). did: какие просьбы экрана выполнены. leave: телефон отключается
// Экран -> телефон, вместе с новостями занятия (remote.js):
//   seen  номер данных, которые экран уже показывает. pair: тайна экрана
//   wish  [номер, данные]: на экране поменяли программу или наряд, телефон должен сохранить. begin: [номер, упражнение или null]: на экране нажали «Начать»
import { AREAS, EXERCISES, ORDER } from "./exercises.js";
import { Dates, isBackup, trainedDays } from "./storage.js";

export const PAGES = ["home", "program", "wardrobe", "progress", "pain", "camera", "other"];
const DETAILS = 56, ROWS = 400, DAYS = 400;               // за сколько дней показываем повторы; сколько строк и дней помещается в одно сообщение

const SIDES = ["left", "right", "both"], whole = (v, low, high) => Number.isInteger(v) && v >= low && v <= high, list = (v, most) => Array.isArray(v) && v.length <= most;
const outfit = (raw) => (raw && typeof raw === "object" ? Object.fromEntries(Object.entries(raw).filter(([slot, item]) => /^\w{1,12}$/.test(slot) && typeof item === "string" && /^\w{0,12}$/.test(item)).slice(0, 12)) : {});
const packPlan = (plan) => ORDER.map((id) => [plan[id].on ? 1 : 0, plan[id].reps, plan[id].hold]);
function readPlan(raw) {
  if (!list(raw, ORDER.length) || raw.length !== ORDER.length || !raw.every((p) => list(p, 3) && whole(p[0], 0, 1) && whole(p[1], 3, 20) && whole(p[2], 1, 10))) return null;
  return Object.fromEntries(ORDER.map((id, i) => [id, { on: raw[i][0] === 1, reps: raw[i][1], hold: raw[i][2] }]));
}

// Меню на экране. Ответы про боль не отправляем совсем: телевизор видят все, кто в комнате. Поэтому и график боли есть только на телефоне
export function packWho(player, look, lang, today = Dates.key()) {
  if (!player) return { lang, name: "" };                                             // телефон подключился раньше, чем человек познакомился с приложением
  const ago = (day) => Dates.between(day, today), fits = (n) => n >= 0 && n < 3000, sums = new Map();
  for (const s of player.sessions) if (fits(ago(s.day)) && ago(s.day) < DETAILS) for (const i of s.items) {
    const key = [ago(s.day), ORDER.indexOf(i.exercise), i.leg === "left" ? 0 : 1].join(), row = sums.get(key) ?? sums.set(key, [...key.split(",").map(Number), 0, 0]).get(key);
    row[3] += i.reps; row[4] += Object.values(i.errors).reduce((a, b) => a + b, 0);
  }
  return { lang, today, name: player.name, mode: player.mode, area: player.area, leg: player.leg, arm: player.arm, plan: packPlan(player.plan), look,
    days: trainedDays(player).map(ago).filter(fits).slice(-DAYS), rest: player.restDays.map(ago).filter((n) => n >= -1 && n < DAYS).slice(-DAYS), rows: [...sums.values()].slice(-ROWS) };
}

const DAY = /^\d{4}-\d\d-\d\d$/, LANGS = ["ru", "en"];
// Возвращает { lang, today, player } или null. Человек собран так же, как в дневнике, поэтому экраны меню рисуют его как обычно. player: null, если на телефоне ещё не познакомились
export function readWho(raw) {
  if (!raw || typeof raw.name !== "string") return null;
  const lang = LANGS.includes(raw.lang) ? raw.lang : undefined, plan = readPlan(raw.plan);
  if (!raw.name) return { lang, today: null, player: null };
  if (!plan || !DAY.test(raw.today) || !Object.hasOwn(AREAS, String(raw.area)) || !SIDES.includes(raw.leg) || !SIDES.includes(raw.arm) || !list(raw.days, DAYS) || !list(raw.rest, DAYS) || !list(raw.rows, ROWS)) return null;
  if (!raw.days.every((n) => whole(n, 0, 3000)) || !raw.rest.every((n) => whole(n, -1, 3000)) || !raw.rows.every((r) => list(r, 5) && r.length === 5 && whole(r[0], 0, DETAILS) && whole(r[1], 0, ORDER.length - 1) && whole(r[2], 0, 1) && whole(r[3], 0, 9999) && whole(r[4], 0, 9999))) return null;
  const byDay = new Map(raw.days.map((n) => [n, []]));
  for (const [n, exercise, leg, reps, fails] of raw.rows) { if (!byDay.has(n)) byDay.set(n, []); byDay.get(n).push({ exercise: ORDER[exercise], leg: leg ? "right" : "left", target: reps, reps, misses: 0, best: null, errors: fails ? { all: fails } : {} }); }
  // О давних днях известно только, что занятие было: этого хватает для серии и гардероба
  const sessions = [...byDay].sort(([a], [b]) => b - a).map(([n, items]) => ({ day: Dates.shift(raw.today, -n), time: "", view: "game", painBefore: null, painAfter: null, stopped: false, points: 0, items: items.length ? items : [{ exercise: ORDER[0], leg: "right", target: 1, reps: 1, misses: 0, best: null, errors: {} }] }));
  const player = { id: "guest", name: raw.name.slice(0, 20), mode: raw.mode === "serious" ? "serious" : "game", area: raw.area, leg: raw.leg, arm: raw.arm, plan, look: outfit(raw.look), sessions, restDays: raw.rest.map((n) => Dates.shift(raw.today, -n)) };
  return isBackup({ players: [player] }) ? { lang, today: raw.today, player } : null;
}

// То, что можно поменять на экране
export const packWish = ({ area, leg, arm, plan, look }) => ({ area, leg, arm, plan: packPlan(plan), look });
export function readWish(raw) {
  const plan = readPlan(raw?.plan);
  return plan && Object.hasOwn(AREAS, String(raw.area)) && SIDES.includes(raw.leg) && SIDES.includes(raw.arm) ? { area: raw.area, leg: raw.leg, arm: raw.arm, plan, look: outfit(raw.look) } : null;
}
// Просьба с номером: [номер, что внутри] или null
export const numbered = (raw) => (list(raw, 2) && whole(raw[0], 1, Number.MAX_SAFE_INTEGER) ? { id: raw[0], what: raw[1] } : null);
export const readBegin = (what) => (Object.hasOwn(EXERCISES, String(what)) ? what : null);

export function readHi(raw) {
  if (!raw || !whole(raw.rev, 0, Number.MAX_SAFE_INTEGER) || !list(raw.page, 2) || !whole(raw.page[0], 0, 1e6)) return null;
  return { rev: raw.rev, visit: raw.page[0], page: PAGES.includes(raw.page[1]) ? raw.page[1] : "other", ask: raw.ask === true, leave: raw.leave === true, did: list(raw.did, 2) ? raw.did.filter(Number.isInteger) : [], who: raw.who ? readWho(raw.who) : null };
}
