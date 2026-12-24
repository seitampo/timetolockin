// Прогресс: главный вывод с рисунком, графики, календарь, печать для врача и копия дневника
import { AREAS, EXERCISES, areaOf, errorName, sideName } from "../exercises.js";
import { Dates, Store, diaryCsv, examplePlayer, failsIn, isBackup, repsIn, streak, trainedDays, upgrade } from "../storage.js";
import { button, choice, el, go, heading, page, plural, saveFile, show } from "../dom.js";
import { legend, lineChart, svg } from "../charts.js";

const COLORS = { right: "#2f6df6", left: "#d9541a" };
// now: главный вывод, top: верх графика, turn: как нарисовать угол (где сустав, неподвижная часть, направление нуля и поле рисунка)
const GOAL = {
  seated: { now: "Колено выпрямляется до", hint: "180° значит совсем прямая нога", top: 180, turn: [[250, 90], [70, 90], 180, "20 20 480 300"] },
  raise: { now: "Прямая нога поднимается на", hint: "0° значит нога лежит", turn: [[190, 210], [30, 210], 0, "0 20 480 260"] },
  squat: { now: "Колено в приседе сгибается на", hint: "0° значит ноги прямые", turn: [[230, 170], [230, 300], -90, "0 -10 440 350"] },
  arm_side: { now: "Рука поднимается в сторону на", hint: "0° рука висит, 90° рука на уровне плеча", turn: [[150, 110], [150, 300], 90, "0 0 440 330"] },
  arm_back: { now: "Рука отводится назад на", hint: "0° рука висит", turn: [[150, 60], [150, 250], 90, "0 0 440 310"] },
  fist: { now: "Палец сгибается в сумме на", hint: "Сумма по трём суставам, среднее четырёх пальцев. 0° ладонь раскрыта, у полного кулака больше 200°", dial: 270 },
  pinch: { now: "Пальцы сходятся на", hint: "100% значит, что кончики пальцев сошлись", top: 100, dial: 100 },
};

export function openProgress() { render(Store.player, AREAS[Store.player.area].order[0]); }

function render(player, exercise) {
  const sessions = player.sessions.filter((s) => repsIn(s) > 0), example = player.example;
  if (!sessions.length) return page("Прогресс", { nav: "progress" }, el("p", { class: "lead" }, "После первого занятия здесь появятся углы, боль и дни."),
    el("div", { class: "row" }, button("Посмотреть пример за месяц", () => render(examplePlayer(), AREAS[player.area].order[0]), "primary"), button("Загрузить копию дневника", importBackup)));

  const area = areaOf(exercise), reps = sessions.reduce((n, s) => n + repsIn(s), 0), fails = sessions.reduce((n, s) => n + failsIn(s), 0), series = angles(sessions, exercise);
  const number = (value, label) => el("div", {}, el("b", {}, value), el("span", {}, label));
  show("page", "progress", finding(series, exercise, example),
    el("div", { class: "sheet" },
      example ? el("p", { class: "notice" }, "Это придуманные данные. Они показывают, как будет выглядеть твой месяц. ", button("Вернуться к своим", openProgress, "link")) : null,
      el("p", { class: "printOnly" }, `${player.name}, ${player[area.side] === "both" ? area.sides.both : sideName(exercise, player[area.side])}. Напечатано ${Dates.text(Dates.key(), { day: "numeric", month: "long", year: "numeric" })}`),
      el("div", { class: "noPrint row" }, choice("Раздел", Object.entries(AREAS).map(([key, { name }]) => [key, name]), EXERCISES[exercise].area, (key) => render(player, AREAS[key].order[0])), choice("Упражнение", area.order.map((id) => [id, EXERCISES[id].name]), exercise, (id) => render(player, id))),
      el("div", { class: "numbers" }, number(String(trainedDays(player).length), "дней с занятиями"), number(String(streak(player)), "дней подряд сейчас"), number(String(reps), "засчитано повторов"), number(`${Math.round((reps / (reps + fails)) * 100)}%`, "попыток без ошибки")),
      el("div", { class: "charts" }, angleChart(series, exercise), painChart(sessions)),
      el("p", { class: "small" }, "Эти числа считает обычная камера, она может ошибаться. Смотри на общее направление, а не на разницу между двумя днями."),
      el("h2", {}, "Дни за пять недель"), calendar(player),
      el("details", {}, el("summary", {}, "Все занятия таблицей"), sessionTable(sessions)),
      example ? null : el("div", { class: "row noPrint" }, button("Напечатать для врача", () => { document.querySelector("details").open = true; print(); }), button("Скачать таблицу", () => saveFile("vzlet-dnevnik.csv", `\ufeff${diaryCsv(player)}`, "text/csv")),
        button("Сохранить копию дневника", () => saveFile("vzlet-kopiya.json", JSON.stringify(Store.data), "application/json")), button("Загрузить копию", importBackup))));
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
  if (!series.length) return el("section", { class: `finding ${exercise}` }, el("div", {}, heading(EXERCISES[exercise].name), el("p", { class: "lead" }, "Этого упражнения в дневнике ещё нет.")));
  const { points, name } = series[0], { unit } = EXERCISES[exercise], first = points[0].value, last = points[points.length - 1].value;
  return el("section", { class: `finding ${exercise}` },
    el("div", {}, heading(`${GOAL[exercise].now} ${last}${unit}`), el("p", { class: "lead" }, points.length > 1 ? `${Dates.text(points[0].day)} было ${first}${unit}. Сейчас ${name}${example ? " в примере" : ""}: ${last}${unit}.` : "Это первый замер, дальше будет видно, что меняется.")),
    (GOAL[exercise].dial ? dial : jointPicture)(exercise, first, last));
}

// Нога или рука сейчас и в первый день. Между ними закрашен угол, который добавился
function jointPicture(exercise, first, last) {
  const [pivot, fixed, zero, viewBox] = GOAL[exercise].turn, length = 170;
  const at = (value, r = length) => { const a = ((zero - value) * Math.PI) / 180; return [pivot[0] + Math.cos(a) * r, pivot[1] + Math.sin(a) * r]; };
  const line = (to, color, width, extra = {}) => svg("line", { x1: pivot[0], y1: pivot[1], x2: to[0], y2: to[1], stroke: color, "stroke-width": width, "stroke-linecap": "round", ...extra });
  const [a, b] = [Math.min(first, last), Math.max(first, last)], sector = Array.from({ length: 13 }, (_, i) => at(a + ((b - a) * i) / 12, 130).join(",")).join(" ");
  const label = (value, text, bold) => { const [x, y] = at(value, length + 46); return svg("text", { x, y: y + 8, "text-anchor": "middle", fill: "currentColor", "font-size": bold ? 34 : 22, "font-weight": bold ? 850 : 600, "font-family": "Sofia Sans Extra Condensed, Arial Narrow, sans-serif" }, text); };
  return svg("svg", { viewBox, role: "img", "aria-label": `Было ${first} градусов, сейчас ${last}` },
    svg("polygon", { points: `${pivot.join(",")} ${sector}`, fill: "currentColor", opacity: 0.18 }), line(at(first), "currentColor", 30, { opacity: 0.35 }), line(fixed, "currentColor", 36), line(at(last), "currentColor", 32),
    svg("circle", { cx: pivot[0], cy: pivot[1], r: 9, fill: "var(--field)" }), Math.abs(last - first) > 12 ? label(first, `${first}°`, false) : "", label(last, `${last}°`, true));
}

// Для кисти угла одного сустава нет, поэтому шкала полукругом: сколько было и сколько стало из возможного
function dial(exercise, first, last) {
  const most = GOAL[exercise].dial, { unit } = EXERCISES[exercise], at = (value, r) => { const a = Math.PI * (1 + Math.max(0, Math.min(1, value / most))); return `${240 + Math.cos(a) * r},${230 + Math.sin(a) * r}`; };
  const arc = (to, opacity) => svg("path", { d: `M${at(0, 170)} A170,170 0 0 1 ${at(to, 170)}`, fill: "none", stroke: "currentColor", "stroke-width": 44, opacity });
  return svg("svg", { viewBox: "0 20 480 250", role: "img", "aria-label": `Было ${first}${unit}, сейчас ${last}${unit}` }, arc(most, 0.18), arc(last, 1), svg("line", { x1: at(first, 132).split(",")[0], y1: at(first, 132).split(",")[1], x2: at(first, 208).split(",")[0], y2: at(first, 208).split(",")[1], stroke: "var(--field)", "stroke-width": 6 }),
    svg("text", { x: 240, y: 226, "text-anchor": "middle", fill: "currentColor", "font-size": 96, "font-weight": 900, "font-family": "Sofia Sans Extra Condensed, Arial Narrow, sans-serif" }, `${last}${unit}`));
}

function angleChart(series, exercise) {
  const { unit } = EXERCISES[exercise], name = unit === "%" ? "Сближение по дням" : "Угол по дням", title = el("h2", {}, name), { top } = GOAL[exercise];
  if (!series.length) return el("figure", {}, title, el("p", {}, "Пока пусто."));
  const values = series.flatMap((s) => s.points.map((p) => p.value)), lowest = Math.max(0, Math.floor((Math.min(...values) - 8) / 20) * 20);
  const min = top ? Math.min(top - 40, lowest) : lowest, max = top || Math.max(min + 40, Math.ceil((Math.max(...values) + 4) / 20) * 20);   // top это предел: прямее 180° нога не бывает
  return el("figure", {}, title, el("p", { class: "small" }, GOAL[exercise].hint), lineChart({ series, unit, min, max, steps: 4, label: name }), series.length > 1 ? legend(series) : null);
}

function painChart(sessions) {
  const collect = (key) => { const byDay = new Map(); for (const s of sessions) if (s[key] !== null) byDay.set(s.day, s[key]); return [...byDay].map(([day, value]) => ({ day, value })); };
  const series = [{ name: "до занятия", color: COLORS.right, points: collect("painBefore") }, { name: "после занятия", color: COLORS.left, dash: true, points: collect("painAfter") }].filter((s) => s.points.length);
  if (!series.length) return el("figure", {}, el("h2", {}, "Боль"), el("p", {}, "Ответов про боль ещё нет."));
  return el("figure", {}, el("h2", {}, "Боль от 0 до 10"), el("p", { class: "small" }, "Чем ниже, тем лучше"), lineChart({ series, min: 0, max: 10, steps: 5, label: "Боль до и после занятия по дням" }), legend(series));
}

function calendar(player) {
  const trained = new Set(trainedDays(player)), today = Dates.key(), weekday = (new Date().getDay() + 6) % 7, cells = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"].map((name) => el("b", {}, name));
  for (let ago = 28 + weekday; ago >= weekday - 6; ago -= 1) {
    const day = Dates.shift(today, -ago), state = trained.has(day) ? "on" : player.restDays.includes(day) ? "rested" : "";
    cells.push(el("span", { class: `${state}${ago === 0 ? " now" : ""}${ago < 0 ? " later" : ""}`, title: `${Dates.text(day)}${state === "on" ? ": занятие" : state ? ": отдых" : ""}` }, String(Number(day.slice(8)))));
  }
  return el("div", {}, el("div", { class: "calendar" }, cells), el("p", { class: "legend" }, el("span", {}, el("i", { class: "box on" }), "занятие"), el("span", {}, el("i", { class: "box rested" }), "отдых из-за боли")));
}

function sessionTable(sessions) {
  const rows = [...sessions].reverse().flatMap((s) => s.items.filter((i) => i.reps || i.misses).map((i) => el("tr", {}, el("th", { scope: "row" }, Dates.text(s.day)), [EXERCISES[i.exercise].name, sideName(i.exercise, i.leg), String(i.reps),
    i.best === null ? "нет" : `${i.best}${EXERCISES[i.exercise].unit}`, `${s.painBefore ?? "?"} → ${s.painAfter ?? "?"}`, Object.entries(i.errors).map(([key, n]) => `${errorName(i.exercise, key)} (${n})`).join(", ")].map((text) => el("td", {}, text)))));
  return el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, ["День", "Упражнение", "Сторона", "Засчитано", "Результат", "Боль", "Не засчитано из-за ошибки"].map((t) => el("th", { scope: "col" }, t)))), el("tbody", {}, rows)));
}

function importBackup() {
  const input = el("input", { type: "file", accept: ".json,application/json" });
  input.addEventListener("change", async () => {
    let data = null;
    try { data = JSON.parse(await input.files[0].text()); } catch { data = null; }
    if (!isBackup(data) || !data.players.length) return page("Файл не подошёл", { back: openProgress }, el("p", { class: "lead" }, "Это не копия дневника «Взлёта». Дневник на этом компьютере не изменился."));
    page("Заменить дневник?", { back: openProgress }, el("p", { class: "lead" }, `В копии: ${data.players.map((p) => `${p.name} (${plural(p.sessions.length, "занятие", "занятия", "занятий")})`).join(", ")}. Дневник на этом компьютере будет заменён.`),
      button("Заменить", () => { Store.replace(upgrade(data)); go.home(); }, "primary"));
  });
  input.click();
}
