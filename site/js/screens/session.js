// Экраны вокруг занятия: вопрос про боль до него и итог после
import { CONFIG } from "../config.js";
import { EXERCISES } from "../exercises.js";
import { Dates, Store, failsIn, repsIn, streak, todayPlan } from "../storage.js";
import { LEG, button, el, go, page, plural } from "../dom.js";

function painScale(label, onpick) {
  const box = el("div", { class: "scale", role: "group", "aria-label": label });
  for (let i = 0; i <= 10; i += 1) box.append(button(String(i), (e) => { box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget))); onpick(i); }, "", { "aria-pressed": "false", style: `--n:${i}` }));
  return el("div", {}, box, el("p", { class: "ends" }, el("span", {}, "совсем не болит"), el("span", {}, "очень сильно")));
}
function addRest(player, day) { if (!player.restDays.includes(day)) player.restDays.push(day); Store.save(); }

// only: ключ одного упражнения, если выбрали только его
export function openPain({ view, only = null }) {
  const answer = el("div", { class: "answer", role: "status" });
  const restToday = () => button("Отдыхаю сегодня", () => { addRest(Store.player, Dates.key()); go.home(); }, "primary");
  const pick = (pain) => {
    const light = pain >= CONFIG.pain.light, items = todayPlan(Store.player, pain).filter((i) => !only || i.exercise === only);
    if (pain >= CONFIG.pain.stop) answer.replaceChildren(el("p", { class: "lead" }, "Сегодня лучше отдохнуть. Серия не сгорит. Если боль не проходит несколько дней, колено опухло или на ногу трудно наступить, покажи его врачу."), restToday());
    else if (!items.length) answer.replaceChildren(el("p", { class: "lead" }, "Приседания сегодня лучше пропустить: колену уже больно."), restToday());
    else answer.replaceChildren(el("p", { class: "lead" }, light ? "Тогда сегодня легче: половина повторов и без приседаний." : "Хорошо, занимаемся как обычно."), button(Store.data.phone ? "Подключить телефон" : "Включить камеру", () => go.workout({ practice: false, view, pain, only }), "primary"));
  };
  page("Как колено сейчас?", { back: go.home }, painScale("Боль от 0 до 10", pick), answer);
}

export function openResult(session, { practice, finished, notice }) {
  const player = Store.player, reps = repsIn(session), fails = failsIn(session);
  const title = session.stopped ? "Остановились, и это правильно" : practice ? "Проба закончена" : finished ? "Готово!" : "На сегодня хватит";
  const cards = session.items.filter((i) => i.reps || i.misses || failsIn({ items: [i] })).map((item) => {
    const before = previousBest(player, session, item), change = before === null || item.best === null ? 0 : item.best - before, wrong = failsIn({ items: [item] });
    return el("li", { class: item.exercise }, el("strong", {}, `${EXERCISES[item.exercise].name}${player.leg === "both" && item.exercise !== "squat" ? `, ${LEG[item.leg]}` : ""}`),
      el("b", {}, String(item.reps), el("small", {}, ` из ${item.target}`)),
      el("span", {}, wrong ? `Не засчитано с ошибкой: ${wrong}` : "Без ошибок"), item.best === null ? null : el("span", {}, `Угол ${item.best}°${change ? `, ${change > 0 ? "+" : "−"}${Math.abs(change)}° к прошлому разу` : ""}`));
  });
  const advice = el("p", { class: "lead", role: "status" }, session.stopped ? "Сегодня больше не продолжай, завтра тоже отдых. Если боль не пройдёт, покажи колено врачу." : "");
  if (session.stopped && !practice) addRest(player, Dates.shift(session.day, 1));
  const pick = (value) => {
    session.painAfter = value;
    const tomorrow = Dates.shift(session.day, 1), worse = session.stopped || value >= CONFIG.pain.stop || value - (session.painBefore ?? 0) >= CONFIG.pain.worse;
    player.restDays = player.restDays.filter((day) => day !== tomorrow);
    if (worse) addRest(player, tomorrow); else Store.save();
    advice.textContent = worse ? "Завтра отдых, серия не сгорит. Если боль не пройдёт, покажи колено врачу." : "Хорошо. Если утром заболит сильнее, пропусти день.";
  };
  page(title, {}, notice ? el("p", { class: "notice" }, notice) : null,
    cards.length ? el("ul", { class: "results" }, cards) : el("p", { class: "lead" }, "Ни одного повтора не было, поэтому в дневник ничего не записано."),
    el("p", { class: "lead" }, focusText(session)),
    !practice && reps ? el("p", { class: "lead" }, session.points ? `+${plural(session.points, "очко", "очка", "очков")}, ${plural(streak(player), "день", "дня", "дней")} подряд.` : "Очки за сегодня уже получены раньше.") : null,
    practice ? el("p", { class: "small" }, "Это была проба без камеры, в дневник она не записана.") : reps || fails || session.stopped ? el("div", {}, el("h2", {}, "Как колено теперь?"), painScale("Боль после занятия от 0 до 10", pick)) : null,
    practice ? null : advice, button("На главную", go.home, "primary"));
}

// Одна вещь, над которой стоит поработать в следующий раз
function focusText(session) {
  const worst = session.items.flatMap((i) => Object.entries(i.errors).map(([key, count]) => ({ key, count, exercise: i.exercise }))).sort((a, b) => b.count - a.count)[0];
  if (!worst) return "";
  const ex = EXERCISES[worst.exercise], tip = ex[worst.key] || ex.errors[worst.key].say;
  return `Главное на следующий раз: ${tip.toLowerCase()} (${ex.name.toLowerCase()}, ${plural(worst.count, "раз", "раза", "раз")}).`;
}
function previousBest(player, session, item) {
  for (const s of [...player.sessions].reverse()) {
    const same = s === session ? null : s.items.find((i) => i.exercise === item.exercise && i.leg === item.leg && i.best !== null);
    if (same) return same.best;
  }
  return null;
}
