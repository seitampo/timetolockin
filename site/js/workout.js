// Занятие: ведёт человека по упражнениям, связывает камеру, тренера, игру, голос и подсказки на экране.
import { t } from "./i18n.js";
import { CONFIG } from "./config.js";
import { AREAS, EXERCISES, areaOf, sideName, upText } from "./exercises.js";
import { BODIES } from "./bodies.js";
import { Coach } from "./coach.js";
import { BodyCamera } from "./camera.js";
import { CAMERA_ERRORS, HAND_PROBLEMS, PROBLEMS } from "./problems.js";
import { PhoneCamera } from "./phone-camera.js";
import { PracticeBody } from "./practice.js";
import { GAMES, keepOnly } from "./games/index.js";
import { Outfit } from "../new/wear.js";
import { KneeModel } from "./knee-model.js";
import { Sound } from "./voice.js";
import { Dates, Store, failsIn, levelOf, repsIn, sessionPoints, todayPlan, totalPoints, trainedArea } from "./storage.js";
import { $, EMBEDDED, HANDHELD, button, el, go, heading, icon, page, panel, picture, show } from "./dom.js";
import { fit } from "./live.js";
import { MoveFigure } from "./moves.js";
import { Awake } from "./awake.js";
import { openConnect } from "./screens/connect.js";
import { openResult } from "./screens/session.js";

export const Workout = { active: null };
export const Practice = new PracticeBody();
export const Camera = new BodyCamera($("video")), Phone = new PhoneCamera();

// Почему игра сломалась в этом браузере. На телевизоре консоли нет, поэтому последнюю причину показываем в настройках
export const Oops = { get last() { try { return localStorage.getItem("movemo-oops"); } catch { return null; } }, save(error) { try { localStorage.setItem("movemo-oops", String(error).slice(0, 200)); } catch { /* память браузера закрыта */ } } };

const NO_GAME = { ready: false, onEvent() {}, draw() {} };
const TOUCH = matchMedia("(pointer: coarse)").matches;                        // нет клавиатуры: пробу без камеры ведут пальцем

const problemText = (coach, key) => (coach.body.kind === "hand" && HAND_PROBLEMS[key]) || PROBLEMS[key];

// job: занятие выбрали на телефоне (remote.js). Тогда этот экран только показывает, а дневник остаётся на телефоне
export async function startWorkout({ practice, view, pain, only = null, job = null }) {
  const player = Store.player, phone = Boolean(job) || (!practice && !HANDHELD && Store.data.phone), first = job ? job.items[0].exercise : only, area = first ? EXERCISES[first].area : player.area, kind = BODIES[EXERCISES[AREAS[area].order[0]].body].kind, source = practice ? Practice : phone ? Phone : Camera, now = new Date();
  const work = Workout.active = {
    practice, view, source, area, job, level: job ? job.level : levelOf(totalPoints(player)).level, plan: job ? job.items : todayPlan(player, pain, area).filter((i) => !only || i.exercise === only), index: 0, paused: false, coach: null, scene: null, stage: "loading", cue: null, endAt: null,
    session: { day: Dates.key(now), time: now.toTimeString().slice(0, 5), view, painBefore: pain, painAfter: null, stopped: false, points: 0, items: [] },
  };
  Sound.muted = Store.data.muted; Sound.unlock(); Awake.on();
  Outfit.player = player; Outfit.guest = job?.look ?? Store.guest?.look ?? null;                              // занятие с телефона: герой в наряде хозяина телефона
  if (view === "game") work.plan.reduce((before, { exercise }) => before.then(() => GAMES[exercise].fetch?.()), Promise.resolve());   // картинки игр качаем по порядку, пока включается камера
  const bar = el("i");
  const linked = phone && !Phone.silent();                                              // телефон уже на связи с прошлого раза
  if (linked && !(Phone.lastKind === kind)) page(t`Телефон переключается`, { back: stopQuietly }, panel(el("p", { class: "lead" }, kind === "hand" ? t`Он загружает модель, которая видит пальцы, около 8 МБ.` : t`Он загружает модель, которая видит всё тело, около 9 МБ.`), el("p", { class: "small" }, t`Если долго ничего не происходит, посмотри на экран телефона.`)));
  if (phone && !linked) { const ready = openConnect(Phone.link, stopQuietly, { kind }); Phone.link.open().then(() => { if (Workout.active === work) ready(); }, () => {}); }
  else if (!practice && !phone) page(t`Включаю камеру`, { back: stopQuietly }, panel(el("p", { class: "lead" }, t`Разреши доступ, если браузер спросит. ${kind === "hand" ? t`Сядь так, чтобы до камеры было примерно полметра.` : t`Поставь ${HANDHELD ? t`телефон` : t`ноутбук`} на стол или стул в двух-трёх шагах от себя.`}`), el("div", { class: "loading" }, bar), el("p", { class: "small" }, t`В первый раз скачивается модель, которая находит ${kind === "hand" ? t`пальцы` : t`тело`} на картинке, около 23 МБ. Видео не записывается.`)));
  try { await source.start((share) => { bar.style.width = `${share * 100}%`; }, kind); }
  catch (error) {
    if (Workout.active !== work) return;
    source.stop(); Workout.active = null;
    page(phone ? t`Телефон не подключился` : t`Камера не включилась`, { back: go.home }, panel(el("p", { class: "lead" }, EMBEDDED ? t`В окне просмотра камера не работает. Скачай файл и открой его двойным щелчком в Chrome.` : phone ? t`Не получилось связаться с телефоном. Для этого нужен интернет и на телефоне, и здесь.` : CAMERA_ERRORS[error.name] || t`Что-то пошло не так: ${error.message || error}`),
      el("div", { class: "row" }, EMBEDDED ? null : button(t`Попробовать ещё раз`, () => startWorkout({ practice, view, pain, only }), "primary"),
        HANDHELD ? null : button(phone ? t`Снимать ноутбуком` : t`Снимать телефоном`, () => { Store.data.phone = !phone; Store.save(); startWorkout({ practice, view, pain, only }); }), button(t`Посмотреть без камеры`, () => startWorkout({ practice: true, view, pain: null, only })))));
    return;
  }
  if (Workout.active !== work) { if (!Workout.active) source.stop(); return; }         // нажали «Назад», пока грузилось
  beginItem();
}

export function beginItem() {
  const work = Workout.active, item = work.plan[work.index], ex = EXERCISES[item.exercise];
  work.coach = new Coach(ex, item, CONFIG, KneeModel);
  if (work.practice) work.source.use(item.exercise, item.leg);
  keepOnly(work.view === "game" ? item.exercise : null);
  work.scene = work.view === "game" ? new GAMES[item.exercise](work.level) : NO_GAME;
  work.figure = $("move") ? new MoveFigure($("move"), item.exercise) : null;
  if ($("bars")) $("bars").replaceChildren(...Array.from({ length: item.reps }, () => el("i")));
  Object.assign(work, { broken: 0, stage: "play", paused: false, cue: null, endAt: null, problemSaid: 0, advised: {} });
  $("exName").textContent = `${ex.name}${ex.oneSide ? `, ${sideName(ex.id, item.leg)}` : ""}`;
  $("play").className = item.exercise; showMute();
  show("play", null);
  Sound.say(`${ex.name}. ${ex.place}.`, true);
}

// Вызывается на каждом кадре экрана из main.js
export function workoutFrame(dt, now) {
  const work = Workout.active;
  if (!work || work.stage === "loading") return;
  const { coach, source } = work;
  if (source.lost) return finishWorkout(false, source === Phone ? t`Связь с телефоном пропала, поэтому занятие закончилось раньше. То, что уже сделано, сохранено.` : t`Камера отключилась, поэтому занятие закончилось раньше. То, что уже сделано, сохранено.`);
  if (work.stage === "rest") { source.detect(now); restFrame(dt); return; }
  if (work.practice) source.part = coach.part;
  if (source.detect(now, CONFIG.detect.maxFps)) {                      // на паузе тренер как будто никого не видит, поэтому счёт стоит
    for (const event of coach.update(source.time / 1000, work.paused ? null : source.points, source.width, source.height, source.hand)) {
      work.scene.onEvent(event); onCoachEvent(event);
    }
    drawPreview();
  }
  // Пока человек встаёт в кадр, большая картинка с камеры. Пробный повтор и режим «Без игры» ведёт нарисованный человек, остальное рисует игра.
  // Если её картинки ещё не скачались, занятие не ждёт: повторы идут с нарисованным человеком, а игра появится, когда будет готова
  $("play").dataset.part = ["setup", "still"].includes(coach.phase) ? "prep" : "work"; $("play").dataset.look = work.view === "game" && work.scene.ready !== false && coach.phase !== "trial" ? "game" : "show";
  if (work.figure) work.figure.follow(work.paused ? 0 : dt, coach);
  const area = fit($("scene"), work.scene.ratio);
  if (area) try { work.scene.draw(area.ctx, area.w, area.h, work.paused ? 0 : dt, coach); work.broken = 0; } catch (error) { console.error(error); $("scene").width = 0; work.scene.mend?.(++work.broken); if (work.broken > 5) { work.scene = NO_GAME; Oops.save(error); } }   // один кадр не нарисовался: чистим холст, и игра идёт дальше. Не рисуется совсем: это упражнение доведёт нарисованный человек, а в следующем игра снова будет
  updateHud(now);
  if (work.endAt !== null && now > work.endAt) nextItem(false);
}
const preparing = (coach) => ["setup", "still", "trial"].includes(coach.phase);

// ---------- что говорит тренер ----------
function cue(text, note, tone, seconds, say = true) {
  Workout.active.cue = { text, note, tone, until: performance.now() + seconds * 1000 };
  if (say) Sound.say(text, true);
}

function onCoachEvent(event) {
  const work = Workout.active, { coach } = work, ex = coach.exercise, { type } = event;
  if (type === "still") Sound.say(t`Вижу. Замри на секунду`, true);
  if (type === "calibrated") { Sound.play("ready"); Sound.say(ex.trial, true); }
  if (type === "trialDone") { Sound.play("hit"); cue(t`Запомнил!`, ex.down, "good", 1.8, false); Sound.say(t`Запомнил. ${ex.down}`, true); }
  if (type === "ready") { cue(t`Начали!`, upText(ex, coach.part), "good", 1.4, false); Sound.say(t`Начали. ${upText(ex, coach.part)}`, true); }
  if (type === "zone") Sound.play(ex.parts ? "finger" : "zone", coach.part);
  if (type === "second") Sound.play("tick", coach.holdSeconds - event.left);
  if (type === "hit") { Sound.play("hit"); if (coach.repsDone < 2) Sound.say(ex.down, true); }
  if (type === "fail") failed(event, ex);
  if (type === "again") cue(t`Ещё раз`, upText(ex, coach.part), "", 1.6);
  if (type === "advice" && !(performance.now() - work.advised[event.key] < 20000)) { work.advised[event.key] = performance.now(); cue(ex.errors[event.key].say, event.late ? t`Это совет, повтор засчитан` : t`Это совет, повтор засчитается`, "warn", 2.4); }
  if (type === "miss") cue(event.reason === "short" ? ex.short : t`Держи чуть дольше`, t`Этот раз не считаем, попробуй ещё`, "warn", 2.2);
  if (type === "easier") cue(t`Сделал цель полегче`, t`Двигайся, как удобно`, "good", 2.4);
  if (type === "rep") {
    Sound.play("good");
    if (coach.phase === "done") return;
    if (ex.parts) { Sound.say(upText(ex, coach.part), true); return; }                     // важнее сказать, какой палец следующий
    Sound.say(event.count === Math.ceil(coach.targetReps / 2) && coach.targetReps > 4 ? t`${event.count}. Половина!` : event.count === coach.targetReps - 1 ? t`Последний` : String(event.count));
  }
  if (type === "done") {
    if (coach.enough) { cue(t`На это упражнение хватит`, t`Попыток было много, ${areaOf(ex.id).tired}`, "good", 5); work.endAt = performance.now() + 3600; return; }
    Sound.play("win"); cue(t`Готово!`, "", "good", 5, false); Sound.say(t`Готово, молодец`, true); work.endAt = performance.now() + (work.scene.finale ?? 2600);
  }
}

// Ошибка: повтор не засчитан. Красная полоса висит, пока человек не вернётся в начало
function failed({ key, late }, ex) {
  const text = ex[key] || ex.errors[key].say;
  Sound.play("fail"); cue(text, late ? t`Повтор не засчитан, попробуй ещё раз` : t`Повтор не засчитан. ${ex.back}`, "bad", late ? 2.6 : 60, false);
  Sound.say(t`${text}. Не считаю`, true);
}

function updateHud(now) {
  const work = Workout.active, { coach } = work, ex = coach.exercise, getReady = preparing(coach);
  const silent = work.source === Phone && Phone.silent();
  let title, note = "", tone = "";
  setText("reps", coach.repsDone, $("reps").firstChild); setText("reps", t` из ${coach.targetReps}`, $("reps").lastChild);
  setText("failed", coach.failedCount ? t`С ошибкой: ${coach.failedCount}` : "");
  if ($("bars")) [...$("bars").children].forEach((bar, i) => bar.classList.toggle("on", i < coach.repsDone));

  if (work.cue && work.cue.until < now) work.cue = null;
  if (work.paused) { title = t`Пауза`; note = t`Вернись в исходное положение и нажми «Продолжить»`; }
  else if (coach.phase !== "done" && coach.problem && (!getReady || coach.phase === "trial" || silent || coach.wrongHand)) {
    [title, note] = problemText(coach, silent ? "silent" : coach.problem); tone = "warn";
    if (now - work.problemSaid > 8000) { work.problemSaid = now; Sound.say(title); }
  } else if (getReady) {
    title = coach.phase === "setup" ? ex.place : coach.phase === "still" ? t`Замри на секунду` : ex.trial;
    note = coach.phase === "setup" ? ex.placeMore : coach.phase === "still" ? t`Запоминаю исходное положение` : work.practice ? (TOUCH ? t`Держи палец на картинке, чтобы двигаться. Два пальца показывают ошибку` : t`Держи пробел, чтобы двигаться. Клавиша E (У) показывает ошибку`) : t`Так я узнаю, как удобно тебе. Тянуть через боль не нужно`;
    if (coach.phase === "setup" && coach.problem && now - work.problemSaid > 9000) { if (work.problemSaid) Sound.say(problemText(coach, coach.problem)[0]); work.problemSaid = now; }
  } else if (work.cue) ({ text: title, note, tone } = work.cue);
  else if (coach.step === "hold") { title = t`${ex.hold} ${Math.ceil(coach.holdSeconds - coach.holdTime)} с`; tone = "good"; }
  else title = coach.step === "back" ? ex.down : upText(ex, coach.part);
  if (!note && work.practice) note = TOUCH ? t`Палец на картинке двигает, два пальца показывают ошибку` : t`Пробел двигает, E (У) показывает ошибку`;
  else if (!note && coach.repsDone === 0 && $("play").dataset.look === "game") note = work.scene.story ?? ex.story;
  if ($("hint").textContent !== title) {
    const seconds = coach.step === "hold" && tone === "good" && title.match(/^(.+) (\d+ \S+)$/);           // «Держи 2 с»: секунды другим цветом
    if (seconds) $("hint").replaceChildren(`${seconds[1]} `, el("b", {}, seconds[2])); else $("hint").textContent = title;
    $("hint").className = title.length > 18 ? "long" : "";
  }
  setText("note", note); $("prompt").className = tone;
  fitHint();

  const checks = getReady && coach.phase !== "trial" ? coach.checks : [];
  work.words = { title, note, tone, checks };                                              // то же самое увидит телефон, если он управляет занятием
  drawChecks(checks);
}
// Без игры подсказка стоит над счётом, а на телефоне над человеком. Длинная не помещается, особенно на английском: уменьшаем буквы, пока не встанет
let fitted = "";
function fitHint() {
  const { look, part } = $("play").dataset, hint = $("hint"), key = [look, part, hint.textContent, $("note").textContent, $("failed").textContent, innerWidth, innerHeight, document.fonts.status].join("|");
  if (key === fitted) return;
  fitted = key; hint.style.fontSize = "";
  if (look !== "show" || part !== "work") return;
  const below = $(innerWidth <= 700 ? "move" : "score").getBoundingClientRect().top - 20, words = hint.parentNode;
  for (let size = parseFloat(getComputedStyle(hint).fontSize); size > 18 && words.getBoundingClientRect().bottom > below; size -= 2) hint.style.fontSize = `${size - 2}px`;
}
export function drawChecks(checks) {
  const key = checks.map((c) => `${c.ok}${c.text}`).join();
  if ($("checks").dataset.key !== key) { $("checks").dataset.key = key; $("checks").replaceChildren(...checks.map((c) => el("li", { class: c.ok ? "ok" : "" }, c.text))); }
}
export function setText(id, text, node = $(id)) { if (node.textContent !== String(text)) node.textContent = text; }    // иначе экранный диктор читал бы каждый кадр

// Картинка с камеры и линии поверх неё. Место ошибки подсвечено
function drawPreview() {
  const { source, coach } = Workout.active, preview = $("preview"), ctx = preview.getContext("2d"), w = source.width, h = source.height;
  if (!w) return;
  if (preview.width !== w || preview.height !== h) { preview.width = w; preview.height = h; }
  ctx.save(); ctx.translate(w, 0); ctx.scale(-1, 1);                                        // как в зеркале
  if (source.video) ctx.drawImage(source.video, 0, 0, w, h); else { ctx.fillStyle = "#141a44"; ctx.fillRect(0, 0, w, h); }
  if (source.points && coach.joints) {
    const { bones } = coach.body, j = coach.joints, wrong = coach.liveError || coach.mistake, error = wrong && coach.exercise.errors[wrong], bad = error ? error.parts : [];
    ctx.lineCap = "round"; ctx.lineWidth = w / 60;
    for (const [a, b] of bones) {
      ctx.strokeStyle = bad.includes(a) && bad.includes(b) ? "#ff4a2e" : coach.problem ? "#ffffff" : coach.step === "hold" ? "#ffc21a" : "#c8f31d";
      ctx.beginPath(); ctx.moveTo(j[a].x, j[a].y); ctx.lineTo(j[b].x, j[b].y); ctx.stroke();
    }
    ctx.fillStyle = "#fff"; for (const name of new Set(bones.flat())) { ctx.beginPath(); ctx.arc(j[name].x, j[name].y, w / 80, 0, 7); ctx.fill(); }
  }
  ctx.restore();
  if (!source.video && source.points) {                                                     // телефон на связи через сервер: видео туда не отправляем. Говорим словами, что камера работает
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `600 ${w / 15}px "Golos Text", system-ui, sans-serif`;
    [t`Видео нет, но камера`, t`тебя видит`].forEach((line, i) => ctx.fillText(line, w / 2, h - w * (0.15 - i * 0.085)));
  }
  preview.classList.toggle("bad", Boolean(coach.problem || coach.mistake));
}

// ---------- переходы ----------
function endItem(skipped) {
  const work = Workout.active, { coach } = work, item = work.plan[work.index];
  work.session.items.push({ exercise: item.exercise, leg: item.leg, target: item.reps, reps: coach.repsDone, misses: coach.misses, best: coach.bestAngle, errors: { ...coach.failed }, skipped });
  work.coach = null;
}

export function pauseWorkout(on) {
  const work = Workout.active;
  if (!work || work.stage !== "play" || work.coach.phase === "done" || work.paused === on) return;
  work.paused = on; work.cue = null; work.problemSaid = performance.now(); Sound.hush(); showPause(on);
}
export function showPause(on) { if (!$("paused")) return; $("paused").hidden = !on; if (on) $("resume").focus(); }

export function nextItem(skipped) {
  const work = Workout.active;
  if (!work || work.stage !== "play") return;
  if (work.coach) endItem(skipped);
  work.index += 1;
  if (work.index >= work.plan.length) return finishWorkout(false);
  const next = work.plan[work.index], ex = EXERCISES[next.exercise], same = work.plan[work.index - 1].exercise === next.exercise;
  if (work.view === "game") { keepOnly(next.exercise); GAMES[next.exercise].load?.(); }      // пока человек отдыхает, готовим следующую игру
  work.stage = "rest"; work.restLeft = CONFIG.restSeconds; showPause(false);
  work.words = { title: t`Отдохни`, note: same ? t`Дальше то же самое, ${sideName(next.exercise, next.leg)}.` : t`Дальше: ${ex.name.toLowerCase()}. ${ex.place}. ${ex.placeMore}`, tone: "", checks: [] };
  work.clock = restPage(next.exercise, work.words.note, CONFIG.restSeconds, { ongo: beginItem, onfinish: () => finishWorkout(false), onpain: () => finishWorkout(true) });
  Sound.say(same ? t`Отдохни. Дальше ${sideName(next.exercise, next.leg)}` : t`Отдохни. Дальше ${ex.name}`, true);
}

// Отдых. Тот же экран видит телефон, когда занятие идёт на большом экране. Возвращает часы
export function restPage(exercise, next, left, { ongo, onfinish, onpain }) {
  const clock = el("div", { class: "clock", role: "timer" }, String(left));
  show("page", null, el("div", { class: "split rest" },
    el("div", { class: "words" }, heading(t`Отдохни`), clock, el("p", { class: "lead" }, next),
      button(t`Продолжить сейчас`, ongo, "primary"), el("div", { class: "row" }, button(t`Закончить`, onfinish), button(t`Больно, стоп`, onpain, "danger"))),
    el("div", { class: "next" }, picture(exercise))));
  return clock;
}

function restFrame(dt) {
  const work = Workout.active; work.restLeft -= dt;
  const left = String(Math.max(0, Math.ceil(work.restLeft)));
  if (work.clock.textContent !== left) work.clock.textContent = left;
  if (work.restLeft <= 0) beginItem();
}

export function finishWorkout(stoppedByPain, notice = null) {
  const work = Workout.active; if (!work) return;
  if (work.coach) endItem(true);
  const { session, practice } = work, player = Store.player, finished = session.items.length === work.plan.length && session.items.every((i) => i.reps >= i.target);
  closeWorkout();
  session.stopped = stoppedByPain;
  if (work.job) return go.jobDone(work.job, { ...session, finished });                       // дневник на телефоне, он и запишет
  if (!practice && repsIn(session) + failsIn(session) > 0) {
    session.points = sessionPoints(session.items, finished, trainedArea(player, session.day, work.area));
    player.sessions.push(session); Store.save();                                              // сохраняем сразу: ответ про боль допишется позже
  }
  openResult(session, { practice, finished, notice });
}

function closeWorkout() { const work = Workout.active; if (work) work.source.stop(); Workout.active = null; Outfit.guest = Store.guest?.look ?? null; keepOnly(null); Sound.hush(); Awake.off(); showPause(false); }
export function stopQuietly() { closeWorkout(); go.home(); }

export function showMute() {
  const text = Sound.muted ? t`Включить звук` : t`Без звука`;
  if ($("move")) { $("mute").replaceChildren(icon(Sound.muted ? "mute" : "sound")); $("mute").setAttribute("aria-label", text); $("mute").title = text; } else $("mute").textContent = text;
}
export function toggleMute() { Sound.muted = Store.data.muted = !Sound.muted; if (Sound.muted) Sound.hush(); Store.save(); showMute(); }
