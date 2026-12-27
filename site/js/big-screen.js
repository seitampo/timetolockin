// Большой экран, которым управляет телефон. Меню на нём нет: он показывает код, ждёт занятие, ведёт его и рассказывает телефону, что происходит.
// Игры и тренер занимают много памяти, поэтому на телевизоре они загружаются, только когда к нему подключился телефон.
import { LANG, speak, t } from "./i18n.js";
import { $, HANDHELD, Look, TV, button, el, go, heading, logo, page, panel, show } from "./dom.js";
import { EXERCISES } from "./exercises.js";
import { Store } from "./storage.js";
import { isSecret, newSecret } from "./link.js";
import { readCommand, readHi, readJob } from "./remote.js";
import { Oops, Phone, Workout } from "./stage.js";
import { codeFor, drawNear, openCode } from "./screens/code.js";

const REST = 20000;                                                            // мс: сколько показываем итог, прежде чем вернуться к коду
let result = null, lastCommand = null, lastNews = "", lastSent = 0;          // result: { job, session }, чем закончилось последнее занятие
let ask = false, coming = null, near = null;                                   // ask: телефон просит тайну экрана. coming: занятие, которое сейчас загружаем. near: что написано про телефон под кодом
const owner = () => (TV ? null : Store.player);                                // хозяин этого экрана со своим меню. У телевизора его нет

// ---------- тайна экрана: по ней знакомый телефон находит его сам (link.js) ----------
const KEY = "vzlet-door", door = { secret: null, paired: false };              // paired: хотя бы один телефон её уже получил
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(door)); } catch { /* память браузера закрыта: каждый раз по коду */ } };
if (!HANDHELD) {
  try { const saved = JSON.parse(localStorage.getItem(KEY)); if (isSecret(saved?.secret)) Object.assign(door, { secret: saved.secret, paired: saved.paired === true }); } catch { /* испорченная запись: знакомимся заново */ }
  if (!door.secret) { door.secret = newSecret(); keep(); }
  Phone.link.secret = door.secret; Phone.link.locked = () => Boolean(Workout.active) && !Phone.silent();
}
// Знакомый телефон может прийти, когда на экране обычное меню, поэтому ждём его сразу
export const knowsPhone = () => door.paired;
export const waitPhone = () => { if (door.paired) Phone.link.open().catch(() => {}); };
// Отключаем телефон с экрана: с новой тайной он сам больше не подключится
function forget() { Phone.link.dismiss(); Object.assign(door, { secret: newSecret(), paired: false }); keep(); setTimeout(() => location.reload(), 1500); }

// Экран с кодом. На телевизоре он открыт всё время, пока нет занятия
export function openScreen() {
  if (owner()) { Look.now = null; speak(); } else Look.now ??= "game";         // хозяину этого экрана возвращаем его язык
  const place = openCode(TV ? null : go.home); near = null;
  Phone.link.open().then(() => { if (place.isConnected) place.replaceChildren(...codeFor(Phone.link, { menu: true })); }, () => {
    if (place.isConnected) page(t`Код не получился`, { back: TV ? null : go.home }, panel(el("p", { class: "lead" }, t`Для связи с телефоном нужен интернет. Проверь его и попробуй ещё раз.`), button(t`Попробовать ещё раз`, openScreen, "primary")));
  });
}

// Телефон в меню говорит только свой язык. Кто занимается и что в его дневнике, экрану знать незачем
Phone.onhi = (raw) => {
  const hi = readHi(raw); if (!hi) return;
  if (hi.leave) { Phone.lastHeard = -Infinity; return; }
  ask = hi.ask; if (!door.paired) { door.paired = true; keep(); }
  load().catch(() => {});                                                      // скоро занятие: код игр скачиваем заранее, картинки ещё нет
  if (owner() || Workout.active || !hi.lang || hi.lang === LANG) return;
  speak(hi.lang, true); if ($("near")) openScreen();
};

// ---------- занятие ----------
let play = null;                                                               // workout.js, когда загрузится
const load = () => Promise.all([import("./workout.js"), import("./controls.js")]).then(([workout]) => { play = workout; });

Phone.onpacket = (packet) => {
  const command = packet.command && readCommand(packet.command), job = packet.job && readJob(packet.job), work = Workout.active;
  if (command && command.id !== lastCommand) { lastCommand = command.id; run(command.name); }
  // Новое занятие берём, если экран свободен или показывает прошлое занятие с телефона. Своё занятие на ноутбуке телефон не прерывает
  if (job && job.id !== result?.job && job.id !== work?.job?.id && job.id !== coming && (!work || work.job)) begin(job);
};
async function begin(job) {
  coming = job.id;
  if (Workout.active) { Workout.active.source.stop(); Workout.active = null; }
  result = null; Look.now = job.view === "show" ? "serious" : "game"; speak(job.lang || LANG, !owner());
  if (!play) {
    show("connect", null, el("div", { class: "scene" }), el("div", { class: "side tell" }, logo(), heading(t`Загружаю занятие`), el("p", { class: "lead" }, t`Поставь телефон так, чтобы он тебя видел.`)));
    try { await load(); } catch { setTimeout(() => location.reload(), 3000); return; }                                  // интернет пропал: откроемся заново, телефон найдёт нас сам
  }
  if (coming !== job.id) return;                                               // пока грузили, выбрали другое
  coming = null; play.startWorkout({ practice: false, view: job.view, pain: null, job });
}

function run(name) {
  const work = Workout.active;
  if (!work || work.stage === "loading") return;
  if (name === "pause" || name === "resume") play.pauseWorkout(name === "pause");
  if (name === "skip") play.nextItem(true);
  if (name === "go" && work.stage === "rest") play.beginItem();
  if (name === "finish" || name === "pain") play.finishWorkout(name === "pain");
}

// Занятие с телефона закончилось: показываем итог и сами возвращаемся к коду
export function jobDone(job, session) {
  result = { job: job.id, session };
  const title = session.stopped ? t`Остановились, и это правильно` : session.finished ? t`Готово!` : t`На сегодня хватит`, items = session.items.filter((i) => i.reps || i.misses), back = button(t`К коду для телефона`, openScreen, "primary");
  show("result", null, el("div", { class: "cheer" }, el("div", {}, heading(title)), session.stopped ? null : el("div", { class: "pic win", "aria-hidden": "true" })),
    el("div", { class: "facts" }, el("ul", { class: "results" }, items.map((i) => el("li", {}, el("div", {}, el("strong", {}, EXERCISES[i.exercise].name)), el("b", {}, t`${i.reps} из ${i.target}`)))),
      el("p", { class: "lead" }, t`Результат сохранился на телефоне. Ответь там, болит ли сильнее, чем до занятия.`), back));
  setTimeout(() => { if (back.isConnected) openScreen(); }, REST);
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
  const here = !Phone.away(now); if ($("near") && here !== near) { near = here; drawNear($("near"), here, forget); }
  if (!here || now - lastSent < 100) return;
  const fresh = { ...news(), pair: ask ? door.secret : undefined, pic: Phone.blind || undefined, oops: Oops.last ?? undefined }, key = JSON.stringify(fresh);
  if (key === lastNews && now - lastSent < (Workout.active ? 500 : 1000)) return;
  lastNews = key; lastSent = now; Phone.link.say({ at: Math.round(now), ...fresh });
}
// То же самое вместе с занятием: для телевизора, где больше ничего нет
export function screenFrame(dt, now) { play?.workoutFrame(dt, now); tellPhone(now); }
