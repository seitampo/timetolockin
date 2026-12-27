// Вещи героя открываются за дни с занятиями, по одной за день. Второе занятие в тот же день ничего не даёт: торопиться не нужно.
// Сами вещи, картинки и нынешний наряд лежат в new/wear.js
import { repsIn, trainedDays } from "./storage.js";

// В каком порядке открываются. Вещи, которых здесь нет, открыты сразу
export const PRIZES = ["keds", "round", "blue", "star", "m23", "green", "bomber", "vans", "black", "coral", "bolt", "vest", "pigeon", "ski", "night", "purple"];

// Просмотр для автора: ссылка с ?closet=all открывает все вещи в этом браузере, ?closet=days возвращает как у всех. Дневник не меняется
const KEY = "movemo-closet";
function preview() {
  if (typeof document === "undefined") return false;                     // тесты идут без браузера
  const asked = new URLSearchParams(location.search).get("closet");
  try { if (asked === "all") localStorage.setItem(KEY, asked); else if (asked) localStorage.removeItem(KEY); return localStorage.getItem(KEY) === "all"; } catch { return asked === "all"; }
}
const ALL = preview();

// Через сколько дней с занятиями откроется вещь, 0 если уже открыта
export const daysUntil = (player, item) => ALL ? 0 : Math.max(0, PRIZES.indexOf(item) + 1 - trainedDays(player).length);
export const nextPrize = (player) => PRIZES[trainedDays(player).length] ?? null;
// Вещь, которую принесло это занятие, если оно первое за день
export const prizeFor = (player, session) => (player.sessions.filter((s) => s.day === session.day && repsIn(s) > 0).length === 1 && player.sessions.includes(session) && repsIn(session) > 0 ? PRIZES[trainedDays(player).length - 1] ?? null : null);
