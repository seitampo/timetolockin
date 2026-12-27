// Герой в своём наряде на главной и на экранах, где просим телефон: комната одной картинкой, герой и вещи поверх
import { Frames } from "../../new/frames.js";
import { Dresser, Outfit } from "../../new/wear.js";
import { Store } from "../storage.js";
import { $, el, wardrobe } from "../dom.js";

const FULL = [1080, 792], NARROW = 648;                   // вся сцена в точках холста и сколько её ширины нужно на узком экране
const poses = {};                                          // снятые картинки: room сидит на сундуке, call стоит с телефоном
let stage = null;                                          // что сейчас на странице: { canvas, frames, drawn, since }

export function heroScene(pose) {
  if (!wardrobe()) return el("div", { class: "scene" });  // в файле без интернета и в серьёзном режиме фон ставит app.css
  Outfit.player = Store.player; poses[pose] ??= new Frames({ [pose]: 1 }, new Dresser(pose), [], { hero: 1 });
  stage = { canvas: el("canvas", { "aria-hidden": "true" }), frames: poses[pose], pose, drawn: "", since: 0 };
  return el("div", { class: "scene live" }, stage.canvas);
}

// Вызывается на каждом кадре, а рисует, только когда что-то изменилось: размер, наряд или докачалась картинка
export function heroFrame(now) {
  if (!$("play").hidden) for (const frames of Object.values(poses)) frames.free();      // началось занятие, память нужна игре
  if (!stage?.canvas.isConnected) return;
  const { canvas, frames, pose } = stage, scale = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
  frames.load(); const room = frames.images[pose]?.[0]; if (!room || !w || !h) return;
  // Пришёл на экран в новом наряде: прежний не показываем. Переоделся прямо здесь: стоит в прежнем, пока новый не готов
  const dressed = frames.ready && (!frames.stale || stage.since > 0); if (dressed && !stage.since) stage.since = stage.drawn ? now : 1;
  const seen = dressed ? Math.min(1, (now - stage.since) / 250) : 0, drawn = [w, h, dressed && frames.look, seen].join(); if (drawn === stage.drawn) return;
  stage.drawn = drawn; canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d"), [W, H] = FULL, narrow = matchMedia("(max-width: 700px)").matches, k = Math.max(w / (narrow ? NARROW : W), h / H);
  const head = narrow && document.body.dataset.screen === "welcome";                            // при знакомстве полоска низкая, показываем голову
  ctx.imageSmoothingQuality = "high"; ctx.translate((w - W * k) / 2, (h - H * k) * (head ? 0.42 : 0.6)); ctx.scale(k, k);
  ctx.drawImage(room, 0, 0, W, H); if (seen) { ctx.globalAlpha = seen; frames.cut(ctx, "hero", 0); }
}
