// Первый запуск и список людей, которые занимаются на этом компьютере
import { t } from "../i18n.js";
import { AREAS } from "../exercises.js";
import { Store, streak, weekPoints } from "../storage.js";
import { button, choice, el, go, heading, languageButton, page, panel, plural, show, storageNotice } from "../dom.js";
import { miniGame } from "../live.js";

function personForm(onsave, submit) {
  let area = "knee", side = "right";
  const sides = el("div", {}), drawSides = () => sides.replaceChildren(el("p", { class: "legend0" }, AREAS[area].train), choice(AREAS[area].train, AREAS[area].options, side, (value) => { side = value; }));
  drawSides();
  const empty = el("p", { class: "error", role: "alert" });
  const name = el("input", { id: "name", maxlength: "20", autocomplete: "off", onkeydown: (e) => { if (e.key === "Enter") save(); } });
  const save = () => { const text = name.value.trim(); if (!text) { empty.textContent = t`Напиши имя`; name.focus(); return; } Store.addPlayer(text, side, area); onsave(); };
  // Не <form>: окна просмотра файлов запрещают отправку форм, и кнопка молчала бы
  return el("div", { class: "form" }, el("label", { for: "name" }, t`Имя`), name, empty, el("p", { class: "legend0" }, t`Что тренируем`),
    choice(t`Что тренируем`, Object.entries(AREAS).map(([key, { name: title }]) => [key, title]), area, (value) => { area = value; drawSides(); }), sides, button(submit, save, "primary"));
}

export function openWelcome() {
  show("page", null, el("div", { class: "split welcome seated" },
    el("div", { class: "words" }, languageButton(), storageNotice(), heading(t`Управляй игрой своим движением`), el("p", { class: "lead" }, t`Это упражнения для колена, плеча и пальцев. Камера видит движение, а тренер считает повторы и говорит, что исправить.`),
      personForm(go.home, t`Поехали`),
      el("p", { class: "small" }, t`Это учебный проект, а не лечение. Упражнения и числа ещё не проверил врач. Если что-то болит, опухло или недавно была травма, сначала покажись врачу.`),
      el("p", { class: "small" }, t`Видео с камеры не записывается и не уходит с этого компьютера.`)),
    el("div", { class: "picture" }, miniGame("seated", 1))));
}

export function openPeople() {
  const list = [...Store.data.players].sort((a, b) => weekPoints(b) - weekPoints(a)).map((p) => el("li", {},
    el("div", {}, el("b", {}, p.name), t`${plural(weekPoints(p), t`очко`, t`очка`, t`очков`)} за 7 дней, ${plural(streak(p), t`день`, t`дня`, t`дней`)} подряд`),
    p.id === Store.data.current ? el("strong", {}, t`Сейчас занимается`) : button(t`Выбрать`, () => { Store.data.current = p.id; Store.save(); go.home(); })));
  page(t`Кто занимается`, { nav: "people" }, panel(el("ul", { class: "people" }, list)),
    el("p", { class: "small" }, t`Очки идут только за первое занятие дня, поэтому выигрывает тот, кто не пропускает, а не тот, кто перегружает себя.`),
    panel(el("details", {}, el("summary", {}, t`Добавить человека`), personForm(go.home, t`Добавить`))),
    window.PoseAssets ? null : el("p", { class: "small" }, t`Хочешь помочь обучить модель? `, el("a", { href: "record/" }, t`Записать свои повторы`), t`. Сохраняются только точки тела, без видео.`));
}
