// Гардероб: слева вещи, справа герой у шкафа в выбранном. В этом же наряде он выходит в новых играх (new/)
import { t, translate } from "../i18n.js";
import { Store } from "../storage.js";
import { daysUntil, nextPrize } from "../wardrobe.js";
import { wardrobe, button, choice, el, heading, icon, plural, show } from "../dom.js";

const STEPS = 6, STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
let parts = null, mirror = null;                          // parts: вещи и картинки, качаем при первом открытии. mirror: { canvas, frames, dresser }
const load = () => { parts ??= Promise.all([import("../../new/wear.js"), import("../../new/frames.js")]).then(([wear, frames]) => ({ ...wear, ...frames })).catch((error) => { parts = null; throw error; }); return parts; };

const image = (item) => el("img", { src: new URL(`../../new/img/wear/icon-${item}.webp`, import.meta.url).href, alt: "", width: 240, height: 240 });
const left = (days) => t`ещё ${plural(days, t`день`, t`дня`, t`дней`)}`;

// slotId: какую группу вещей открыть
export async function openWardrobe(slotId = "top") {
  const player = Store.player, canvas = el("canvas", { role: "img", "aria-label": t`Герой в выбранной одежде` }), side = el("div", { class: "side" }, heading(t`Гардероб`), el("p", { role: "status" }, t`Загружаю вещи`));
  show("wardrobe", "wardrobe", el("div", { class: "scene" }, canvas), side);
  let kit; try { kit = await load(); } catch { side.lastChild.textContent = t`Вещи не загрузились, проверь интернет`; return; }
  if (!canvas.isConnected) return;                        // пока качалось, ушли на другой экран
  const { SLOTS, Outfit, Dresser, Frames } = kit;
  const dresser = mirror?.dresser ?? new Dresser("closet");
  Outfit.open = (item) => !daysUntil(player, item); mirror = { canvas, dresser, frames: mirror?.frames ?? new Frames({ closet: 1 }, dresser) };

  const place = el("div", { class: "wear" }), tabs = choice(t`Что надеть`, SLOTS.map(({ id, name }) => [id, translate(name)]), slotId, (id) => draw(id));
  tabs.classList.add("tabs");
  function draw(id, about = Outfit.now[id]) {
    const { items } = SLOTS.find((slot) => slot.id === id), days = daysUntil(player, about), name = translate(items.find(([item]) => item === about)[1]);
    const pick = (item) => { Outfit.wear(id, item); draw(id, item); place.querySelector(".picked").focus(); };
    place.replaceChildren(el("div", { class: "things" }, items.map(([item, title]) => { const wait = daysUntil(player, item), on = Outfit.now[id] === item; return button([item ? image(item) : icon("close"), on ? el("i", { class: "on" }, icon("done")) : null, wait ? el("small", {}, left(wait)) : null].filter(Boolean), () => pick(item), `${item === about ? "picked" : ""}${wait ? " locked" : ""}`, { "aria-pressed": String(on), "aria-label": wait ? `${translate(title)}, ${left(wait)}` : translate(title) }); })),
      el("div", { role: "status" }, el("h2", {}, name), days ? el("p", {}, t`Откроется, когда позанимаешься ${plural(days, t`день`, t`дня`, t`дней`)}`) : null));
  }
  side.replaceChildren(heading(t`Гардероб`), tabs, place);
  draw(slotId); tabs.querySelector('[aria-pressed="true"]').scrollIntoView?.({ inline: "center", block: "nearest" });
}

// Герой у шкафа: фон одной картинкой, герой в наряде поверх. Вызывается на каждом кадре
const SCENE = [2160, 1600], HERO = [340, 230, 780, 1340], BUSY = 1130;     // в точках снятого кадра: вся сцена, место героя, середина между героем и шкафом
export function wardrobeFrame(now) {
  if (!mirror?.canvas.isConnected) return;
  const { canvas, frames, dresser } = mirror, scale = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
  if (!frames.ready) { frames.load(); return; }
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const ctx = canvas.getContext("2d"), [W, H] = SCENE, k = Math.max(w / W, h / H), [x, y, bw, bh] = HERO;
  const draw = (i, alpha) => { ctx.globalAlpha = alpha; ctx.drawImage(dresser.frame(`stand${String(i % STEPS).padStart(2, "0")}`, null, HERO), x, y, bw, bh); };
  ctx.save(); ctx.imageSmoothingQuality = "high"; ctx.translate(Math.min(0, Math.max(w - W * k, w / 2 - BUSY * k)), (h - H * k) * 0.7); ctx.scale(k, k);
  ctx.drawImage(frames.images.closet[0], 0, 0, W, H);
  const step = STILL ? 0 : (now / 1000) * 3; draw(Math.floor(step), 1); if (step % 1 > 0.02) draw(Math.floor(step) + 1, step % 1);
  ctx.restore();
}

// Карточка с вещью: новая после занятия или следующая в прогрессе. Появляется, когда вещи загрузились
export function prizeCard(item, fresh) {
  const card = el("div", { class: "prize", hidden: true });
  if (wardrobe() && item) load().then(({ SLOTS, Outfit }) => {
    const slot = SLOTS.find(({ items }) => items.some(([id]) => id === item)), title = translate(slot.items.find(([id]) => id === item)[1]);
    const name = ["top", "shoes"].includes(slot.id) ? title : `${translate(slot.name)}: ${title.toLowerCase()}`;   // «Чёрные» без слова «Наушники» непонятно
    card.append(el("div", {}, el("p", {}, fresh ? t`Новая вещь` : t`За следующий день с занятием`), el("b", {}, name), fresh ? button(t`Надеть`, (e) => { const { player } = Store; Outfit.open = (one) => !daysUntil(player, one); Outfit.wear(slot.id, item); e.currentTarget.replaceWith(el("p", { role: "status" }, t`Уже на герое`)); }, "link") : null), image(item)); card.hidden = false;
  }).catch(() => {});                                    // без интернета карточки просто нет
  return card;
}
export const nextCard = (player) => prizeCard(nextPrize(player), false);
