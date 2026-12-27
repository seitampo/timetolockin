// Страница-камера: занятие уже выбрали на большом экране, телефон только снимает и передаёт точки.
import { t, translatePage } from "../js/i18n.js";
import { BodyCamera } from "../js/camera.js";
import { CAMERA_ERRORS } from "../js/problems.js";
import { Shooter } from "../js/shooter.js";

const $ = (id) => document.getElementById(id);
const shooter = new Shooter(new BodyCamera($("video")), $("view"), { onchange: showLink, onfail: () => { close(); status(t`Камера или модель перестала работать. Проверь интернет и попробуй ещё раз`); } });
const codeFromLink = () => (/^#\d{6}h?$/.test(location.hash) ? location.hash.slice(1, 7) : "");

const status = (text) => { $("status").textContent = text; };
function showCode() { $("code").value = codeFromLink(); $("codeBox").hidden = Boolean(codeFromLink()); }

async function open() {
  const code = $("code").value.replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) { status(t`Введи шесть цифр с большого экрана`); $("code").focus(); return; }
  $("open").disabled = true; $("bar").hidden = false; status(t`Загружаю модель, в первый раз это 23 МБ`);
  try { await shooter.start(code, location.hash.endsWith("h") ? "hand" : "pose", (share) => { $("bar").firstElementChild.style.width = `${share * 100}%`; }); }
  catch (error) { status(CAMERA_ERRORS[error.name] || t`Камера не запустилась: ${error.message || error}`); return; }
  finally { $("open").disabled = false; $("bar").hidden = true; }
  status(""); $("welcome").hidden = true; $("shoot").hidden = false; showLink();
}

function showLink() {
  const hand = shooter.kind === "hand", ready = shooter.connected && !shooter.loading;
  $("link").className = ready ? "ok" : "";
  $("link").textContent = shooter.loading ? t`Загружаю модель ${hand ? t`для пальцев` : t`для тела`}, подожди` : ready ? t`Экран на связи. Поставь телефон, чтобы видно было ${hand ? t`всю ладонь` : t`всё тело`}` : t`Ищу большой экран. Проверь интернет и что на нём открыт код`;
}

function close() { shooter.stop(); $("shoot").hidden = true; $("welcome").hidden = false; $("codeBox").hidden = false; }
function frame(now) { requestAnimationFrame(frame); shooter.tick(now); }

$("open").onclick = open; $("stop").onclick = close;
$("flip").onclick = async () => {
  $("flip").disabled = true;
  try { await shooter.flip(); } catch { close(); status(t`Эта камера не включилась, попробуй ещё раз`); }
  $("flip").disabled = false;
};
addEventListener("hashchange", showCode);
translatePage(); showCode(); requestAnimationFrame(frame);
