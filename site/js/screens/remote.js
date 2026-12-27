// Занятие на большом экране, которым управляет этот телефон. Телефон снимает, показывает счёт и кнопки, а потом записывает результат в свой дневник.
// Экран занятия #play тот же, что и без телевизора, только вместо игры крупный счёт.
import { t } from "../i18n.js";
import { CAMERA_ERRORS } from "../problems.js";
import { BODIES } from "../bodies.js";
import { AREAS, EXERCISES, sideName } from "../exercises.js";
import { Dates, Store, failsIn, levelOf, repsIn, sessionPoints, todayPlan, totalPoints, trainedArea } from "../storage.js";
import { Outfit } from "../../new/wear.js";
import { packCommand, packJob, readNews } from "../remote.js";
import { Pair } from "../pair.js";
import { Shooter } from "../shooter.js";
import { $, el, go, page, panel, show } from "../dom.js";
import { Camera, drawChecks, restPage, setText, showPause } from "../workout.js";
import { openResult } from "./session.js";

export const Remote = { active: null };            // { shooter, job, pain, started, news, clock, resting }

export async function openRemote({ view, pain, only = null }) {
  const player = Store.player, area = only ? EXERCISES[only].area : player.area, items = todayPlan(player, pain, area).filter((i) => !only || i.exercise === only);
  Outfit.player = player;
  const bar = el("i"), kind = BODIES[EXERCISES[AREAS[area].order[0]].body].kind, job = packJob({ view, items, look: Outfit.now, level: levelOf(totalPoints(player)).level });
  const remote = Remote.active = { job, pain, started: new Date(), news: null, clock: null, area };
  const shooter = remote.shooter = new Shooter(Camera, $("preview"), { onchange: draw, onnews: hear, onfail: failed });
  shooter.extra = { job };
  page(t`Включаю камеру`, { back: leave }, panel(el("p", { class: "lead" }, t`Разреши доступ, если браузер спросит.`), el("div", { class: "loading" }, bar), el("p", { class: "small" }, t`В первый раз скачивается модель, которая находит ${kind === "hand" ? t`пальцы` : t`тело`} на картинке, около 23 МБ. Видео не записывается.`)));
  try { await shooter.start(Pair, kind, (share) => { bar.style.width = `${share * 100}%`; }); } catch (error) { if (Remote.active === remote) failed(error); return; }
  if (Remote.active !== remote) { shooter.stop(); return; }
  draw();
}

function failed(error) {
  leave(); page(t`Камера не включилась`, { back: go.home }, panel(el("p", { class: "lead" }, CAMERA_ERRORS[error.name] || t`Что-то пошло не так: ${error.message || error}`)));
}
function leave() { const remote = Remote.active; Remote.active = null; remote?.shooter.stop(); showPause(false); go.home(); }

// Нажатая кнопка едет с каждым кадром, пока экран не ответит, что получил
export function press(name) {
  const { shooter, news, job } = Remote.active;
  if (name === "finish" && (!shooter.connected || news?.job !== job.id)) return leave();             // экран пропал или занят: отвечать некому
  shooter.extra.command = packCommand(name);
}

function hear(raw) {
  const remote = Remote.active, news = readNews(raw);
  if (!remote || !news || news.at < remote.news?.at) return;               // сеть может переставить сообщения местами
  remote.news = news;
  const { extra } = remote.shooter;
  if (extra.command && news.command === extra.command[0]) delete extra.command;
  if (news.job !== remote.job.id) return draw();                           // экран ещё не взял наше занятие или занят своим
  delete extra.job;
  if (news.stage === "done" && news.result) return done(news.result);
  draw();
}

// Результат пришёл: записываем в дневник этого телефона
function done({ items, stopped, finished }) {
  const { shooter, started, pain, job, area } = Remote.active, player = Store.player;
  Remote.active = null; shooter.stop(); showPause(false);
  const session = { day: Dates.key(started), time: started.toTimeString().slice(0, 5), view: job.view, painBefore: pain, painAfter: null, stopped, points: 0, items };
  if (!items.length) return go.home();
  if (repsIn(session) + failsIn(session) > 0) { session.points = sessionPoints(items, finished, trainedArea(player, session.day, area)); player.sessions.push(session); Store.save(); }
  openResult(session, { practice: false, finished, notice: null });
}

function draw() {
  const { shooter, news, job } = Remote.active, mine = news?.job === job.id, stage = !shooter.connected || !mine || news.stage === "idle" || news.stage === "done" ? "wait" : news.stage;
  if (stage === "rest") {
    if (!Remote.active.clock) { showPause(false); Remote.active.clock = restPage(news.exercise, news.note, news.left, { ongo: () => press("go"), onfinish: () => press("finish"), onpain: () => press("pain") }); }
    if (Remote.active.clock.textContent !== String(news.left)) Remote.active.clock.textContent = news.left;
    return;
  }
  Remote.active.clock = null;
  if (document.body.dataset.screen !== "play") show("play", null);
  const play = $("play"), working = stage === "work" || stage === "pause";
  play.className = ""; play.dataset.look = "remote"; play.dataset.part = working ? "work" : "prep"; showPause(stage === "pause");
  setText("exName", mine && news.exercise ? `${EXERCISES[news.exercise].name}${EXERCISES[news.exercise].oneSide ? `, ${sideName(news.exercise, news.leg)}` : ""}` : "");
  if (working) {
    setText("reps", news.reps, $("reps").firstChild); setText("reps", t` из ${news.target}`, $("reps").lastChild); setText("failed", "");
    if ($("bars").children.length !== news.target) $("bars").replaceChildren(...Array.from({ length: news.target }, () => el("i")));
    [...$("bars").children].forEach((bar, i) => bar.classList.toggle("on", i < news.reps));
  }
  const words = !shooter.connected ? [t`Ищу большой экран`, t`Проверь интернет и что на экране открыт код`] : shooter.loading ? [t`Загружаю модель`, t`Подожди несколько секунд`] : news && !mine && !["idle", "done"].includes(news.stage) ? [t`Экран занят`, t`На нём уже идёт другое занятие. Закончи его там`]
    : stage === "wait" ? [t`Экран подключён`, t`Сейчас начнём`] : [news.title, news.note];
  setText("hint", words[0]); $("hint").className = words[0].length > 18 ? "long" : ""; setText("note", words[1]); $("prompt").className = working ? news.tone : ""; drawChecks(stage === "prep" ? news.checks : []);
}

export function remoteFrame(now) { Remote.active?.shooter.tick(now); }
export async function flipCamera() { $("flip").disabled = true; try { await Remote.active.shooter.flip(); } catch (error) { failed(error); } $("flip").disabled = false; }
