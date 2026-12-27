// Прогресс: неделя и столбики по одному упражнению. За кнопкой «Все занятия» графики, календарь, печать для врача и копия дневника
import { t } from "../i18n.js";
import { AREAS, EXERCISES, areaOf, errorName, sideName } from "../exercises.js";
import { Dates, Store, daysThisWeek, diaryCsv, examplePlayer, failsIn, isBackup, repsIn, streak, trainedDays, upgrade, weekOf } from "../storage.js";
import { button, choice, el, go, heading, icon, page, panel, plural, saveFile, show } from "../dom.js";
import { legend, lineChart, svg } from "../charts.js";
import { nextCard } from "./hero.js";
import { weekStrip } from "./home.js";
import { areaTabs } from "./program.js";

const COLORS = { right: "#2f6bff", left: "#ec2f2f" };
// bars: заголовок столбиков, now: главный вывод, top: верх графика, turn: как нарисовать угол (где сустав, неподвижная часть, направление нуля и поле рисунка)
const GOAL = {
  seated: { bars: t`Насколько выпрямляешь колено`, now: t`Колено выпрямляется до`, hint: t`180° значит совсем прямая нога`, top: 180, turn: [[250, 90], [70, 90], 180, "20 20 480 300"] },
  raise: { bars: t`Насколько поднимаешь ногу`, now: t`Прямая нога поднимается на`, hint: t`0° значит нога лежит`, turn: [[190, 210], [30, 210], 0, "0 20 480 260"] },
  squat: { bars: t`Насколько сгибаешь колено в приседе`, now: t`Колено в приседе сгибается на`, hint: t`0° значит ноги прямые`, turn: [[230, 170], [230, 300], -90, "0 -10 440 350"] },
  arm_side: { bars: t`Насколько поднимаешь руку в сторону`, now: t`Рука поднимается в сторону на`, hint: t`0° рука висит, 90° рука на уровне плеча`, turn: [[150, 110], [150, 300], 90, "0 0 440 330"] },
  arm_back: { bars: t`Насколько отводишь руку назад`, now: t`Рука отводится назад на`, hint: t`0° рука висит`, turn: [[150, 60], [150, 250], 90, "0 0 440 310"] },
  fist: { bars: t`Насколько сгибаешь пальцы`, now: t`Палец сгибается в сумме на`, hint: t`Сумма по трём суставам, среднее четырёх пальцев. 0° ладонь раскрыта, у полного кулака больше 200°`, dial: 270 },
  pinch: { bars: t`Насколько сводишь пальцы`, now: t`Пальцы сходятся на`, hint: t`100% значит, что кончики пальцев сошлись`, top: 100, dial: 100 },
};

export function openProgress() { overview(AREAS[Store.player.area].order[0]); }

function overview(exercise) {
  const player = Store.player, sessions = player.sessions.filter((s) => repsIn(s) > 0), area = areaOf(exercise), days = daysThisWeek(player), row = streak(player);
  const top = el("div", { class: "title" }, heading(t`Прогресс`), areaTabs(EXERCISES[exercise].area, (key) => overview(AREAS[key].order[0])));
  if (!sessions.length) return show("progress", "progress", top, el("div", { class: "empty" }, el("div", { class: "pic win", "aria-hidden": "true" }), el("div", {}, el("p", { class: "lead" }, t`После первого занятия здесь появятся углы, боль и дни.`),
    button(t`Посмотреть пример за месяц`, () => render(examplePlayer(), exercise), "primary"), button(t`Загрузить копию дневника`, importBackup, "line"))));

  show("progress", "progress", top, el("div", { class: "columns" },
    el("section", {}, el("p", { class: "thisWeek" }, el("b", {}, String(days)), plural(days, t`день с занятиями на этой неделе`, t`дня с занятиями на этой неделе`, t`дней с занятиями на этой неделе`).replace(/^\d+ /, "")), weekStrip(player, Dates.key()),
      el("p", { class: "streak" }, row ? t`${plural(row, t`день`, t`дня`, t`дней`)} подряд. Один пропуск серию не сбивает.` : t`Серия начнётся с первого занятия.`), nextCard(player)),
    el("section", {}, el("h2", {}, GOAL[exercise].bars), bars(angles(sessions, exercise)[0], exercise),
      choice(t`Упражнение`, area.order.map((id) => [id, EXERCISES[id].name]), exercise, overview))),
  button([t`Все занятия`, icon("right")], () => render(player, exercise), "all"));
}

// До пяти столбиков: лучший результат каждой недели, а пока недель мало, последние дни
function bars(series, exercise) {
  if (!series) return el("p", { class: "lead" }, t`Этого упражнения в дневнике ещё нет.`);
  const weeks = new Map(), { unit } = EXERCISES[exercise];
  for (const { day, value } of series.points) { const monday = weekOf(day)[0]; if (value >= (weeks.get(monday)?.value ?? -Infinity)) weeks.set(monday, { day, value }); }
  const points = (weeks.size > 2 ? [...weeks.values()] : series.points).slice(-5), values = points.map((p) => p.value), low = Math.max(0, Math.min(...values) - Math.max(20, (Math.max(...values) - Math.min(...values)) * 1.5)), high = Math.max(...values, low + 1);
  return el("div", { class: "bars" }, el("ol", {}, points.map(({ day, value }, i) => el("li", { class: i === points.length - 1 ? "on" : "" }, el("b", {}, `${value}${unit}`), el("i", { style: `--h:${(value - low) / (high - low)}` }), Dates.text(day, { day: "numeric", month: "short" })))),
    el("p", { class: "small" }, `${series.name[0].toUpperCase()}${series.name.slice(1)}. ${GOAL[exercise].hint}`));
}

function render(player, exercise) {
  const sessions = player.sessions.filter((s) => repsIn(s) > 0), example = player.example;
  const area = areaOf(exercise), reps = sessions.reduce((n, s) => n + repsIn(s), 0), fails = sessions.reduce((n, s) => n + failsIn(s), 0), series = angles(sessions, exercise);
  const number = (value, label) => el("div", {}, el("b", {}, value), el("span", {}, label));
  show("page", "progress", el("div", { class: "sheet" }, el("header", { class: "noPrint" }, button([icon("left"), t`Назад`], openProgress, "back"), el("p", { class: "d" }, t`Все занятия`)),
      example ? el("p", { class: "notice" }, t`Это придуманные данные. Они показывают, как будет выглядеть твой месяц. `, button(t`Вернуться к своим`, openProgress, "link")) : null,
      el("p", { class: "printOnly" }, t`${player.name}, ${player[area.side] === "both" ? area.sides.both : sideName(exercise, player[area.side])}. Напечатано ${Dates.text(Dates.key(), { day: "numeric", month: "long", year: "numeric" })}`),
      el("div", { class: "noPrint row" }, choice(t`Раздел`, Object.entries(AREAS).map(([key, { name }]) => [key, name]), EXERCISES[exercise].area, (key) => render(player, AREAS[key].order[0])), choice(t`Упражнение`, area.order.map((id) => [id, EXERCISES[id].name]), exercise, (id) => render(player, id))),
      finding(series, exercise, example),
      el("div", { class: "numbers" }, number(String(trainedDays(player).length), t`дней с занятиями`), number(String(streak(player)), t`дней подряд сейчас`), number(String(reps), t`засчитано повторов`), number(`${Math.round((reps / (reps + fails)) * 100)}%`, t`попыток без ошибки`)),
      el("div", { class: "charts" }, panel(angleChart(series, exercise)), panel(painChart(sessions))),
      el("p", { class: "small" }, t`Эти числа считает обычная камера, она может ошибаться. Смотри на общее направление, а не на разницу между двумя днями.`),
      panel(el("h2", {}, t`Дни за пять недель`), calendar(player)),
      panel(el("details", {}, el("summary", {}, t`Все занятия таблицей`), sessionTable(sessions))),
      example ? null : el("div", { class: "row noPrint" }, button(t`Напечатать для врача`, () => { document.querySelector("details").open = true; print(); }), button(t`Скачать таблицу`, () => saveFile("movemo-dnevnik.csv", `\ufeff${diaryCsv(player)}`, "text/csv")),
        button(t`Сохранить копию дневника`, () => saveFile("movemo-kopiya.json", JSON.stringify(Store.data), "application/json")), button(t`Загрузить копию`, importBackup))));
}

// Лучший результат за каждый день, отдельно для каждой стороны
function angles(sessions, exercise) {
  return ["right", "left"].map((leg) => {
    const byDay = new Map();
    for (const s of sessions) for (const i of s.items) if (i.exercise === exercise && i.leg === leg && i.best !== null) byDay.set(s.day, Math.max(i.best, byDay.get(s.day) || 0));
    return { leg, name: sideName(exercise, leg), color: COLORS[leg], points: [...byDay].map(([day, value]) => ({ day, value })).sort((a, b) => a.day.localeCompare(b.day)) };
  }).filter((s) => s.points.length);
}

function finding(series, exercise, example) {
  if (!series.length) return el("section", { class: `finding ${exercise}` }, el("div", {}, heading(EXERCISES[exercise].name), el("p", { class: "lead" }, t`Этого упражнения в дневнике ещё нет.`)));
  const { points, name } = series[0], { unit } = EXERCISES[exercise], first = points[0].value, last = points[points.length - 1].value;
  return el("section", { class: `finding ${exercise}` },
    el("div", {}, heading(`${GOAL[exercise].now} ${last}${unit}`), el("p", { class: "lead" }, points.length > 1 ? t`${Dates.text(points[0].day)} было ${first}${unit}. Сейчас ${name}${example ? t` в примере` : ""}: ${last}${unit}.` : t`Это первый замер, дальше будет видно, что меняется.`)),
    (GOAL[exercise].dial ? dial : jointPicture)(exercise, first, last));
}

// Нога или рука сейчас и в первый день. Между ними закрашен угол, который добавился
function jointPicture(exercise, first, last) {
  const [pivot, fixed, zero, viewBox] = GOAL[exercise].turn, length = 170;
  const at = (value, r = length) => { const a = ((zero - value) * Math.PI) / 180; return [pivot[0] + Math.cos(a) * r, pivot[1] + Math.sin(a) * r]; };
  const line = (to, color, width, extra = {}) => svg("line", { x1: pivot[0], y1: pivot[1], x2: to[0], y2: to[1], stroke: color, "stroke-width": width, "stroke-linecap": "round", ...extra });
  const [a, b] = [Math.min(first, last), Math.max(first, last)], sector = Array.from({ length: 13 }, (_, i) => at(a + ((b - a) * i) / 12, 130).join(",")).join(" ");
  const label = (value, text, bold) => { const [x, y] = at(value, length + 64); return svg("text", { x, y: y + 8, "text-anchor": "middle", fill: "currentColor", "font-size": bold ? 34 : 22, "font-weight": bold ? 850 : 600, "font-family": "Golos Text, sans-serif" }, text); };
  return svg("svg", { viewBox, role: "img", "aria-label": t`Было ${first} градусов, сейчас ${last}` },
    svg("polygon", { points: `${pivot.join(",")} ${sector}`, fill: "currentColor", opacity: 0.18 }), line(at(first), "currentColor", 30, { opacity: 0.35 }), line(fixed, "currentColor", 36), line(at(last), "currentColor", 32),
    svg("circle", { cx: pivot[0], cy: pivot[1], r: 9, fill: "var(--field)" }), Math.abs(last - first) > 12 ? label(first, `${first}°`, false) : "", label(last, `${last}°`, true));
}

// Для кисти угла одного сустава нет, поэтому шкала полукругом: сколько было и сколько стало из возможного
function dial(exercise, first, last) {
  const most = GOAL[exercise].dial, { unit } = EXERCISES[exercise], at = (value, r) => { const a = Math.PI * (1 + Math.max(0, Math.min(1, value / most))); return `${240 + Math.cos(a) * r},${230 + Math.sin(a) * r}`; };
  const arc = (to, opacity) => svg("path", { d: `M${at(0, 170)} A170,170 0 0 1 ${at(to, 170)}`, fill: "none", stroke: "currentColor", "stroke-width": 44, opacity });
  return svg("svg", { viewBox: "0 20 480 250", role: "img", "aria-label": t`Было ${first}${unit}, сейчас ${last}${unit}` }, arc(most, 0.18), arc(last, 1), svg("line", { x1: at(first, 132).split(",")[0], y1: at(first, 132).split(",")[1], x2: at(first, 208).split(",")[0], y2: at(first, 208).split(",")[1], stroke: "var(--field)", "stroke-width": 6 }),
    svg("text", { x: 240, y: 226, "text-anchor": "middle", fill: "currentColor", "font-size": 96, "font-weight": 900, "font-family": "Golos Text, sans-serif" }, `${last}${unit}`));
}

function angleChart(series, exercise) {
  const { unit } = EXERCISES[exercise], name = unit === "%" ? t`Сближение по дням` : t`Угол по дням`, title = el("h2", {}, name), { top } = GOAL[exercise];
  if (!series.length) return el("figure", {}, title, el("p", {}, t`Пока пусто.`));
  const values = series.flatMap((s) => s.points.map((p) => p.value)), lowest = Math.max(0, Math.floor((Math.min(...values) - 8) / 20) * 20);
  const min = top ? Math.min(top - 40, lowest) : lowest, max = top || Math.max(min + 40, Math.ceil((Math.max(...values) + 4) / 20) * 20);   // top это предел: прямее 180° нога не бывает
  return el("figure", {}, title, el("p", { class: "small" }, GOAL[exercise].hint), lineChart({ series, unit, min, max, steps: 4, label: name }), series.length > 1 ? legend(series) : null);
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
    i.best === null ? t`нет` : `${i.best}${EXERCISES[i.exercise].unit}`, `${s.painBefore ?? "?"} → ${s.painAfter ?? "?"}`, Object.entries(i.errors).map(([key, n]) => `${errorName(i.exercise, key)} (${n})`).join(", ")].map((text) => el("td", {}, text)))));
  return el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, [t`День`, t`Упражнение`, t`Сторона`, t`Засчитано`, t`Результат`, t`Боль`, t`Не засчитано из-за ошибки`].map((t) => el("th", { scope: "col" }, t)))), el("tbody", {}, rows)));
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
