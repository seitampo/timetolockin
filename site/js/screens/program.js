// Программа: какие упражнения делать, сколько раз и сколько держать
import { t } from "../i18n.js";
import { AREAS, EXERCISES } from "../exercises.js";
import { Store, planMinutes, todayPlan } from "../storage.js";
import { button, choice, el, go, heading, icon, picture, plural, show } from "../dom.js";
import { mode } from "./home.js";

const capital = (text) => text[0].toUpperCase() + text.slice(1);
export const areaTabs = (now, onpick) => { const tabs = choice(t`Раздел`, Object.entries(AREAS).map(([key, { name }]) => [key, name]), now, onpick); tabs.classList.add("tabs"); return tabs; };

export function openProgram() {
  const player = Store.player, area = AREAS[player.area], minutes = el("p", { role: "status" });
  const refresh = () => { Store.save(); const items = todayPlan(player, null); minutes.textContent = items.length ? t`Занятие займёт примерно ${plural(planMinutes(items), t`минуту`, t`минуты`, t`минут`)}.` : t`Выбери хотя бы одно упражнение.`; };

  const card = (id) => {
    const plan = player.plan[id], ex = EXERCISES[id], short = el("p", { class: "short" });
    const write = () => { short.textContent = plan.on ? t`${plural(plan.reps, t`раз`, t`раза`, t`раз`)}, держать ${plan.hold} с` : t`Не делаю`; box.classList.toggle("off", !plan.on); refresh(); };
    const stepper = (label, key, low, high) => {
      const value = el("output", {}, String(plan[key])), change = (by) => { plan[key] = Math.max(low, Math.min(high, plan[key] + by)); value.textContent = plan[key]; write(); };
      return el("div", { class: "stepper" }, el("span", {}, label), button("−", () => change(-1), "", { "aria-label": t`${label}: меньше` }), value, button("+", () => change(1), "", { "aria-label": t`${label}: больше` }));
    };
    const on = el("input", { type: "checkbox", id: `on-${id}`, onchange: () => { plan.on = on.checked; write(); } }); on.checked = plan.on;
    // На телефоне подробности спрятаны, их открывает вся строка. На большом экране они видны сразу
    const open = button([picture(id), el("span", {}, el("b", {}, ex.name), short), icon("right")], () => open.setAttribute("aria-expanded", String(box.classList.toggle("open"))), "head", { "aria-expanded": "false" });
    const box = el("li", {}, open, el("div", { class: "more" }, el("p", { class: "how" }, `${ex.place}. ${ex.placeMore}`), stepper(t`Раз`, "reps", 3, 20), stepper(t`Держать, секунд`, "hold", 1, 10),
      el("label", { class: "switch", for: `on-${id}` }, t`Делаю это упражнение`, on), button(t`Сделать только это`, () => go.pain({ view: mode.view, only: id }), "line only")));
    write(); return box;
  };
  show("program", "program", el("div", { class: "title" }, heading(t`Программа`), areaTabs(player.area, (key) => { player.area = key; openProgram(); })),
    el("ul", { class: `program${area.order.length < 3 ? " two" : ""}` }, area.order.map(card)),
    el("div", { class: "below" }, el("div", {}, el("p", { class: "label" }, area.train), choice(area.train, area.options.map(([key]) => [key, capital(area.sides[key])]), player[area.side], (side) => { player[area.side] = side; refresh(); })),
      el("div", {}, minutes, el("p", { class: "small" }, t`Врач назначил другие числа? Поставь их здесь. Числа в программе временные, врач их ещё не проверил.`))));
  refresh();
}
