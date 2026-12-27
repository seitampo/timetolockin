import { LANG, t } from "./i18n.js";
import { CONFIG } from "./config.js";
import { AREAS, EXERCISES, ORDER, areaOf, errorName } from "./exercises.js";

// Люди и их дневники. Всё хранится только в этом браузере, в localStorage.
//
// player  = { id, name, mode: "game" | "serious", area: "knee" | "shoulder" | "hand", leg: "left" | "right" | "both", arm: то же для руки, plan, sessions: [], restDays: ["2026-12-24"] }
// session = { day, time, view: "game" | "show", painBefore, painAfter, stopped, points,
//             items: [{ exercise, leg, target, reps, misses, best, errors: { ключ: сколько раз } }] }
//             leg это рабочая сторона, для упражнений рукой тоже: так устроены первые дневники
//             reps это засчитанные повторы, errors это незасчитанные из-за ошибок, misses это недотянутые
//             best это лучший угол по камере. Он неточный, поэтому людям его не показываем, но в дневнике храним: пригодится, если проверим камеру прибором

export const Dates = {
  today: null,                                                              // экран показывает меню с телефона: день тоже берём оттуда, часы телевизора часто врут
  key(date = null) { if (!date && this.today) return this.today; date ??= new Date(); return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-"); },
  shift(key, days) { const [y, m, d] = key.split("-").map(Number); return this.key(new Date(y, m - 1, d + days)); },
  between(a, b) { const at = (key) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((at(b) - at(a)) / 86400000); },
  text(key, options = { day: "numeric", month: "long" }) { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString(LANG === "ru" ? "ru" : "en-GB", options); },
};

export const Store = {
  key: "vzlet-app-1",                                                      // старое имя приложения. Не менять: под ним у людей лежит дневник
  data: { players: [], current: null, muted: false, phone: false },
  broken: false,
  guest: null,                                                             // на большом экране: копия человека с телефона (who.js). В этом браузере она не сохраняется
  onsave: () => {},

  load() {
    try { const saved = JSON.parse(localStorage.getItem(this.key)); if (isBackup(saved)) this.data = upgrade(saved); }
    catch { this.broken = true; }
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch { this.broken = true; } this.onsave(); },
  get player() { return this.guest || this.data.players.find((p) => p.id === this.data.current) || null; },
  addPlayer(name, side, area = "knee", mode = "game") {
    const player = { id: `p${Date.now()}${Math.floor(Math.random() * 1000)}`, name, mode, area, leg: side, arm: side, plan: structuredClone(CONFIG.plan), sessions: [], restDays: [] };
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

// Старые дневники. В первой версии повторы с ошибкой тоже засчитывались, а чистые хранились отдельно в clean.
// Потом появились плечо и пальцы: добавляем их упражнения в план. До двух режимов был один, игровой
export function upgrade(data) {
  for (const player of data.players) {
    if (!AREAS[player.area]) player.area = "knee";
    if (!player.arm) player.arm = "right";
    if (player.mode !== "serious") player.mode = "game";
    player.plan = { ...structuredClone(CONFIG.plan), ...player.plan };
  }
  for (const player of data.players) for (const session of player.sessions) for (const item of session.items) if ("clean" in item) { item.reps = item.clean; delete item.clean; }
  return data;
}

// Одно упражнение из занятия. Приходит из файла копии или с большого экрана, поэтому проверяем каждое поле
export function isItem(i) {
  return Boolean(i) && ORDER.includes(i.exercise) && ["left", "right"].includes(i.leg) && [i.target, i.reps, i.misses].every(Number.isFinite)
    && (i.best === null || Number.isFinite(i.best)) && Boolean(i.errors) && typeof i.errors === "object" && Object.values(i.errors).every(Number.isFinite);
}

// Проверяем файл копии, прежде чем заменить им дневник
export function isBackup(data) {
  const text = (v) => typeof v === "string", day = (v) => text(v) && /^\d{4}-\d\d-\d\d$/.test(v), number = Number.isFinite;
  const session = (s) => s && day(s.day) && text(s.time) && number(s.points) && [s.painBefore, s.painAfter].every((v) => v === null || number(v)) && Array.isArray(s.items) && s.items.every(isItem);
  const plan = (p) => p && ORDER.every((id) => (!p[id] && EXERCISES[id].area !== "knee") || p[id] && typeof p[id].on === "boolean" && number(p[id].reps) && number(p[id].hold));
  const player = (p) => p && text(p.id) && text(p.name) && ["left", "right", "both"].includes(p.leg) && [undefined, "left", "right", "both"].includes(p.arm) && plan(p.plan) && Array.isArray(p.sessions) && p.sessions.every(session) && Array.isArray(p.restDays) && p.restDays.every(day);
  return Boolean(data) && Array.isArray(data.players) && data.players.every(player);
}

// ---------- подсчёты по дневнику ----------
export const repsIn = (session) => session.items.reduce((sum, item) => sum + item.reps, 0);
export const failsIn = (session) => session.items.reduce((sum, item) => sum + Object.values(item.errors).reduce((a, b) => a + b, 0), 0);
export const trainedDays = (player) => [...new Set(player.sessions.filter((s) => repsIn(s) > 0).map((s) => s.day))].sort();

// Занимался ли этим разделом в этот день
export const trainedArea = (player, day, area) => player.sessions.some((s) => s.day === day && s.items.some((i) => i.reps > 0 && EXERCISES[i.exercise].area === area));

// Неделя с понедельника по воскресенье, в которую входит этот день
export function weekOf(today = Dates.key()) {
  const [y, m, d] = today.split("-").map(Number), monday = Dates.shift(today, -((new Date(y, m - 1, d).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => Dates.shift(monday, i));
}
export const daysThisWeek = (player, today = Dates.key()) => { const trained = new Set(trainedDays(player)); return weekOf(today).filter((day) => trained.has(day)).length; };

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
// Очки только за первое занятие раздела в этот день: игра не должна подталкивать перегружать то, что болит
export function sessionPoints(items, finished, alreadyToday) {
  if (alreadyToday) return 0;
  const { rep, finish } = CONFIG.points;
  return items.reduce((sum, i) => sum + i.reps * rep, 0) + (finished ? finish : 0);
}

// Что делать сегодня в разделе. Сильнее болит, значит меньше повторов и без самого тяжёлого упражнения.
export function todayPlan(player, pain, area = player.area) {
  if (pain !== null && pain >= CONFIG.pain.stop) return [];
  const light = pain !== null && pain >= CONFIG.pain.light, items = [];
  for (const id of AREAS[area].order) {
    const { on, reps, hold } = player.plan[id];
    if (!on || (light && id === AREAS[area].skip)) continue;
    const side = player[AREAS[area].side], sides = !EXERCISES[id].oneSide ? [side === "left" ? "left" : "right"] : side === "both" ? ["right", "left"] : [side];
    for (const leg of sides) items.push({ exercise: id, leg, reps: light ? Math.ceil(reps / 2) : reps, hold });
  }
  return items;
}
export const planMinutes = (items) => Math.max(1, Math.round((items.reduce((sum, i) => sum + i.reps * (i.hold + 4) + 20, 0) + Math.max(0, items.length - 1) * CONFIG.restSeconds) / 60));

export function diaryCsv(player) {
  const rows = [[t`день`, t`время`, t`режим`, t`упражнение`, t`сторона`, t`засчитано`, t`с ошибкой`, t`недотянул`, t`боль до`, t`боль после`, t`остановился из-за боли`, t`ошибки`]];
  for (const s of player.sessions) for (const i of s.items) {
    const errors = Object.entries(i.errors).map(([key, count]) => `${errorName(i.exercise, key)}: ${count}`).join("; ");
    rows.push([s.day, s.time, s.view === "game" ? t`игра` : t`показ`, EXERCISES[i.exercise].name, areaOf(i.exercise).sides[i.leg], i.reps, failsIn({ items: [i] }), i.misses, s.painBefore ?? "", s.painAfter ?? "", s.stopped ? t`да` : "", errors]);
  }
  return rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";")).join("\r\n");
}

// Придуманный дневник, чтобы увидеть, как выглядит прогресс через месяц
export function examplePlayer(today = Dates.key()) {
  const wave = (i, salt) => { const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x); };
  const player = { id: "example", name: t`Пример`, area: "knee", leg: "right", arm: "right", plan: structuredClone(CONFIG.plan), sessions: [], restDays: [], example: true };
  for (let ago = 27; ago >= 0; ago -= 1) {
    const i = 27 - ago, day = Dates.shift(today, -ago);
    if ([4, 11, 12, 19].includes(i)) continue;
    const grow = i / 27, before = Math.max(0, Math.round(3.4 - 2.8 * grow + wave(i, 1) - 0.4)), items = [];
    const make = (exercise, best, errors) => { items.push({ exercise, leg: "right", target: 8, reps: 8, misses: Math.round(wave(i, 9) * 1.4), best: Math.round(best), errors }); };
    const slips = (key, start, salt) => { const n = Math.round(start * (1 - grow) + wave(i, salt)); return n > 0 ? { [key]: n } : {}; };
    make("seated", 148 + 22 * grow + wave(i, 2) * 5, slips("lean_back", 4, 5)); make("raise", 33 + 12 * grow + wave(i, 3) * 4, slips("knee_bend", 3, 6));
    if (before < 3) make("squat", 44 + 22 * grow + wave(i, 4) * 5, slips("lean_forward", 2, 7));
    make("arm_side", 62 + 26 * grow + wave(i, 10) * 5, slips("elbow_bend", 3, 11)); make("arm_back", 24 + 16 * grow + wave(i, 12) * 4, slips("lean_forward", 2, 13));
    make("fist", 150 + 65 * grow + wave(i, 14) * 9, slips("finger_out", 3, 15)); make("pinch", 58 + 30 * grow + wave(i, 16) * 5, slips("other_finger", 2, 17));
    player.sessions.push({ day, time: "18:30", view: "game", painBefore: before, painAfter: Math.max(0, before + (wave(i, 8) > 0.75 ? 1 : 0) - (wave(i, 8) < 0.3 ? 1 : 0)), stopped: false, points: sessionPoints(items, true, false), items });
  }
  return player;
}
