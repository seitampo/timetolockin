// Главный экран: раздел (колено, плечо, пальцы), его живые игры и полоса «Начать». Щелчок по игре запускает одно упражнение.
import { t } from "../i18n.js";
import { AREAS, EXERCISES } from "../exercises.js";
import { PLACES } from "../games/index.js";
import { Dates, Store, levelOf, planMinutes, streak, todayPlan, totalPoints, trainedArea, trainedDays } from "../storage.js";
import { button, choice, el, go, heading, plural, show, storageNotice } from "../dom.js";
import { miniGame } from "../live.js";

const mode = { view: "game" };

export function openHome() {
  const player = Store.player;
  if (!player) return go.welcome();
  const today = Dates.key(), area = AREAS[player.area], items = todayPlan(player, null), done = trainedArea(player, today, player.area), resting = player.restDays.includes(today);
  const points = totalPoints(player), level = levelOf(points), days = streak(player, today), place = PLACES[(level.level - 1) % PLACES.length].name;
  const title = done ? t`На сегодня всё` : resting ? t`Сегодня отдых` : !items.length ? t`Программа пустая` : t`Сегодня ${plural(planMinutes(items), t`минута`, t`минуты`, t`минут`)}`;
  const lead = done ? area.later : resting ? t`Вчера было больно. Серия от отдыха не сгорит.` : !items.length ? t`Включи хотя бы одно упражнение.` : area.isNew ? t`Новый раздел, пробная версия: проверен меньше, чем колено.` : items.length > 1 ? t`Всё подряд, или выбери одно сверху.` : t`Одно упражнение.`;

  const doneToday = new Set(player.sessions.filter((s) => s.day === today).flatMap((s) => s.items.filter((i) => i.reps >= i.target).map((i) => i.exercise)));
  const lanes = area.order.map((id) => {
    const { on, reps, hold } = player.plan[id], ready = doneToday.has(id);
    return el("button", { type: "button", class: `lane ${id}${ready ? " done" : ""}${on ? "" : " off"}`, onclick: () => (on ? go.pain({ view: mode.view, only: id }) : go.program()) }, miniGame(id, level.level),
      el("span", { class: "label" }, el("b", {}, EXERCISES[id].name), el("span", {}, t`${plural(reps, t`раз`, t`раза`, t`раз`)}, держать ${hold} с`), el("span", { class: "state" }, !on ? t`Включить` : ready ? t`Сделано` : t`Только это`)));
  });

  const tabs = el("nav", { class: "areas", "aria-label": t`Что тренируем` }, Object.entries(AREAS).map(([key, { name }]) =>
    button(name, () => { player.area = key; Store.save(); openHome(); document.querySelector(".areas [aria-current]").focus(); }, "", key === player.area ? { "aria-current": "true" } : {})));
  show("home", "home", tabs, el("div", { class: "lanes", style: `--count: ${lanes.length}` }, lanes),
    el("section", { id: "start" }, storageNotice(),
      el("div", {}, heading(title), el("p", {}, lead)),
      el("div", {}, weekStrip(player, today), el("p", {}, days ? t`${plural(days, t`день`, t`дня`, t`дней`)} подряд` : t`Серия начнётся сегодня`, el("br"), t`Уровень ${level.level}: ${place.toLowerCase()}${level.to === null ? "" : t`, ещё ${level.to - points} до ${level.level + 1}`}`)),
      items.length ? el("div", { class: "modes" }, choice(t`Как заниматься`, [["game", t`С игрой`], ["show", t`Просто показ`]], mode.view, (view) => { mode.view = view; }),
        choice(t`Чем снимать`, [["laptop", t`Камера ноутбука`], ["phone", t`Телефон`]], Store.data.phone ? "phone" : "laptop", (key) => { Store.data.phone = key === "phone"; Store.save(); }),
        button(t`Попробовать без камеры`, () => go.workout({ practice: true, view: mode.view, pain: null }), "link")) : null,
      items.length ? button(done || resting ? t`Ещё раз` : t`Начать`, () => go.pain({ view: mode.view }), "primary") : button(t`Открыть программу`, go.program, "primary")));
}

function weekStrip(player, today) {
  const trained = new Set(trainedDays(player));
  return el("ul", { class: "days" }, Array.from({ length: 7 }, (_, i) => {
    const day = Dates.shift(today, i - 6), state = trained.has(day) ? "on" : player.restDays.includes(day) ? "rest" : "", what = { on: t`занятие`, rest: t`отдых`, "": t`пусто` }[state];
    return el("li", { class: `${state}${day === today ? " now" : ""}`, title: Dates.text(day), "aria-label": `${Dates.text(day)}: ${what}` }, Dates.text(day, { weekday: "short" }));
  }));
}
