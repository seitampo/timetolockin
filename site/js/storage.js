import { CONFIG } from "./config.js";
import { EXERCISES, ORDER, errorName } from "./exercises.js";

// Люди и их дневники. Всё хранится только в этом браузере, в localStorage.
//
// player  = { id, name, leg: "left" | "right" | "both", plan, sessions: [], restDays: ["2026-12-24"] }
// session = { day, time, view: "game" | "show", painBefore, painAfter, stopped, points,
//             items: [{ exercise, leg, target, reps, misses, best, errors: { ключ: сколько раз } }] }
//             reps это засчитанные повторы, errors это незасчитанные из-за ошибок, misses это недотянутые

export const Dates = {
  key(date = new Date()) { return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-"); },
  shift(key, days) { const [y, m, d] = key.split("-").map(Number); return this.key(new Date(y, m - 1, d + days)); },
  between(a, b) { const at = (key) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((at(b) - at(a)) / 86400000); },
  text(key, options = { day: "numeric", month: "long" }) { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("ru", options); },
};

export const Store = {
  key: "vzlet-app-1",
  data: { players: [], current: null, muted: false, phone: false },
  broken: false,

  load() {
    try { const saved = JSON.parse(localStorage.getItem(this.key)); if (isBackup(saved)) this.data = upgrade(saved); }
    catch { this.broken = true; }
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch { this.broken = true; } },
  get player() { return this.data.players.find((p) => p.id === this.data.current) || null; },
  addPlayer(name, leg) {
    const player = { id: `p${Date.now()}${Math.floor(Math.random() * 1000)}`, name, leg, plan: structuredClone(CONFIG.plan), sessions: [], restDays: [] };
    this.data.players.push(player); this.data.current = player.id; this.save();
    return player;
  },
  replace(data) {
    this.data = { ...data, current: data.players.some((p) => p.id === data.current) ? data.current : data.players[0].id, muted: Boolean(data.muted), phone: Boolean(data.phone) }; this.save();
  },
  removePlayer(id) {
    this.data.players = this.data.players.filter((p) => p.id !== id);
    if (this.data.current === id) this.data.current = this.data.players[0]?.id || null;
    this.save();
  },
};

// В первой версии повторы с ошибкой тоже засчитывались, а чистые хранились отдельно в clean
export function upgrade(data) {
  for (const player of data.players) for (const session of player.sessions) for (const item of session.items) if ("clean" in item) { item.reps = item.clean; delete item.clean; }
  return data;
}

// Проверяем файл копии, прежде чем заменить им дневник
export function isBackup(data) {
  const text = (v) => typeof v === "string", day = (v) => text(v) && /^\d{4}-\d\d-\d\d$/.test(v), number = (v) => Number.isFinite(v);
  const item = (i) => i && ["seated", "raise", "squat"].includes(i.exercise) && ["left", "right"].includes(i.leg) && [i.target, i.reps, i.misses].every(number)
    && (i.best === null || number(i.best)) && i.errors && typeof i.errors === "object" && Object.values(i.errors).every(number);
  const session = (s) => s && day(s.day) && text(s.time) && number(s.points) && [s.painBefore, s.painAfter].every((v) => v === null || number(v)) && Array.isArray(s.items) && s.items.every(item);
  const plan = (p) => p && ["seated", "raise", "squat"].every((id) => p[id] && typeof p[id].on === "boolean" && number(p[id].reps) && number(p[id].hold));
  const player = (p) => p && text(p.id) && text(p.name) && ["left", "right", "both"].includes(p.leg) && plan(p.plan) && Array.isArray(p.sessions) && p.sessions.every(session) && Array.isArray(p.restDays) && p.restDays.every(day);
  return Boolean(data) && Array.isArray(data.players) && data.players.every(player);
}

// ---------- подсчёты по дневнику ----------
export const repsIn = (session) => session.items.reduce((sum, item) => sum + item.reps, 0);
export const failsIn = (session) => session.items.reduce((sum, item) => sum + Object.values(item.errors).reduce((a, b) => a + b, 0), 0);
export const trainedDays = (player) => [...new Set(player.sessions.filter((s) => repsIn(s) > 0).map((s) => s.day))].sort();

// Серия: сколько дней с занятиями подряд. Один пропуск её не сбивает, день отдыха из-за боли тоже.
export function streak(player, today = Dates.key()) {
  const trained = trainedDays(player).filter((day) => day <= today), rest = new Set(player.restDays);
  let count = 0, next = today;
  for (const day of trained.reverse()) {
    let missed = 0;
    for (let d = Dates.shift(day, 1); d < next; d = Dates.shift(d, 1)) if (!rest.has(d)) missed += 1;
    if (missed > 1) break;
    count += 1; next = day;
  }
  return count;
}

export const totalPoints = (player) => player.sessions.reduce((sum, s) => sum + s.points, 0);
export function weekPoints(player, today = Dates.key()) {
  return player.sessions.filter((s) => { const ago = Dates.between(s.day, today); return ago >= 0 && ago < 7; }).reduce((sum, s) => sum + s.points, 0);
}
export function levelOf(points) {
  const index = CONFIG.levels.findLastIndex((need) => points >= need), from = CONFIG.levels[index], to = CONFIG.levels[index + 1] ?? null;
  return { level: index + 1, from, to, share: to === null ? 1 : (points - from) / (to - from) };
}
// Очки только за первое занятие дня: игра не должна подталкивать перегружать больное колено
export function sessionPoints(items, finished, alreadyToday) {
  if (alreadyToday) return 0;
  const { rep, finish } = CONFIG.points;
  return items.reduce((sum, i) => sum + i.reps * rep, 0) + (finished ? finish : 0);
}

// Что делать сегодня. Сильнее болит, значит меньше повторов и без приседаний.
export function todayPlan(player, pain) {
  if (pain !== null && pain >= CONFIG.pain.stop) return [];
  const light = pain !== null && pain >= CONFIG.pain.light, items = [];
  for (const id of ORDER) {
    const { on, reps, hold } = player.plan[id];
    if (!on || (light && id === "squat")) continue;
    const legs = id === "squat" ? [player.leg === "left" ? "left" : "right"] : player.leg === "both" ? ["right", "left"] : [player.leg];
    for (const leg of legs) items.push({ exercise: id, leg, reps: light ? Math.ceil(reps / 2) : reps, hold });
  }
  return items;
}
export const planMinutes = (items) => Math.max(1, Math.round((items.reduce((sum, i) => sum + i.reps * (i.hold + 4) + 20, 0) + Math.max(0, items.length - 1) * CONFIG.restSeconds) / 60));

export function diaryCsv(player) {
  const rows = [["день", "время", "режим", "упражнение", "нога", "засчитано", "с ошибкой", "недотянул", "лучший угол", "боль до", "боль после", "остановился из-за боли", "ошибки"]];
  for (const s of player.sessions) for (const i of s.items) {
    const errors = Object.entries(i.errors).map(([key, count]) => `${errorName(i.exercise, key)}: ${count}`).join("; ");
    rows.push([s.day, s.time, s.view === "game" ? "игра" : "показ", EXERCISES[i.exercise].name, i.leg === "left" ? "левая" : "правая", i.reps, failsIn({ items: [i] }), i.misses, i.best ?? "", s.painBefore ?? "", s.painAfter ?? "", s.stopped ? "да" : "", errors]);
  }
  return rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";")).join("\r\n");
}

// Придуманный дневник, чтобы увидеть, как выглядит прогресс через месяц
export function examplePlayer(today = Dates.key()) {
  const wave = (i, salt) => { const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x); };
  const player = { id: "example", name: "Пример", leg: "right", plan: structuredClone(CONFIG.plan), sessions: [], restDays: [], example: true };
  for (let ago = 27; ago >= 0; ago -= 1) {
    const i = 27 - ago, day = Dates.shift(today, -ago);
    if ([4, 11, 12, 19].includes(i)) continue;
    const grow = i / 27, before = Math.max(0, Math.round(3.4 - 2.8 * grow + wave(i, 1) - 0.4)), items = [];
    const make = (exercise, best, errors) => { items.push({ exercise, leg: "right", target: 8, reps: 8, misses: Math.round(wave(i, 9) * 1.4), best: Math.round(best), errors }); };
    const slips = (key, start, salt) => { const n = Math.round(start * (1 - grow) + wave(i, salt)); return n > 0 ? { [key]: n } : {}; };
    make("seated", 148 + 22 * grow + wave(i, 2) * 5, slips("lean_back", 4, 5)); make("raise", 33 + 12 * grow + wave(i, 3) * 4, slips("knee_bend", 3, 6));
    if (before < 3) make("squat", 44 + 22 * grow + wave(i, 4) * 5, slips("lean_forward", 2, 7));
    player.sessions.push({ day, time: "18:30", view: "game", painBefore: before, painAfter: Math.max(0, before + (wave(i, 8) > 0.75 ? 1 : 0) - (wave(i, 8) < 0.3 ? 1 : 0)), stopped: false, points: sessionPoints(items, true, false), items });
  }
  return player;
}
