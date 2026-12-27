// Экраны вокруг занятия: вопрос про боль до него и итог после
import { t } from "../i18n.js";
import { CONFIG } from "../config.js";
import { AREAS, EXERCISES, areaOf, sideName } from "../exercises.js";
import { Dates, Store, daysThisWeek, failsIn, repsIn, todayPlan } from "../storage.js";
import { HANDHELD, button, el, go, heading, icon, page, panel, plural, show } from "../dom.js";
import { prizeFor } from "../wardrobe.js";
import { prizeCard } from "./hero.js";

function painScale(label, onpick) {
  const box = el("div", { class: "scale", role: "group", "aria-label": label });
  for (let i = 0; i <= 10; i += 1) box.append(button(String(i), (e) => { box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget))); onpick(i); }, "", { "aria-pressed": "false", style: `--n:${i}` }));
  return el("div", {}, box, el("p", { class: "ends" }, el("span", {}, t`совсем не болит`), el("span", {}, t`очень сильно`)));
}
function addRest(player, day) { if (!player.restDays.includes(day)) player.restDays.push(day); Store.save(); }

// only: ключ одного упражнения, если выбрали только его. code: код большого экрана, если телефон его уже прочитал
export function openPain({ view, only = null, code = null }) {
  const area = only ? areaOf(only) : AREAS[Store.player.area], key = Object.keys(AREAS).find((k) => AREAS[k] === area);
  const answer = el("div", { class: "panel answer", role: "status" });
  const restToday = () => button(t`Отдыхаю сегодня`, () => { addRest(Store.player, Dates.key()); go.home(); }, "primary");
  // На телефоне сначала предлагаем большой экран: с двух шагов маленький видно плохо
  const start = (pain) => {
    const here = () => go.workout({ practice: false, view, pain, only });
    if (!HANDHELD) return [button(Store.data.phone ? t`Подключить телефон` : t`Включить камеру`, here, "primary")];
    const remote = (found) => go.remote({ code: found, view, pain, only });
    return [code ? button([icon("play"), t`Начать на экране`], () => remote(code), "primary") : button([icon("qr"), t`Подключить экран`], () => go.scan({ oncode: remote, onalone: here }), "primary"), button([icon("phone"), t`Заниматься без экрана`], here, "line")];
  };
  const pick = (pain) => {
    const light = pain >= CONFIG.pain.light, items = todayPlan(Store.player, pain, key).filter((i) => !only || i.exercise === only);
    if (pain >= CONFIG.pain.stop) answer.replaceChildren(el("p", { class: "lead" }, t`Сегодня лучше отдохнуть. Серия не сгорит. ${area.doctor}`), restToday());
    else if (!items.length) answer.replaceChildren(el("p", { class: "lead" }, area.heavy), restToday());
    else answer.replaceChildren(el("p", { class: "lead" }, light ? t`Тогда сегодня легче: ${area.light}.` : t`Хорошо, занимаемся как обычно.`), ...start(pain));
  };
  page(area.now, { back: go.home }, panel(painScale(t`Боль от 0 до 10`, pick)), answer);
}

export function openResult(session, { practice, finished, notice }) {
  const area = areaOf(session.items[0].exercise), player = Store.player, reps = repsIn(session), fails = failsIn(session);
  const title = session.stopped ? t`Остановились, и это правильно` : practice ? t`Проба закончена` : finished ? t`Готово!` : t`На сегодня хватит`;
  const cards = session.items.filter((i) => i.reps || i.misses || failsIn({ items: [i] })).map((item) => {
    const before = previousBest(player, session, item), change = before === null || item.best === null ? 0 : item.best - before, wrong = failsIn({ items: [item] });
    return el("li", {}, el("div", {}, el("strong", {}, `${EXERCISES[item.exercise].name}${player[area.side] === "both" && EXERCISES[item.exercise].oneSide ? `, ${sideName(item.exercise, item.leg)}` : ""}`),
      el("span", {}, wrong ? t`Не засчитано с ошибкой: ${wrong}` : t`Без ошибок`), item.best === null ? null : el("span", {}, `${EXERCISES[item.exercise].unit === "%" ? t`Сближение` : t`Угол`} ${item.best}${EXERCISES[item.exercise].unit}${change ? t`, ${change > 0 ? "+" : "−"}${Math.abs(change)}${EXERCISES[item.exercise].unit} к прошлому разу` : ""}`)), el("b", {}, t`${item.reps} из ${item.target}`));
  });
  const advice = el("p", { class: "lead", role: "status" }, session.stopped ? t`Сегодня больше не продолжай, завтра тоже отдых. Если боль не пройдёт, ${area.show}.` : "");
  if (session.stopped && !practice) addRest(player, Dates.shift(session.day, 1));
  const pick = (value) => {
    session.painAfter = value;
    const tomorrow = Dates.shift(session.day, 1), worse = session.stopped || value >= CONFIG.pain.stop || value - (session.painBefore ?? 0) >= CONFIG.pain.worse;
    player.restDays = player.restDays.filter((day) => day !== tomorrow);
    if (worse) addRest(player, tomorrow); else Store.save();
    advice.textContent = worse ? t`Завтра отдых, серия не сгорит. Если боль не пройдёт, ${area.show}.` : t`Хорошо. Если утром заболит сильнее, пропусти день.`;
  };
  const days = daysThisWeek(player, session.day), saved = !practice && reps, focus = focusText(session);
  show("result", null, el("div", { class: "cheer" }, el("div", {}, heading(title), el("p", {}, practice ? t`Это была проба без камеры, в дневник она не записана.` : saved ? plural(days, t`день с занятиями на этой неделе`, t`дня с занятиями на этой неделе`, t`дней с занятиями на этой неделе`) : t`Ни одного повтора не было, поэтому в дневник ничего не записано.`)), session.stopped ? null : el("div", { class: "pic win", "aria-hidden": "true" })),
    el("div", { class: "facts" },
      notice ? el("p", { class: "notice" }, notice) : null,
      cards.length ? el("ul", { class: "results" }, cards) : null,
      focus ? el("p", {}, focus) : null,
      saved ? prizeCard(prizeFor(player, session), true) : null,
      practice || !(reps || fails || session.stopped) ? null : el("div", {}, el("h2", {}, area.after), painScale(t`Боль после занятия от 0 до 10`, pick), advice),
      button(t`На главную`, go.home, "primary")));
}

// Одна вещь, над которой стоит поработать в следующий раз
function focusText(session) {
  const worst = session.items.flatMap((i) => Object.entries(i.errors).map(([key, count]) => ({ key, count, exercise: i.exercise }))).sort((a, b) => b.count - a.count)[0];
  if (!worst) return "";
  const ex = EXERCISES[worst.exercise], tip = ex[worst.key] || ex.errors[worst.key].say;
  return t`Главное на следующий раз: ${tip.toLowerCase()} (${ex.name.toLowerCase()}, ${plural(worst.count, t`раз`, t`раза`, t`раз`)}).`;
}
function previousBest(player, session, item) {
  for (const s of [...player.sessions].reverse()) {
    const same = s === session ? null : s.items.find((i) => i.exercise === item.exercise && i.leg === item.leg && i.best !== null);
    if (same) return same.best;
  }
  return null;
}
