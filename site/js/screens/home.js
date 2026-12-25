// Главный экран: слева одно действие на сегодня, справа живая игра выбранного упражнения и все упражнения раздела
import { t } from "../i18n.js";
import { AREAS, EXERCISES } from "../exercises.js";
import { PLACES } from "../games/index.js";
import { Dates, Store, levelOf, planMinutes, streak, todayPlan, totalPoints, trainedArea, trainedDays } from "../storage.js";
import { button, choice, el, go, heading, icon, panel, plural, show, storageNotice } from "../dom.js";
import { miniGame } from "../live.js";

const mode = { view: "game" };

export function openHome() {
  const player = Store.player;
  if (!player) return go.welcome();
  const today = Dates.key(), area = AREAS[player.area], items = todayPlan(player, null), done = trainedArea(player, today, player.area), resting = player.restDays.includes(today);
  const title = done ? t`На сегодня всё` : resting ? t`Сегодня отдых` : !items.length ? t`Программа пустая` : t`Сегодня ${plural(planMinutes(items), t`минута`, t`минуты`, t`минут`)}`;
  const lead = done ? area.later : resting ? t`Вчера было больно. Серия от отдыха не сгорит.` : !items.length ? t`Включи хотя бы одно упражнение.` : area.isNew ? t`Новый раздел, пробная версия: проверен меньше, чем колено.` : null;
  const openArea = (key) => { player.area = key; Store.save(); openHome(); document.querySelector('.today [aria-pressed="true"]').focus(); };

  const left = panel(choice(t`Что тренируем`, Object.entries(AREAS).map(([key, { name }]) => [key, name]), player.area, openArea),
    heading(title), lead && el("p", { class: "lead" }, lead), storageNotice(),
    items.length ? button(done || resting ? t`Ещё раз` : t`Начать`, () => go.pain({ view: mode.view }), "primary") : button(t`Открыть программу`, go.program, "primary"),
    items.length ? setup() : null, week(player, today));
  left.classList.add("today");
  show("home", "home", el("div", { class: "hub" }, left, world(player, area, today)));
}

// Чем снимать и как заниматься. Это выбирают редко, поэтому выбор свёрнут в одну строку
function setup() {
  const now = el("span"), write = () => { now.textContent = `${Store.data.phone ? t`Телефон` : t`Камера ноутбука`}, ${(mode.view === "game" ? t`С игрой` : t`Просто показ`).toLowerCase()}`; };
  write();
  return el("details", { class: "setup" }, el("summary", {}, now, icon("more")),
    choice(t`Чем снимать`, [["laptop", t`Камера ноутбука`], ["phone", t`Телефон`]], Store.data.phone ? "phone" : "laptop", (key) => { Store.data.phone = key === "phone"; Store.save(); write(); }),
    choice(t`Как заниматься`, [["game", t`С игрой`], ["show", t`Просто показ`]], mode.view, (view) => { mode.view = view; write(); }),
    button(t`Попробовать без камеры`, () => go.workout({ practice: true, view: mode.view, pain: null }), "link"));
}

// Живая игра. Щелчок по карточке показывает игру упражнения, а кнопка рядом с описанием запускает только его
function world(player, area, today) {
  const { level } = levelOf(totalPoints(player)), doneToday = new Set(player.sessions.filter((s) => s.day === today).flatMap((s) => s.items.filter((i) => i.reps >= i.target).map((i) => i.exercise)));
  const about = el("div", { class: "about", role: "status" }), box = el("section", {});
  const pick = (id) => {
    box.className = `world ${id}`; box.querySelector("canvas")?.remove(); box.prepend(miniGame(id, level));
    about.replaceChildren(el("h2", {}, EXERCISES[id].name), el("p", {}, `${EXERCISES[id].story}.`), player.plan[id].on ? button(t`Только это`, () => go.pain({ view: mode.view, only: id })) : button(t`Включить`, go.program));
    for (const card of cards) card.setAttribute("aria-pressed", String(card.dataset.id === id));
  };
  const cards = area.order.map((id) => {
    const { on, reps, hold } = player.plan[id];
    return el("button", { type: "button", class: `card${on ? "" : " off"}`, "data-id": id, onclick: (e) => { pick(id); e.currentTarget.scrollIntoView({ inline: "center", block: "nearest" }); } }, el("b", {}, EXERCISES[id].name), el("span", {}, t`${plural(reps, t`раз`, t`раза`, t`раз`)}, держать ${hold} с`), doneToday.has(id) ? icon("done", t`Сделано`) : null);
  });
  box.append(about, el("div", { class: "cards" }, cards));
  pick(area.order.find((id) => player.plan[id].on && !doneToday.has(id)) || area.order[0]);
  return box;
}

function week(player, today) {
  const points = totalPoints(player), level = levelOf(points), days = streak(player, today), place = PLACES[(level.level - 1) % PLACES.length].name;
  return el("div", { class: "week" }, weekStrip(player, today),
    el("p", {}, el("b", {}, days ? t`${plural(days, t`день`, t`дня`, t`дней`)} подряд` : t`Серия начнётся сегодня`), el("br"), t`Уровень ${level.level}: ${place.toLowerCase()}${level.to === null ? "" : t`, ещё ${level.to - points} до ${level.level + 1}`}`),
    el("div", { class: "level", "aria-hidden": "true" }, el("i", { style: `width: ${level.share * 100}%` })));
}
export function weekStrip(player, today) {
  const trained = new Set(trainedDays(player));
  return el("ul", { class: "days" }, Array.from({ length: 7 }, (_, i) => {
    const day = Dates.shift(today, i - 6), state = trained.has(day) ? "on" : player.restDays.includes(day) ? "rest" : "", what = { on: t`занятие`, rest: t`отдых`, "": t`пусто` }[state];
    return el("li", { class: `${state}${day === today ? " now" : ""}`, title: Dates.text(day), "aria-label": `${Dates.text(day)}: ${what}` }, Dates.text(day, { weekday: "short" }));
  }));
}
