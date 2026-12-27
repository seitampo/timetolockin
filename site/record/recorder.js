// Экран съёмки: кто, что показывает, запись точек, сохранение в браузере и выгрузка в файл.
import { BodyCamera } from "../js/camera.js";
import { CAMERA_ERRORS } from "../js/problems.js";
import { BODIES } from "../js/bodies.js";
import { EXERCISES, RepCounter, exerciseValue, framingProblem } from "./reps.js";

const $ = (id) => document.getElementById(id);
const camera = new BodyCamera($("video"));
const view = $("view"), ctx = view.getContext("2d");
const MAX_FPS = 25, COUNTDOWN = 5, MAX_SECONDS = 120;
const state = { person: "", leg: null, exercise: "seated_knee_extension", task: "correct", phase: "idle", take: null, counter: null, startAt: 0, takes: [] };
// phase: loading грузится модель, idle ждём, countdown отсчёт, record запись, review решаем, оставить ли

// ---------- хранилище: записи переживут закрытие вкладки ----------
const Store = {
  open() {
    return this.db = this.db || new Promise((resolve, reject) => {
      const request = indexedDB.open("knee-recorder", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("takes", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },
  async run(mode, action) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("takes", mode), request = action(transaction.objectStore("takes"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  },
  all() { return this.run("readonly", (s) => s.getAll()); },
  add(take) { return this.run("readwrite", (s) => s.put(take)); },
};

let audio = null;
function beep(frequency, seconds = 0.12) {
  if (!audio) return;
  const osc = audio.createOscillator(), gain = audio.createGain();
  osc.frequency.value = frequency; gain.gain.setValueAtTime(0.15, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
  osc.connect(gain).connect(audio.destination); osc.start(); osc.stop(audio.currentTime + seconds);
}

// ---------- первый экран ----------
function refreshOpen() {
  $("open").disabled = !($("person").value && $("person").checkValidity() && state.leg && $("healthy").checked && $("consent").checked);
}

async function showSaved() {
  state.takes = await Store.all();
  const people = [...new Set(state.takes.map((t) => t.person))].sort();
  $("saved").replaceChildren();
  if (!people.length) return;
  const title = document.createElement("h2"); title.textContent = "Записано на этом компьютере";
  $("saved").append(title);
  for (const person of people) {
    const takes = state.takes.filter((t) => t.person === person), row = document.createElement("div");
    const text = document.createElement("span"), button = document.createElement("button");
    row.className = "row"; button.type = "button"; button.textContent = "Скачать файл";
    text.textContent = `${person}: повторов ${takes.reduce((n, t) => n + t.reps.length, 0)}`;
    button.addEventListener("click", () => download(person, takes));
    row.append(text, button); $("saved").append(row);
  }
}

function download(person, takes) {
  const blob = new Blob([JSON.stringify({ format: "knee-takes-1", person, takes })], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `koleno_${person}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

// Что должна видеть камера для выбранного упражнения и что сейчас не так
const body = () => BODIES[EXERCISES[state.exercise].body];
const problemNow = () => framingProblem(camera.points, state.exercise, state.leg, camera.width, camera.height);

// Для кисти нужна другая модель, она скачивается, когда её выбрали в первый раз
async function pick(exercise) {
  state.exercise = exercise; state.task = "correct"; setPhase("idle");
  const { kind } = body();
  if (camera.kind === kind) return;
  setPhase("loading");
  try { await camera.use(kind, (share) => { $("message").textContent = `Загружаю модель: ${Math.round(share * 100)}%`; }); }
  catch (error) { state.exercise = "seated_knee_extension"; $("message").textContent = `Модель не загрузилась: ${error.message || error}`; }
  setPhase("idle");
}

async function openStudio() {
  state.person = `P${String(Number($("person").value)).padStart(2, "0")}`;
  $("open").disabled = true;
  const status = (text) => { $("setupStatus").textContent = text; };
  status("Включаю камеру");
  try { audio = audio || new AudioContext(); audio.resume(); } catch { audio = null; }
  try { await camera.start((share) => status(`Загружаю модель: ${Math.round(share * 100)}%`), body().kind); }
  catch (error) {
    camera.stop();
    $("setupStatus").textContent = CAMERA_ERRORS[error.name] || `Камера не запустилась: ${error.message || error}`;
    refreshOpen();
    return;
  }
  $("setupStatus").textContent = "";
  $("setup").hidden = true; $("studio").hidden = false;
  $("who").textContent = `${state.person}, ${state.leg === "left" ? "левая" : "правая"} сторона`;
  setPhase("idle"); renderLists();
}

async function closeStudio() {
  camera.stop(); setPhase("idle");
  $("studio").hidden = true; $("setup").hidden = false;
  $("person").value = ""; $("healthy").checked = $("consent").checked = false;   // следующий человек отвечает заново
  refreshOpen(); await showSaved();
}

// ---------- списки упражнений и заданий ----------
function doneReps(exercise, task) {
  return state.takes.filter((t) => t.person === state.person && t.leg === state.leg && t.exercise === exercise && t.label === task)
    .reduce((n, t) => n + t.reps.length, 0);
}

function renderLists() {
  const locked = state.phase !== "idle", exercise = EXERCISES[state.exercise];
  $("exercises").replaceChildren(...Object.entries(EXERCISES).map(([key, item]) => {
    const button = document.createElement("button");
    button.type = "button"; button.textContent = item.name; button.disabled = locked;
    button.setAttribute("aria-pressed", String(key === state.exercise));
    button.addEventListener("click", () => pick(key));
    return button;
  }));
  $("setupHint").textContent = exercise.place;
  $("tasks").replaceChildren(...Object.entries(exercise.tasks).map(([key, [name, , need]]) => {
    const row = document.createElement("li"), button = document.createElement("button");
    const title = document.createElement("b"), count = document.createElement("span");
    title.textContent = name; count.textContent = `${doneReps(state.exercise, key)} из ${need}`;
    button.type = "button"; button.disabled = locked; button.append(title, count);
    button.setAttribute("aria-pressed", String(key === state.task));
    button.addEventListener("click", () => { state.task = key; setPhase("idle"); });
    row.append(button);
    return row;
  }));
}

// ---------- запись ----------
function setPhase(phase) {
  state.phase = phase;
  document.body.classList.toggle("recording", phase === "record");
  $("record").hidden = phase === "review"; $("keep").hidden = $("redo").hidden = phase !== "review";
  $("record").textContent = phase === "idle" || phase === "loading" ? "Начать" : "Стоп"; if (phase === "loading") $("record").disabled = true;
  $("back").disabled = phase !== "idle";
  $("big").textContent = "";
  renderLists();
}

function startCountdown() { state.startAt = performance.now() + COUNTDOWN * 1000; state.lastBeep = null; setPhase("countdown"); }

function startRecording(now) {
  state.take = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random(),
    date: new Date().toISOString(), person: state.person, leg: state.leg, kind: body().kind, exercise: state.exercise, label: state.task,
    width: camera.video.videoWidth, height: camera.video.videoHeight,
    time: [], points: [], reps: [], badFrames: 0,       // points: кадр = 33 точки тела или 21 точка кисти, подряд x, y, z, visibility
    ...(body().kind === "hand" ? { world: [] } : {}),   // world: та же кисть в метрах, x, y, z
  };
  state.counter = new RepCounter({ upper: EXERCISES[state.exercise].move }); state.startAt = now;
  setPhase("record"); beep(880, 0.4);
}

function stopRecording() {
  state.take.reps = state.counter.reps;
  setPhase("review");
  const { reps, badFrames, time } = state.take, bad = time.length ? badFrames / time.length : 1;
  $("keep").disabled = !reps.length;
  $("message").textContent = !reps.length ? "Повторов не нашёл. Сначала секунду не двигайся, потом делай движение"
    : bad > 0.1 ? `Повторов: ${reps.length}, но часто было плохо видно. Лучше переснять` : `Повторов: ${reps.length}. Всё показано как надо?`;
  beep(bad > 0.1 || !reps.length ? 240 : 660, 0.4);
}

async function keepTake() {
  $("keep").disabled = true;
  try { await Store.add(state.take); }
  catch (error) { $("message").textContent = `Не удалось сохранить: ${error.message || error}`; $("keep").disabled = false; return; }
  state.takes.push(state.take); state.take = null;
  const names = Object.keys(EXERCISES[state.exercise].tasks), need = (key) => EXERCISES[state.exercise].tasks[key][2];
  state.task = names.find((key) => doneReps(state.exercise, key) < need(key)) || state.task;
  setPhase("idle");
}

function onNewFrame(now) {
  const problem = problemNow();
  const [, how, need] = EXERCISES[state.exercise].tasks[state.task];
  if (state.phase === "idle") { $("message").textContent = problem || how; $("record").disabled = Boolean(problem); }
  if (state.phase === "countdown") { $("message").textContent = problem || `Замри. После сигнала: ${how.toLowerCase()}`; }
  if (state.phase !== "record") return;
  const take = state.take, time = (now - state.startAt) / 1000, points = camera.points;
  take.time.push(Math.round(time * 1000) / 1000);
  take.points.push(points ? points.flatMap((p) => [p.x, p.y, p.z, p.visibility].map((v) => Math.round(v * 1e4) / 1e4)) : null);
  if (take.world) take.world.push(points ? camera.world.flatMap((p) => [p.x, p.y, p.z].map((v) => Math.round(v * 1e5) / 1e5)) : null);
  if (problem) take.badFrames += 1;
  const value = points ? exerciseValue(points, take.exercise, take.leg, take.width, take.height) : null;
  if (state.counter.update(time, value)) beep(520);
  const left = Math.max(0, need - doneReps(take.exercise, take.label)) || need, count = state.counter.reps.length;
  $("big").textContent = `${count}`;
  $("message").textContent = problem || (state.counter.rest === null ? "Замри на секунду" : how);
  if (count >= left || time > MAX_SECONDS) stopRecording();
}

function drawView() {
  const video = camera.video;
  if (!video.videoWidth) return;
  view.width = video.videoWidth; view.height = video.videoHeight;
  ctx.translate(view.width, 0); ctx.scale(-1, 1);        // как в зеркале
  ctx.drawImage(video, 0, 0);
  if (!camera.points) return;
  if (camera.kind !== body().kind) return;                                      // модель для кисти ещё загружается
  const { bones, joints } = body(), j = joints(camera.points, state.leg, view.width, view.height);
  ctx.strokeStyle = ctx.fillStyle = problemNow() ? "#ff4a2e" : "#5dffb0";
  ctx.lineWidth = 6; ctx.beginPath();
  for (const [a, b] of bones) { ctx.moveTo(j[a].x, j[a].y); ctx.lineTo(j[b].x, j[b].y); } ctx.stroke();
  for (const name of new Set(bones.flat())) { ctx.beginPath(); ctx.arc(j[name].x, j[name].y, 7, 0, 7); ctx.fill(); }
}

function frame(now) {
  if (!$("studio").hidden) {
    const fresh = camera.detect(now, MAX_FPS);
    drawView();
    if (state.phase === "countdown") {
      const left = Math.ceil((state.startAt - now) / 1000);
      $("big").textContent = left > 0 ? left : "";
      if (left > 0 && left !== state.lastBeep) { beep(440); state.lastBeep = left; }
      if (left <= 0) startRecording(now);
    }
    if (fresh && state.phase !== "loading") onNewFrame(now);
  }
  requestAnimationFrame(frame);
}

// ---------- кнопки ----------
for (const id of ["person", "healthy", "consent"]) $(id).addEventListener("input", refreshOpen);
document.querySelectorAll("[data-leg]").forEach((button) => button.addEventListener("click", () => {
  state.leg = button.dataset.leg;
  document.querySelectorAll("[data-leg]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
  refreshOpen();
}));
$("open").addEventListener("click", openStudio);
$("back").addEventListener("click", closeStudio);
$("record").addEventListener("click", () => {
  if (state.phase === "idle") startCountdown();
  else if (state.phase === "countdown") setPhase("idle");
  else stopRecording();
});
$("keep").addEventListener("click", keepTake);
$("redo").addEventListener("click", () => { state.take = null; setPhase("idle"); });
showSaved().catch((error) => { $("setupStatus").textContent = `Браузер не даёт хранить записи: ${error.message || error}. Не снимай в режиме инкогнито.`; });
requestAnimationFrame(frame);
