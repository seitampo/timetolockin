// Первый запуск и настройки: кто занимается на этом устройстве, звук, язык, проба без камеры
import { t } from "../i18n.js";
import { AREAS } from "../exercises.js";
import { Store, streak, weekPoints } from "../storage.js";
import { HANDHELD, button, choice, el, go, heading, icon, languageButton, logo, page, panel, plural, show, storageNotice } from "../dom.js";
import { mode } from "./home.js";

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
  show("welcome", null, el("div", { class: "scene" }), el("div", { class: "side" }, el("div", { class: "row spread" }, logo(), languageButton()), storageNotice(),
    heading(t`Управляй игрой своим движением`), el("p", { class: "lead" }, t`Это упражнения для колена, плеча и пальцев. Камера видит движение, а тренер считает повторы и говорит, что исправить.`),
    personForm(go.home, t`Поехали`),
    HANDHELD ? null : button([icon("qr"), t`Меню на телефоне, здесь только игра`], go.screen, "line"),
    el("p", { class: "small" }, t`Это учебный проект, а не лечение. Упражнения и числа ещё не проверил врач. Если что-то болит, опухло или недавно была травма, сначала покажись врачу.`),
    el("p", { class: "small" }, t`Видео с камеры не записывается. Если снимает телефон, оно идёт прямо на твой большой экран и больше никуда.`)));
}

// Кто занимается и всё, что меняют редко
export function openSettings() {
  const list = [...Store.data.players].sort((a, b) => weekPoints(b) - weekPoints(a)).map((p) => el("li", {},
    el("div", {}, el("b", {}, p.name), t`${plural(weekPoints(p), t`очко`, t`очка`, t`очков`)} за 7 дней, ${plural(streak(p), t`день`, t`дня`, t`дней`)} подряд`),
    p.id === Store.data.current ? el("strong", {}, t`Сейчас занимается`) : button(t`Выбрать`, () => { Store.data.current = p.id; Store.save(); go.home(); })));
  let sure = false;
  const player = Store.player, remove = button(t`Удалить дневник: ${player.name}`, () => { if (!sure) { sure = true; remove.textContent = t`Точно удалить? Вернуть будет нельзя`; return; } Store.removePlayer(player.id); go.home(); }, "link");
  page(t`Настройки`, { back: go.home },
    panel(el("h2", {}, t`Кто занимается`), el("ul", { class: "people" }, list), el("p", { class: "small" }, t`Очки идут только за первое занятие дня, поэтому выигрывает тот, кто не пропускает, а не тот, кто перегружает себя.`),
      el("details", {}, el("summary", {}, t`Добавить человека`), personForm(go.home, t`Добавить`)), remove),
    panel(el("h2", {}, t`Звук и язык`), el("div", { class: "row" }, choice(t`Звук и голос`, [["on", t`Со звуком`], ["off", t`Без звука`]], Store.data.muted ? "off" : "on", (key) => { Store.data.muted = key === "off"; Store.save(); }), languageButton())),
    panel(el("h2", {}, t`Попробовать без камеры`), el("p", {}, t`Двигаешь ты кнопкой или пальцем, а не ногой. В дневник ничего не запишется.`), button(t`Попробовать`, () => go.workout({ practice: true, view: mode.view, pain: null }))),
    window.PoseAssets ? null : panel(el("h2", {}, t`Помочь проекту`), el("p", {}, t`Хочешь помочь обучить модель? `, el("a", { href: "record/" }, t`Записать свои повторы`), t`. Сохраняются только точки тела, без видео.`)));
}
