// Первый запуск и список людей, которые занимаются на этом компьютере
import { AREAS } from "../exercises.js";
import { Store, streak, weekPoints } from "../storage.js";
import { button, choice, el, go, heading, page, plural, show, storageNotice } from "../dom.js";
import { miniGame } from "../live.js";

function personForm(onsave, submit) {
  let area = "knee", side = "right";
  const sides = el("div", {}), drawSides = () => sides.replaceChildren(el("p", { class: "legend0" }, AREAS[area].train), choice(AREAS[area].train, AREAS[area].options, side, (value) => { side = value; }));
  drawSides();
  const empty = el("p", { class: "error", role: "alert" });
  const name = el("input", { id: "name", maxlength: "20", autocomplete: "off", onkeydown: (e) => { if (e.key === "Enter") save(); } });
  const save = () => { const text = name.value.trim(); if (!text) { empty.textContent = "Напиши имя"; name.focus(); return; } Store.addPlayer(text, side, area); onsave(); };
  // Не <form>: окна просмотра файлов запрещают отправку форм, и кнопка молчала бы
  return el("div", { class: "form" }, el("label", { for: "name" }, "Имя"), name, empty, el("p", { class: "legend0" }, "Что тренируем"),
    choice("Что тренируем", Object.entries(AREAS).map(([key, { name: title }]) => [key, title]), area, (value) => { area = value; drawSides(); }), sides, button(submit, save, "primary"));
}

export function openWelcome() {
  show("page", null, el("div", { class: "split welcome seated" },
    el("div", { class: "words" }, storageNotice(), heading("Управляй игрой своим движением"), el("p", { class: "lead" }, "Это упражнения для колена, плеча и пальцев. Камера видит движение, а тренер считает повторы и говорит, что исправить."),
      personForm(go.home, "Поехали"),
      el("p", { class: "small" }, "Это учебный проект, а не лечение. Упражнения и числа ещё не проверил врач. Если что-то болит, опухло или недавно была травма, сначала покажись врачу."),
      el("p", { class: "small" }, "Видео с камеры не записывается и не уходит с этого компьютера.")),
    el("div", { class: "picture" }, miniGame("seated", 1))));
}

export function openPeople() {
  const list = [...Store.data.players].sort((a, b) => weekPoints(b) - weekPoints(a)).map((p) => el("li", {},
    el("div", {}, el("b", {}, p.name), `${plural(weekPoints(p), "очко", "очка", "очков")} за 7 дней, ${plural(streak(p), "день", "дня", "дней")} подряд`),
    p.id === Store.data.current ? el("strong", {}, "Сейчас занимается") : button("Выбрать", () => { Store.data.current = p.id; Store.save(); go.home(); })));
  page("Кто занимается", { nav: "people" }, el("ul", { class: "people" }, list),
    el("p", { class: "small" }, "Очки идут только за первое занятие дня, поэтому выигрывает тот, кто не пропускает, а не тот, кто перегружает себя."),
    el("h2", {}, "Добавить человека"), personForm(go.home, "Добавить"),
    window.PoseAssets ? null : el("p", { class: "small" }, "Хочешь помочь обучить модель? ", el("a", { href: "record/" }, "Записать свои повторы"), ". Сохраняются только точки тела, без видео."));
}
