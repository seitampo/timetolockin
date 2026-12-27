// Большой экран, как его видит телефон: кнопка на главной и страница связи
import { t } from "../i18n.js";
import { Pair } from "../pair.js";
import { button, el, go, icon, page, panel } from "../dom.js";

// Кнопка на главной. Меняется сама, когда экран нашёлся или пропал (main.js)
export function pairButton() {
  const [look, text, press] = { none: ["qr", t`Сканировать QR с экрана`, () => go.scan()], seek: ["qr", t`Ищу большой экран`, openPair], on: ["done", t`Экран подключён`, openPair],
    lost: ["qr", t`Экран не найден. Сканировать QR`, () => go.scan()], busy: ["phone", t`На экране занимается другой человек`, openPair], away: ["phone", t`Отключён от экрана. Вернуть`, () => Pair.again()] }[Pair.state];
  return button([icon(look), text], press, `line${Pair.on ? " linked" : ""}`, { id: "pair" });
}

function openPair() {
  page(t`Большой экран`, { back: go.home }, panel(el("p", { class: "lead" }, t`Упражнение, программу и одежду выбирай здесь. Когда нажмёшь «Начать», игра откроется на экране.`),
    el("p", { class: "small" }, t`Дневник остаётся на телефоне. Экран получает только упражнения и наряд героя.`),
    el("div", { class: "row" }, button([icon("qr"), t`Подключить другой экран`], () => go.scan()), button(t`Отключить этот экран`, () => { Pair.forget(); go.home(); })), Pair.oops ? el("p", { class: "small" }, t`Последняя ошибка игры на экране: ${Pair.oops}`) : null));
}
