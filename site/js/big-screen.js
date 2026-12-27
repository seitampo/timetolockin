// Ноутбук или телевизор, которым управляет телефон: ждёт занятие, выполняет нажатия с телефона и рассказывает ему, что происходит.
// Ещё экран показывает меню человека с телефона: копия его дня лежит в Store.guest, поэтому обычные экраны рисуют её сами. Поменяли что-то здесь: просим телефон сохранить (who.js).
import { LANG, speak, t } from "./i18n.js";
import { $, HANDHELD, Look, button, choice, el, go, heading, icon, logo, page, panel, show, wardrobe } from "./dom.js";
import { EXERCISES } from "./exercises.js";
import { Dates, Store } from "./storage.js";
import { Outfit } from "../new/wear.js";
import { isSecret, newSecret } from "./link.js";
import { readCommand, readJob } from "./remote.js";
import { packWish, readHi } from "./who.js";
import { Oops, Phone, Workout, beginItem, finishWorkout, nextItem, pauseWorkout, startWorkout } from "./workout.js";
import { openConnect } from "./screens/connect.js";
import { heroScene } from "./screens/hero.js";

let result = null, lastCommand = null, lastNews = "", lastSent = 0;          // result: { job, session }, чем закончилось последнее занятие
let guest = { me: null, seen: null, visit: -1, ask: false, agreed: "" }, wish = null, begin = null;      // guest: телефон на связи и что из его данных мы уже показали. wish и begin ждут ответа телефона

// ---------- тайна экрана: по ней знакомый телефон находит его сам (link.js) ----------
const KEY = "vzlet-door", MENU = ["home", "program", "wardrobe", "progress"], FORGET = 30 * 60000, FORGET_OWN = 5 * 60000;     // мс без телефона, после которых убираем чужое меню. На ноутбуке, где есть свой человек, раньше
const door = { secret: null, paired: false };                                  // paired: хотя бы один телефон её уже получил
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(door)); } catch { /* память браузера закрыта: каждый раз по коду */ } };
if (!HANDHELD) {
  try { const saved = JSON.parse(localStorage.getItem(KEY)); if (isSecret(saved?.secret)) Object.assign(door, { secret: saved.secret, paired: saved.paired === true }); } catch { /* испорченная запись: знакомимся заново */ }
  if (!door.secret) { door.secret = newSecret(); keep(); }
  Phone.link.secret = door.secret; Phone.link.locked = () => Boolean(Workout.active) && !Phone.silent();
  Store.onsave = Outfit.onguest = ask;
}
// Знакомый телефон может прийти, когда на экране обычное меню, поэтому ждём его сразу
export const knowsPhone = () => door.paired;
export const waitPhone = () => { if (door.paired) Phone.link.open().catch(() => {}); };

// Экран с кодом для телефона. На телевизоре открывается сразу. Вид занятия дальше зависит от режима того, кто пришёл с телефоном
export function openScreen() {
  Look.now = null; if (Store.player) speak();                                 // хозяину этого экрана возвращаем его язык
  const ready = openConnect(Phone.link, go.home, { menu: true, known: door.paired });
  Phone.link.open().then(() => { if (document.body.dataset.screen === "connect") ready(); }, () => {
    if (document.body.dataset.screen === "connect") page(t`Код не получился`, { back: go.home }, panel(el("p", { class: "lead" }, t`Для связи с телефоном нужен интернет. Проверь его и попробуй ещё раз.`), button(t`Попробовать ещё раз`, openScreen, "primary")));
  });
}

// ---------- меню с телефона ----------
Phone.onhi = (raw) => {
  const hi = readHi(raw), { screen } = document.body.dataset;
  if (!hi) return;
  if (hi.leave) { if (Phone.link.guest === guest.me) forget(); return; }
  if (Phone.link.guest !== guest.me) { guest = { me: Phone.link.guest, seen: null, visit: -1, ask: false, agreed: "" }; wish = begin = null; }
  guest.ask = hi.ask;
  if (wish && hi.did.includes(wish[0])) wish = null;
  if (begin && hi.did.includes(begin[0])) begin = null;
  if (Workout.active || (Store.player && !Store.guest && !["home", "connect"].includes(screen))) return;       // хозяин ноутбука чем-то занят: не перебиваем
  const known = guest.seen !== null; let fresh = false;
  if (hi.who && hi.rev !== guest.seen && !wish) { guest.seen = hi.rev; fresh = take(hi.who); }
  if (guest.seen === null) return;
  if (!known || hi.visit !== guest.visit) { guest.visit = hi.visit; follow(hi.page); }
  else if (fresh) { if (!Store.guest) follow("home"); else if (MENU.includes(screen)) go.redraw(); }
};

// Показываем человека с телефона. Возвращает true, если что-то изменилось
function take({ player, today, lang }) {
  const picture = () => JSON.stringify([Store.guest, Dates.today, LANG]), before = picture();
  Store.guest = player; Dates.today = today; Look.now = null; Outfit.guest = player?.look ?? null; speak(lang || LANG, !Store.data.players.length);
  guest.agreed = player ? JSON.stringify(packWish(player)) : "";
  if (!door.paired) { door.paired = true; keep(); }
  return before !== picture();
}
// На телефоне открыли страницу: открываем такую же
function follow(name) {
  if (!Store.guest) return look(t`Телефон подключён`, t`Закончи знакомство на нём, и здесь появится твоё меню.`);
  if (MENU.includes(name)) go[name === "wardrobe" && !wardrobe() ? "home" : name]();
  else if (name === "pain") askPain();
  else if (name === "camera") { if (document.body.dataset.screen !== "result") look(t`Телефон включает камеру`, t`Поставь его так, чтобы он тебя видел. Занятие появится здесь само.`); }
  else if (!MENU.includes(document.body.dataset.screen)) go.home();
}
function look(title, words) {
  show("connect", null, heroScene("call"), el("div", { class: "side tell" }, el("div", { class: "row spread" }, logo(), Store.guest ? button([icon("left"), t`Назад`], () => { begin = null; go.home(); }, "back") : null), heading(title), el("p", { class: "lead" }, words)));
}
// Про боль спрашивает телефон: экран видят все, кто в комнате
const askPain = () => look(t`Посмотри на телефон`, t`Ответь там, болит ли сейчас. Потом телефон включит камеру, а занятие появится здесь.`);
export function beginOnPhone({ only = null }) { begin = [Date.now(), only]; lastSent = 0; askPain(); }

// Сохранили программу или переоделись здесь
function ask() {
  if (!Store.guest) return;
  const now = packWish(Store.guest), key = JSON.stringify(now);
  if (key === guest.agreed) return;
  guest.agreed = key; wish = [Date.now(), now]; lastSent = 0;
}

// Телефон отключился: убираем его меню и возвращаем то, что было
function forget() {
  const had = Store.guest || guest.seen !== null;
  Store.guest = Dates.today = Outfit.guest = null; guest = { me: null, seen: null, visit: -1, ask: false, agreed: "" }; wish = begin = null; result = null;
  if (!had) return;
  speak(); if (Store.player) go.home(); else openScreen();
}
export function openGuest() {
  page(t`Настройки`, { back: go.home },
    panel(el("h2", {}, t`Телефон: ${Store.guest.name}`), el("p", {}, t`Дневник и программа лежат на телефоне. Режим и язык меняют там же.`), button(t`Отключить телефон`, () => {
      Phone.link.dismiss(); Object.assign(door, { secret: newSecret(), paired: false }); keep(); Store.guest = null; look(t`Отключаю телефон`, t`Подожди несколько секунд`); setTimeout(() => location.reload(), 1500);     // с новой тайной старый телефон сам больше не подключится
    })),
    panel(el("h2", {}, t`Звук`), el("div", { class: "row" }, choice(t`Звук и голос`, [["on", t`Со звуком`], ["off", t`Без звука`]], Store.data.muted ? "off" : "on", (key) => { Store.data.muted = key === "off"; Store.save(); }))),
    Oops.last ? panel(el("p", { class: "small" }, t`Последняя ошибка игры: ${Oops.last}`)) : null);
}

Phone.onpacket = (packet) => {
  const command = packet.command && readCommand(packet.command), job = packet.job && readJob(packet.job), work = Workout.active;
  if (command && command.id !== lastCommand) { lastCommand = command.id; run(command.name); }
  // Новое занятие берём, если экран свободен или показывает прошлое занятие с телефона. Своё занятие на ноутбуке телефон не прерывает
  if (job && job.id !== result?.job && job.id !== work?.job?.id && (!work || work.job)) {
    if (work) { work.source.stop(); Workout.active = null; }
    result = null; Look.now = job.view === "show" ? "serious" : "game"; speak(job.lang || LANG, !Store.data.players.length); startWorkout({ practice: false, view: job.view, pain: null, job });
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
      el("p", { class: "lead" }, t`Результат сохранился на телефоне. Ответь там, болит ли сильнее, чем до занятия.`), button(Store.guest ? t`В меню` : t`К коду для телефона`, Store.guest ? go.home : openScreen, "primary")));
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
  const away = Phone.away(now); sleepy(away && Boolean(Store.guest) && !Workout.active);
  if (away) { if (Store.guest && !Workout.active && now - Phone.lastHeard > (Store.data.players.length ? FORGET_OWN : FORGET)) forget(); return; }
  if (now - lastSent < 100) return;
  const fresh = { ...news(), seen: guest.seen, pair: guest.ask ? door.secret : undefined, wish: wish ?? undefined, begin: begin ?? undefined, pic: Phone.blind || undefined }, key = JSON.stringify(fresh);
  if (key === lastNews && now - lastSent < (Workout.active ? 500 : 1000)) return;
  lastNews = key; lastSent = now; Phone.link.say({ at: Math.round(now), ...fresh });
}

// Экран телефона погас: меню остаётся, но сохранить изменения и начать занятие без телефона нельзя
let note = null;
function sleepy(on) {
  if (on === Boolean(note)) return;
  note?.remove(); note = on ? el("p", { class: "sleepy", role: "status" }, icon("phone"), t`Телефон уснул. Разблокируй его, чтобы сохранить выбор или начать`) : null;
  if (note) document.body.append(note);
}
