// Ноутбук или телевизор, которым управляет телефон: ждёт занятие, выполняет нажатия с телефона и рассказывает ему, что происходит.
import { LANG, speak, t } from "./i18n.js";
import { $, Look, button, el, go, heading, page, panel, show } from "./dom.js";
import { EXERCISES } from "./exercises.js";
import { Store } from "./storage.js";
import { readCommand, readJob } from "./remote.js";
import { Phone, Workout, beginItem, finishWorkout, nextItem, pauseWorkout, startWorkout } from "./workout.js";
import { openConnect } from "./screens/connect.js";

let result = null, lastCommand = null, lastNews = "", lastSent = 0;          // result: { job, session }, чем закончилось последнее занятие

// Экран с кодом для телефона. На телевизоре открывается сразу. Вид занятия дальше зависит от режима того, кто пришёл с телефоном
export function openScreen() {
  Look.now = null; if (Store.player) speak();                                 // хозяину этого экрана возвращаем его язык
  const ready = openConnect(Phone.link, go.home, { menu: true });
  Phone.link.open().then(() => { if (document.body.dataset.screen === "connect") ready(); }, () => {
    if (document.body.dataset.screen === "connect") page(t`Код не получился`, { back: go.home }, panel(el("p", { class: "lead" }, t`Для связи с телефоном нужен интернет. Проверь его и попробуй ещё раз.`), button(t`Попробовать ещё раз`, openScreen, "primary")));
  });
}

Phone.onpacket = (packet) => {
  const command = packet.command && readCommand(packet.command), job = packet.job && readJob(packet.job), work = Workout.active;
  if (command && command.id !== lastCommand) { lastCommand = command.id; run(command.name); }
  // Новое занятие берём, если экран свободен или показывает прошлое занятие с телефона. Своё занятие на ноутбуке телефон не прерывает
  if (job && job.id !== result?.job && job.id !== work?.job?.id && (!work || work.job)) {
    if (work) { work.source.stop(); Workout.active = null; }
    result = null; Look.now = job.view === "show" ? "serious" : "game"; speak(job.lang || LANG, !Store.player); startWorkout({ practice: false, view: job.view, pain: null, job });
  }
};

function run(name) {
  const work = Workout.active;
  if (!work || work.stage === "loading") return;
  if (name === "pause" || name === "resume") pauseWorkout(name === "pause");
  if (name === "skip") nextItem(true);
  if (name === "go" && work.stage === "rest") beginItem();
  if (name === "finish" || name === "pain") finishWorkout(name === "pain");
}

// Занятие с телефона закончилось
export function jobDone(job, session) {
  result = { job: job.id, session };
  const title = session.stopped ? t`Остановились, и это правильно` : session.finished ? t`Готово!` : t`На сегодня хватит`, items = session.items.filter((i) => i.reps || i.misses);
  show("result", null, el("div", { class: "cheer" }, el("div", {}, heading(title)), session.stopped ? null : el("div", { class: "pic win", "aria-hidden": "true" })),
    el("div", { class: "facts" }, el("ul", { class: "results" }, items.map((i) => el("li", {}, el("div", {}, el("strong", {}, EXERCISES[i.exercise].name)), el("b", {}, t`${i.reps} из ${i.target}`)))),
      el("p", { class: "lead" }, t`Результат сохранился на телефоне. Ответь там, болит ли сильнее, чем до занятия.`), button(t`К коду для телефона`, openScreen, "primary")));
}

function news() {
  const work = Workout.active, base = { job: work ? work.job?.id : result?.job, command: lastCommand };
  if (!work) return { ...base, stage: result ? "done" : "idle", result: result && { items: result.session.items, stopped: result.session.stopped, finished: result.session.finished } };
  if (work.stage === "loading") return { ...base, stage: "wait" };
  const item = work.plan[work.index], { coach } = work, about = { ...base, exercise: item.exercise, leg: item.leg, target: item.reps, ...work.words };
  if (work.stage === "rest") return { ...about, stage: "rest", left: Math.max(0, Math.ceil(work.restLeft)) };
  return { ...about, reps: coach.repsDone, stage: work.paused ? "pause" : $("play").dataset.part };
}

// Вызывается на каждом кадре. Изменилось: говорим сразу, иначе повторяем два раза в секунду на случай, если сообщение потерялось
export function tellPhone(now) {
  if (Phone.silent(now) || now - lastSent < 100) return;
  const fresh = news(), key = JSON.stringify(fresh);
  if (key === lastNews && now - lastSent < 500) return;
  lastNews = key; lastSent = now; Phone.link.say({ at: Math.round(now), ...fresh });
}
