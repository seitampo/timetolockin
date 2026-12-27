// Главный экран: выбрать раздел и режим, начать, подключить телефон к большому экрану
import { t } from "../i18n.js";
import { AREAS } from "../exercises.js";
import { Dates, Store, planMinutes, todayPlan, trainedArea, trainedDays, weekOf } from "../storage.js";
import { HANDHELD, button, choice, el, go, heading, icon, plural, show, storageNotice } from "../dom.js";

export const mode = { view: "game" };

export function openHome() {
  const player = Store.player;
  if (!player) return go.welcome();
  const today = Dates.key(), area = AREAS[player.area], items = todayPlan(player, null), count = new Set(items.map((i) => i.exercise)).size;
  const done = trainedArea(player, today, player.area), resting = player.restDays.includes(today);
  const lead = !items.length ? t`Программа пустая. Включи хотя бы одно упражнение.` : `${plural(count, t`упражнение`, t`упражнения`, t`упражнений`)}, ${plural(planMinutes(items), t`минута`, t`минуты`, t`минут`)}`;
  const note = done ? t`На сегодня всё. ${area.later}` : resting ? t`Сегодня отдых: вчера было больно. Серия не сгорит.` : area.isNew ? t`Новый раздел, проверен меньше, чем колено.` : null;
  const keys = Object.keys(AREAS), turn = (by) => { player.area = keys[(keys.indexOf(player.area) + by + keys.length) % keys.length]; Store.save(); openHome(); document.querySelectorAll(".area button")[by < 0 ? 0 : 1].focus(); };

  show("home", "home", el("div", { class: "scene" }), el("div", { class: "side" },
    el("div", { class: "area" }, button(icon("left"), () => turn(-1), "", { "aria-label": t`Предыдущий раздел` }), el("div", {}, heading(area.name), el("p", {}, lead)), button(icon("right"), () => turn(1), "", { "aria-label": t`Следующий раздел` })),
    note && el("p", { class: "note" }, note), storageNotice(),
    items.length ? [
      el("p", { class: "label" }, t`Как заниматься`), choice(t`Как заниматься`, [["game", t`С игрой`], ["show", t`Без игры`]], mode.view, (view) => { mode.view = view; }),
      HANDHELD ? null : [el("p", { class: "label" }, t`Чем снимать`), choice(t`Чем снимать`, [["phone", t`Телефон`], ["laptop", t`Камера ноутбука`]], Store.data.phone ? "phone" : "laptop", (key) => { Store.data.phone = key === "phone"; Store.save(); })],
      button([icon("play"), done || resting ? t`Ещё раз` : t`Начать`], () => go.pain({ view: mode.view }), "primary"),
    ] : button(t`Открыть программу`, go.program, "primary"),
    HANDHELD ? button([icon("qr"), t`Сканировать QR с экрана`], () => go.scan(), "line") : button([icon("qr"), t`Показать QR для телефона`], go.screen, "line")));
}

// Дни этой недели с понедельника: занятие, отдых из-за боли или пусто
export function weekStrip(player, today) {
  const trained = new Set(trainedDays(player));
  return el("ul", { class: "days" }, weekOf(today).map((day) => {
    const state = trained.has(day) ? "on" : player.restDays.includes(day) ? "rest" : "", what = { on: t`занятие`, rest: t`отдых`, "": t`пусто` }[state];
    return el("li", { class: `${state}${day === today ? " now" : ""}`, title: Dates.text(day), "aria-label": `${Dates.text(day)}: ${what}` }, Dates.text(day, { weekday: "short" }), el("i", {}, state === "on" ? icon("done") : null));
  }));
}
