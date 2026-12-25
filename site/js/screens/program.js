// Программа: какие упражнения делать, сколько раз и сколько держать
import { t } from "../i18n.js";
import { AREAS, EXERCISES } from "../exercises.js";
import { Store, planMinutes, todayPlan } from "../storage.js";
import { button, choice, el, go, page, panel, plural } from "../dom.js";
import { figure } from "../live.js";

const capital = (text) => text[0].toUpperCase() + text.slice(1);

export function openProgram() {
  const player = Store.player, area = AREAS[player.area], minutes = el("p", { class: "lead", role: "status" });
  const refresh = () => { Store.save(); const items = todayPlan(player, null); minutes.textContent = items.length ? t`Занятие займёт примерно ${plural(planMinutes(items), t`минуту`, t`минуты`, t`минут`)}.` : t`Выбери хотя бы одно упражнение.`; };
  const stepper = (label, plan, key, low, high) => {
    const value = el("output", {}, String(plan[key])), change = (by) => { plan[key] = Math.max(low, Math.min(high, plan[key] + by)); value.textContent = plan[key]; refresh(); };
    return el("div", { class: "stepper" }, el("span", {}, label), button("−", () => change(-1), "", { "aria-label": t`${label}: меньше` }), value, button("+", () => change(1), "", { "aria-label": t`${label}: больше` }));
  };
  const cards = area.order.map((id) => {
    const plan = player.plan[id], ex = EXERCISES[id], box = el("input", { type: "checkbox", id: `on-${id}`, onchange: () => { plan.on = box.checked; card.classList.toggle("off", !plan.on); refresh(); } }); box.checked = plan.on;
    const card = el("li", { class: `${id}${plan.on ? "" : " off"}` }, figure(id, player[area.side] !== "left"), el("div", {}, el("label", { class: "switch", for: `on-${id}` }, box, ex.name), el("p", {}, `${ex.place}. ${ex.placeMore}`), stepper(t`Повторов`, plan, "reps", 3, 20), stepper(t`Держать, секунд`, plan, "hold", 1, 10)));
    return card;
  });
  let sure = false;
  const remove = button(t`Удалить этого человека и его дневник`, () => { if (!sure) { sure = true; remove.textContent = t`Точно удалить? Вернуть будет нельзя`; return; } Store.removePlayer(player.id); go.home(); }, "link");
  page(t`Программа`, { nav: "program" }, panel(minutes, el("p", { class: "notice" }, t`Числа здесь временные, их ещё не проверил врач. Если врач назначил тебе другие, поставь их.`),
    el("div", { class: "row" }, choice(t`Раздел`, Object.entries(AREAS).map(([key, { name }]) => [key, name]), player.area, (key) => { player.area = key; openProgram(); }),
      choice(area.train, area.options.map(([key]) => [key, capital(area.sides[key])]), player[area.side], (side) => { player[area.side] = side; refresh(); }))), el("ul", { class: "program" }, cards), remove);
  refresh();
}
