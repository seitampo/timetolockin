// Что телефон и большой экран говорят друг другу, кроме точек тела. Здесь только упаковка и проверка: сообщение могло прийти от кого угодно.
//
// Телефон -> экран, вместе с каждым кадром, пока экран не подтвердит:
//   job      занятие, выбранное на телефоне: { id, lang, view, level, look, items: [[упражнение, сторона, повторы, удержание], ...] }. lang: язык телефона, экран переходит на него. look: во что одет герой. Дневник и ответ про боль остаются на телефоне
//   command  нажатая кнопка: [id, "pause"]. id нужен, чтобы повторное сообщение не нажало кнопку второй раз
// Телефон -> экран, раз в секунду, пока на телефоне открыто меню:
//   hi       { lang, ask, leave }. ask: телефон ещё не знает тайну экрана и просит её (link.js). leave: телефон отключается
// Экран -> телефон, несколько раз в секунду:
//   news     что сейчас на экране: { at, job, command, stage, exercise, leg, reps, target, title, note, tone, checks, left, result }
import { EXERCISES, ORDER } from "./exercises.js";
import { LANG } from "./i18n.js";
import { isItem } from "./storage.js";

export const COMMANDS = ["pause", "resume", "skip", "finish", "pain", "go"];
export const STAGES = ["idle", "wait", "prep", "work", "pause", "rest", "done"];

const LANGS = ["ru", "en"];
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");
const isId = (v) => typeof v === "string" && /^[0-9a-f]{16}$/.test(v), between = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;
const text = (v) => (typeof v === "string" ? v.slice(0, 200) : "");

export const packJob = ({ view, level, look, items }) => ({ id: newId(), lang: LANG, view, level, look, items: items.map((i) => [i.exercise, i.leg, i.reps, i.hold]) });
export const packCommand = (name) => [newId(), name];

// Проверенное занятие или null. Наряд проверяет сам гардероб (new/wear.js): наденет только то, что знает
export function readJob(raw) {
  if (!raw || !isId(raw.id) || !["game", "show"].includes(raw.view) || !between(raw.level, 1, 99) || !Array.isArray(raw.items) || !between(raw.items.length, 1, 2 * ORDER.length)) return null;
  const fits = (i) => Array.isArray(i) && ORDER.includes(i[0]) && ["left", "right"].includes(i[1]) && between(i[2], 1, 20) && between(i[3], 1, 10);
  return raw.items.every(fits) ? { id: raw.id, lang: LANGS.includes(raw.lang) ? raw.lang : undefined, view: raw.view, level: raw.level, look: raw.look && typeof raw.look === "object" ? raw.look : null, items: raw.items.map(([exercise, leg, reps, hold]) => ({ exercise, leg, reps, hold })) } : null;
}

export const readHi = (raw) => (raw && typeof raw === "object" ? { lang: LANGS.includes(raw.lang) ? raw.lang : undefined, ask: raw.ask === true, leave: raw.leave === true } : null);
export const readCommand = (raw) => (Array.isArray(raw) && isId(raw[0]) && COMMANDS.includes(raw[1]) ? { id: raw[0], name: raw[1] } : null);

// Из ошибок оставляем только те, что есть у этого упражнения
const cleanItem = (i) => ({ exercise: i.exercise, leg: i.leg, target: i.target, reps: i.reps, misses: i.misses, best: i.best, skipped: i.skipped === true, errors: Object.fromEntries(Object.entries(i.errors).filter(([key]) => key === "fast" || key === "drop" || Object.hasOwn(EXERCISES[i.exercise].errors, key))) });

// Проверенные новости или null
export function readNews(raw) {
  if (!raw || !Number.isFinite(raw.at) || !STAGES.includes(raw.stage)) return null;
  const done = raw.result, result = done && Array.isArray(done.items) && done.items.length <= 2 * ORDER.length && done.items.every(isItem) ? { items: done.items.map(cleanItem), stopped: done.stopped === true, finished: done.finished === true } : null;
  return {
    at: raw.at, stage: raw.stage, job: isId(raw.job) ? raw.job : null, command: isId(raw.command) ? raw.command : null,
    exercise: ORDER.includes(raw.exercise) ? raw.exercise : null, leg: raw.leg === "left" ? "left" : "right", reps: between(raw.reps, 0, 99) ? raw.reps : 0, target: between(raw.target, 1, 99) ? raw.target : 1,
    title: text(raw.title), note: text(raw.note), tone: ["good", "warn", "bad"].includes(raw.tone) ? raw.tone : "", left: between(raw.left, 0, 999) ? raw.left : 0,
    checks: Array.isArray(raw.checks) ? raw.checks.slice(0, 5).map((c) => ({ ok: c?.ok === true, text: text(c?.text) })) : [], result,
  };
}
