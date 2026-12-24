// Главный экран: раздел (колено, плечо, пальцы), его живые игры и полоса «Начать». Щелчок по игре запускает одно упражнение.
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
  const title = done ? "На сегодня всё" : resting ? "Сегодня отдых" : !items.length ? "Программа пустая" : `Сегодня ${plural(planMinutes(items), "минута", "минуты", "минут")}`;
  const lead = done ? area.later : resting ? "Вчера было больно. Серия от отдыха не сгорит." : !items.length ? "Включи хотя бы одно упражнение." : area.isNew ? "Новый раздел, пробная версия: проверен меньше, чем колено." : items.length > 1 ? "Всё подряд, или выбери одно сверху." : "Одно упражнение.";

  const doneToday = new Set(player.sessions.filter((s) => s.day === today).flatMap((s) => s.items.filter((i) => i.reps >= i.target).map((i) => i.exercise)));
  const lanes = area.order.map((id) => {
    const { on, reps, hold } = player.plan[id], ready = doneToday.has(id);
    return el("button", { type: "button", class: `lane ${id}${ready ? " done" : ""}${on ? "" : " off"}`, onclick: () => (on ? go.pain({ view: mode.view, only: id }) : go.program()) }, miniGame(id, level.level),
      el("span", { class: "label" }, el("b", {}, EXERCISES[id].name), el("span", {}, `${plural(reps, "раз", "раза", "раз")}, держать ${hold} с`), el("span", { class: "state" }, !on ? "Включить" : ready ? "Сделано" : "Только это")));
  });

  const tabs = el("nav", { class: "areas", "aria-label": "Что тренируем" }, Object.entries(AREAS).map(([key, { name }]) =>
    button(name, () => { player.area = key; Store.save(); openHome(); document.querySelector(".areas [aria-current]").focus(); }, "", key === player.area ? { "aria-current": "true" } : {})));
  show("home", "home", tabs, el("div", { class: "lanes", style: `--count: ${lanes.length}` }, lanes),
    el("section", { id: "start" }, storageNotice(),
      el("div", {}, heading(title), el("p", {}, lead)),
      el("div", {}, weekStrip(player, today), el("p", {}, days ? `${plural(days, "день", "дня", "дней")} подряд` : "Серия начнётся сегодня", el("br"), `Уровень ${level.level}: ${place.toLowerCase()}${level.to === null ? "" : `, ещё ${level.to - points} до ${level.level + 1}`}`)),
      items.length ? el("div", { class: "modes" }, choice("Как заниматься", [["game", "С игрой"], ["show", "Просто показ"]], mode.view, (view) => { mode.view = view; }),
        choice("Чем снимать", [["laptop", "Камера ноутбука"], ["phone", "Телефон"]], Store.data.phone ? "phone" : "laptop", (key) => { Store.data.phone = key === "phone"; Store.save(); }),
        button("Попробовать без камеры", () => go.workout({ practice: true, view: mode.view, pain: null }), "link")) : null,
      items.length ? button(done || resting ? "Ещё раз" : "Начать", () => go.pain({ view: mode.view }), "primary") : button("Открыть программу", go.program, "primary")));
}

function weekStrip(player, today) {
  const trained = new Set(trainedDays(player));
  return el("ul", { class: "days" }, Array.from({ length: 7 }, (_, i) => {
    const day = Dates.shift(today, i - 6), state = trained.has(day) ? "on" : player.restDays.includes(day) ? "rest" : "", what = { on: "занятие", rest: "отдых", "": "пусто" }[state];
    return el("li", { class: `${state}${day === today ? " now" : ""}`, title: Dates.text(day), "aria-label": `${Dates.text(day)}: ${what}` }, Dates.text(day, { weekday: "short" }));
  }));
}
