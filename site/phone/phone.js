// Страница для телефона: снимает, находит точки тела или кисти и передаёт их на большой экран.
import { t, translatePage } from "../js/i18n.js";
import { CAMERA_ERRORS, BodyCamera } from "../js/camera.js";
import { BODIES } from "../js/bodies.js";
import { CONFIG } from "../js/config.js";
import { PhoneLink, packFrame } from "../js/link.js";

const $ = (id) => document.getElementById(id);
const camera = new BodyCamera($("video")), view = $("view"), ctx = view.getContext("2d");
const BODY_BONES = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [27, 29], [29, 31], [24, 26], [26, 28], [28, 30], [30, 32]];
const codeFromLink = () => (/^#\d{6}h?$/.test(location.hash) ? location.hash.slice(1, 7) : "");
let facing = "environment", link = null, awake = null, shooting = false;
let kind = "pose", ready = false;                                 // kind: что искать на картинке, "pose" тело или "hand" кисть. Это решает большой экран

const status = (text) => { $("status").textContent = text; };
function showCode() { $("code").value = codeFromLink(); $("codeBox").hidden = Boolean(codeFromLink()); if (codeFromLink()) kind = location.hash.endsWith("h") ? "hand" : "pose"; }

async function open() {
  const code = $("code").value.trim();
  if (!/^\d{6}$/.test(code)) { status(t`Введи шесть цифр с большого экрана`); $("code").focus(); return; }
  $("open").disabled = true; $("bar").hidden = false; status(t`Загружаю модель, в первый раз это 23 МБ`);
  try { await camera.start((share) => { $("bar").firstElementChild.style.width = `${share * 100}%`; }, kind, facing); }
  catch (error) { camera.stop(); status(CAMERA_ERRORS[error.name] || t`Камера не запустилась: ${error.message || error}`); return; }
  finally { $("open").disabled = false; $("bar").hidden = true; }
  status(""); shooting = true; $("welcome").hidden = true; $("shoot").hidden = false;
  link = new PhoneLink(code, showLink, want, camera.stream); showLink(link.ready); keepAwake();
}

// Экран просит искать другое: загружаем нужную модель, связь при этом не рвётся
async function want(next) {
  if (next === kind || !shooting) return;
  kind = next; showLink(ready);
  try { await camera.use(next); } catch { close(); status(t`Модель не загрузилась. Проверь интернет и попробуй ещё раз`); return; }
  if (kind !== next) await camera.use(kind); showLink(ready);
}

function showLink(now) {
  ready = now;
  if (camera.kind !== kind) { $("link").className = ""; $("link").textContent = t`Загружаю модель ${kind === "hand" ? t`для пальцев` : t`для тела`}, подожди`; return; }
  $("link").className = ready ? "ok" : "";
  $("link").textContent = ready ? t`Экран на связи. Поставь телефон, чтобы видно было ${kind === "hand" ? t`всю ладонь` : t`всё тело`}` : t`Ищу большой экран. Проверь интернет и что на нём открыт код`;
}

function close() {
  shooting = false; link.close(); camera.stop(); if (awake) awake.release().catch(() => {}); awake = null;
  $("shoot").hidden = true; $("welcome").hidden = false; $("codeBox").hidden = false;
}

async function startAgain() { await camera.start(undefined, kind, facing); link.show(camera.stream); }

// Не даём экрану телефона погаснуть, иначе камера выключится
async function keepAwake() { try { awake = await navigator.wakeLock.request("screen"); } catch { awake = null; } }
document.addEventListener("visibilitychange", () => { if (shooting && document.visibilityState === "visible") { keepAwake(); if (camera.lost) startAgain().catch(close); } });

function draw() {
  const w = camera.width, h = camera.height;
  if (!w) return;
  if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
  ctx.drawImage(camera.video, 0, 0, w, h);
  if (!camera.points) return;
  ctx.strokeStyle = "#5dffb0"; ctx.lineWidth = w / 90; ctx.lineCap = "round"; ctx.beginPath();
  for (const [a, b] of camera.kind === "hand" ? BODIES.hand.bones : BODY_BONES) { ctx.moveTo(camera.points[a].x * w, camera.points[a].y * h); ctx.lineTo(camera.points[b].x * w, camera.points[b].y * h); }
  ctx.stroke();
}

function frame(now) {
  requestAnimationFrame(frame);
  if (shooting && camera.detect(now, CONFIG.detect.maxFps)) { link.send(packFrame(now, camera.points, camera.width, camera.height, camera.kind)); draw(); }
}

$("open").onclick = open; $("stop").onclick = close;
$("flip").onclick = async () => {
  $("flip").disabled = true; facing = facing === "user" ? "environment" : "user";
  try { await startAgain(); } catch { close(); status(t`Эта камера не включилась, попробуй ещё раз`); }
  $("flip").disabled = false;
};
addEventListener("hashchange", showCode);
translatePage(); showCode(); requestAnimationFrame(frame);
