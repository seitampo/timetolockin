// Занятие выбрали на ноутбуке, а снимать будет телефон: показываем ему код
import { t } from "../i18n.js";
import { button, el, heading, icon, logo, show } from "../dom.js";
import { codeFor } from "./code.js";
import { heroScene } from "./hero.js";

// Возвращает функцию, которую надо вызвать, когда готов адрес link.url
export function openConnect(link, onback, { kind = "pose" } = {}) {
  const place = el("div", { class: "code" }, el("p", { class: "lead", role: "status" }, t`Готовлю код…`));
  show("connect", null, heroScene("call"), el("div", { class: "side" }, el("div", { class: "row spread" }, logo(), button([icon("left"), t`Назад`], onback, "back")), heading(t`Наведи камеру телефона`), place,
    el("p", { class: "small" }, kind === "hand" ? t`Потом поставь телефон в полуметре от себя, чтобы он видел ладонь.` : t`Потом поставь телефон в двух-трёх шагах от себя, чтобы он видел тебя целиком.`)));
  return () => place.replaceChildren(...codeFor(link, { kind }));
}
