// Прогресс: неделя, боль и доля попыток без ошибки. Градусы не показываем: обычная камера меряет их неточно, а дни, счёт и ответы про боль понятны и врачу. За кнопкой «Все занятия» графики, календарь, печать для врача и копия дневника
import { t } from "../i18n.js";
import { AREAS, EXERCISES, areaOf, errorName, sideName } from "../exercises.js";
import { Dates, Store, daysThisWeek, diaryCsv, examplePlayer, failsIn, isBackup, repsIn, streak, trainedDays, upgrade, weekOf } from "../storage.js";
import { button, choice, el, go, heading, icon, page, panel, plural, saveFile, show } from "../dom.js";
import { legend, lineChart, svg } from "../charts.js";
import { nextCard } from "./wardrobe.js";
import { weekStrip } from "./home.js";
import { areaTabs } from "./program.js";

const COLORS = { right: "#2f6bff", left: "#ec2f2f" };
export function openProgress() { overview(AREAS[Store.player.area].order[0]); }

function overview(exercise) {
  const player = Store.player, sessions = player.sessions.filter((s) => repsIn(s) > 0), area = areaOf(exercise), days = daysThisWeek(player), row = streak(player);
  const top = el("div", { class: "title" }, heading(t`Прогресс`), areaTabs(EXERCISES[exercise].area, (key) => overview(AREAS[key].order[0])));
  if (!sessions.length) return show("progress", "progress", top, el("div", { class: "empty" }, el("div", { class: "pic win", "aria-hidden": "true" }), el("div", {}, el("p", { class: "lead" }, t`После первого занятия здесь появятся дни, повторы и боль.`),
    player === Store.guest ? null : [button(t`Посмотреть пример за месяц`, () => render(examplePlayer(), exercise), "primary"), button(t`Загрузить копию дневника`, importBackup, "line")])));

  show("progress", "progress", top, el("div", { class: "columns" },
    el("section", {}, el("p", { class: "thisWeek" }, el("b", {}, String(days)), plural(days, t`день с занятиями на этой неделе`, t`дня с занятиями на этой неделе`, t`дней с занятиями на этой неделе`).replace(/^\d+ /, "")), weekStrip(player, Dates.key()),
      el("p", { class: "streak" }, row ? t`${plural(row, t`день`, t`дня`, t`дней`)} подряд. Один пропуск серию не сбивает.` : t`Серия начнётся с первого занятия.`), painNow(inArea(sessions, area)), nextCard(player)),
    el("section", {}, el("h2", {}, t`Попытки без ошибки`), bars(clean(sessions, exercise)[0]),
      choice(t`Упражнение`, area.order.map((id) => [id, EXERCISES[id].name]), exercise, overview))),
  player === Store.guest ? el("p", { class: "small all" }, t`Все занятия и ответы про боль есть только на телефоне.`) : button([t`Все занятия`, icon("right")], () => render(player, exercise), "all"));
}

const inArea = (sessions, area) => sessions.filter((s) => s.items.some((i) => areaOf(i.exercise) === area));   // колено и плечо болят по-разному
const upper = (text) => text[0].toUpperCase() + text.slice(1);

// Собирает занятия по неделям, а пока недель мало, по дням. pick достаёт из занятия то, что считаем. Дата у недели это последнее занятие
function periods(sessions, pick) {
  const group = (keyOf) => { const all = new Map(); for (const s of sessions) { const found = pick(s); if (found === null) continue; const key = keyOf(s.day), now = all.get(key); all.set(key, { day: now && now.day > s.day ? now.day : s.day, found: [...(now?.found ?? []), found] }); } return [...all.values()].sort((a, b) => a.day.localeCompare(b.day)); };
  const weeks = group((day) => weekOf(day)[0]);
  return { weekly: weeks.length > 2, points: weeks.length > 2 ? weeks : group((day) => day) };
}

// Сколько процентов попыток засчитано без ошибки, отдельно для каждой стороны
function clean(sessions, exercise) {
  return ["right", "left"].map((leg) => {
    const { weekly, points } = periods(sessions, (s) => { const items = s.items.filter((i) => i.exercise === exercise && i.leg === leg), reps = repsIn({ items }), tries = reps + failsIn({ items }); return tries ? { reps, tries } : null; });
    const sum = (found, key) => found.reduce((n, one) => n + one[key], 0);
    return { leg, weekly, name: sideName(exercise, leg), color: COLORS[leg], points: points.map(({ day, found }) => ({ day, value: Math.round((sum(found, "reps") / sum(found, "tries")) * 100) })) };
  }).filter((s) => s.points.length);
}

// До пяти столбиков, последний это сейчас
function bars(series) {
  if (!series) return el("p", { class: "lead" }, t`Этого упражнения в дневнике ещё нет.`);
  const points = series.points.slice(-5);
  return el("div", { class: "bars" }, el("ol", {}, points.map(({ day, value }, i) => el("li", { class: i === points.length - 1 ? "on" : "" }, el("b", {}, `${value}%`), el("i", { style: `--h:${value / 100}` }), Dates.text(day, { day: "numeric", month: "short" })))),
    el("p", { class: "small" }, `${upper(series.name)}. ${series.weekly ? t`Один столбик это одна неделя` : t`Один столбик это один день`}`));
}

// Боль до занятия: сначала и сейчас. Это ответы самого человека, камера тут ни при чём
function painNow(sessions) {
  const { weekly, points } = periods(sessions, (s) => s.painBefore), mean = ({ found }) => Math.round(found.reduce((a, b) => a + b, 0) / found.length);
  if (!points.length) return null;
  const number = (value, label) => el("span", {}, el("b", {}, String(value)), label);
  return el("div", { class: "hurt" }, el("p", {}, el("strong", {}, t`Боль до занятия`), el("span", { class: "small" }, weekly ? t`от 0 до 10, в среднем за неделю` : t`от 0 до 10`)), points.length > 1 ? number(mean(points[0]), t`сначала`) : null, number(mean(points.at(-1)), t`сейчас`));
}

function render(player, exercise) {
  const sessions = player.sessions.filter((s) => repsIn(s) > 0), example = player.example;
  const area = areaOf(exercise), reps = sessions.reduce((n, s) => n + repsIn(s), 0), fails = sessions.reduce((n, s) => n + failsIn(s), 0), series = clean(sessions, exercise);
  const number = (value, label) => el("div", {}, el("b", {}, value), el("span", {}, label));
  show("page", "progress", el("div", { class: "sheet" }, el("header", { class: "noPrint" }, button([icon("left"), t`Назад`], openProgress, "back"), el("p", { class: "d" }, t`Все занятия`)),
      example ? el("p", { class: "notice" }, t`Это придуманные данные. Они показывают, как будет выглядеть твой месяц. `, button(t`Вернуться к своим`, openProgress, "link")) : null,
      el("p", { class: "printOnly" }, t`${player.name}, ${player[area.side] === "both" ? area.sides.both : sideName(exercise, player[area.side])}. Напечатано ${Dates.text(Dates.key(), { day: "numeric", month: "long", year: "numeric" })}`),
      el("div", { class: "noPrint row" }, choice(t`Раздел`, Object.entries(AREAS).map(([key, { name }]) => [key, name]), EXERCISES[exercise].area, (key) => render(player, AREAS[key].order[0])), choice(t`Упражнение`, area.order.map((id) => [id, EXERCISES[id].name]), exercise, (id) => render(player, id))),
      finding(series, exercise, example),
      el("div", { class: "numbers" }, number(String(trainedDays(player).length), t`дней с занятиями`), number(String(streak(player)), t`дней подряд сейчас`), number(String(reps), t`засчитано повторов`), number(`${Math.round((reps / (reps + fails)) * 100)}%`, t`без ошибки за всё время`)),
      el("div", { class: "charts" }, panel(cleanChart(series)), panel(painChart(inArea(sessions, area)))),
      el("p", { class: "small" }, t`Повторы и ошибки считает обычная камера, она может ошибаться. Смотри на общее направление, а не на разницу между двумя днями. Боль отмечаешь ты.`),
      panel(el("h2", {}, t`Дни за пять недель`), calendar(player)),
      panel(el("details", {}, el("summary", {}, t`Все занятия таблицей`), sessionTable(sessions))),
      example ? null : el("div", { class: "row noPrint" }, button(t`Напечатать для врача`, () => { document.querySelector("details").open = true; print(); }), button(t`Скачать таблицу`, () => saveFile("movemo-dnevnik.csv", `\ufeff${diaryCsv(player)}`, "text/csv")),
        button(t`Сохранить копию дневника`, () => saveFile("movemo-kopiya.json", JSON.stringify(Store.data), "application/json")), button(t`Загрузить копию`, importBackup))));
}

function finding(series, exercise, example) {
  const { name } = EXERCISES[exercise];
  if (!series.length) return el("section", { class: "finding" }, el("div", {}, heading(name), el("p", { class: "lead" }, t`Этого упражнения в дневнике ещё нет.`)));
  const { points, name: side } = series[0], first = points[0].value, last = points.at(-1).value;
  return el("section", { class: "finding" }, el("div", {}, heading(t`${last}% попыток без ошибки`),
    el("p", { class: "lead" }, `${name}, ${side}${example ? t` в примере` : ""}. ${points.length > 1 ? t`Сначала было ${first}%.` : t`Это первое занятие, дальше будет видно, что меняется.`}`)), dial(first, last));
}

// Шкала полукругом: сколько попыток из ста засчитано. Чёрточка показывает, сколько было сначала
function dial(first, last) {
  const at = (value, r) => { const a = Math.PI * (1 + value / 100); return [240 + Math.cos(a) * r, 230 + Math.sin(a) * r]; }, [x1, y1] = at(first, 132), [x2, y2] = at(first, 208);
  const arc = (to, opacity) => svg("path", { d: `M${at(0, 170)} A170,170 0 0 1 ${at(to, 170)}`, fill: "none", stroke: "currentColor", "stroke-width": 44, opacity });
  return svg("svg", { viewBox: "0 20 480 250", role: "img", "aria-label": t`Было ${first}%, сейчас ${last}%` }, arc(100, 0.18), last ? arc(last, 1) : "", first === last ? "" : svg("line", { x1, y1, x2, y2, stroke: "var(--field)", "stroke-width": 6 }),
    svg("text", { x: 240, y: 226, "text-anchor": "middle", fill: "currentColor", "font-size": 96, "font-weight": 900, "font-family": "Golos Text, sans-serif" }, `${last}%`));
}

function cleanChart(series) {
  const title = el("h2", {}, t`Попытки без ошибки`);
  if (!series.length) return el("figure", {}, title, el("p", {}, t`Пока пусто.`));
  return el("figure", {}, title, el("p", { class: "small" }, t`Чем выше, тем лучше`), lineChart({ series, unit: "%", min: 0, max: 100, steps: 4, label: t`Попытки без ошибки` }), series.length > 1 ? legend(series) : null);
}

function painChart(sessions) {
  const collect = (key) => { const byDay = new Map(); for (const s of sessions) if (s[key] !== null) byDay.set(s.day, s[key]); return [...byDay].map(([day, value]) => ({ day, value })); };
  const series = [{ name: t`до занятия`, color: COLORS.right, points: collect("painBefore") }, { name: t`после занятия`, color: COLORS.left, dash: true, points: collect("painAfter") }].filter((s) => s.points.length);
  if (!series.length) return el("figure", {}, el("h2", {}, t`Боль`), el("p", {}, t`Ответов про боль ещё нет.`));
  return el("figure", {}, el("h2", {}, t`Боль от 0 до 10`), el("p", { class: "small" }, t`Чем ниже, тем лучше`), lineChart({ series, min: 0, max: 10, steps: 5, label: t`Боль до и после занятия по дням` }), legend(series));
}

function calendar(player) {
  const trained = new Set(trainedDays(player)), today = Dates.key(), weekday = (new Date().getDay() + 6) % 7, cells = [t`пн`, t`вт`, t`ср`, t`чт`, t`пт`, t`сб`, t`вс`].map((name) => el("b", {}, name));
  for (let ago = 28 + weekday; ago >= weekday - 6; ago -= 1) {
    const day = Dates.shift(today, -ago), state = trained.has(day) ? "on" : player.restDays.includes(day) ? "rested" : "";
    cells.push(el("span", { class: `${state}${ago === 0 ? " now" : ""}${ago < 0 ? " later" : ""}`, title: `${Dates.text(day)}${state === "on" ? t`: занятие` : state ? t`: отдых` : ""}` }, String(Number(day.slice(8)))));
  }
  return el("div", {}, el("div", { class: "calendar" }, cells), el("p", { class: "legend" }, el("span", {}, el("i", { class: "box on" }), t`занятие`), el("span", {}, el("i", { class: "box rested" }), t`отдых из-за боли`)));
}

function sessionTable(sessions) {
  const rows = [...sessions].reverse().flatMap((s) => s.items.filter((i) => i.reps || i.misses).map((i) => el("tr", {}, el("th", { scope: "row" }, Dates.text(s.day)), [EXERCISES[i.exercise].name, sideName(i.exercise, i.leg), String(i.reps),
    `${s.painBefore ?? "?"} → ${s.painAfter ?? "?"}`, Object.entries(i.errors).map(([key, n]) => `${errorName(i.exercise, key)} (${n})`).join(", ")].map((text) => el("td", {}, text)))));
  return el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, [t`День`, t`Упражнение`, t`Сторона`, t`Засчитано`, t`Боль`, t`Не засчитано из-за ошибки`].map((t) => el("th", { scope: "col" }, t)))), el("tbody", {}, rows)));
}

function importBackup() {
  const input = el("input", { type: "file", accept: ".json,application/json" });
  input.addEventListener("change", async () => {
    let data = null;
    try { data = JSON.parse(await input.files[0].text()); } catch { data = null; }
    if (!isBackup(data) || !data.players.length) return page(t`Файл не подошёл`, { back: openProgress }, el("p", { class: "lead" }, t`Это не копия дневника Movemo. Дневник на этом компьютере не изменился.`));
    page(t`Заменить дневник?`, { back: openProgress }, el("p", { class: "lead" }, t`В копии: ${data.players.map((p) => `${p.name} (${plural(p.sessions.length, t`занятие`, t`занятия`, t`занятий`)})`).join(", ")}. Дневник на этом компьютере будет заменён.`),
      button(t`Заменить`, () => { Store.replace(upgrade(data)); go.home(); }, "primary"));
  });
  input.click();
}
