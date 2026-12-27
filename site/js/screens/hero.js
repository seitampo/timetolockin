// Герой: слева вещи, справа он сам в выбранном. В этом же наряде он выходит в новых играх (new/)
import { t, translate } from "../i18n.js";
import { Store } from "../storage.js";
import { daysUntil, nextPrize } from "../wardrobe.js";
import { WARDROBE, button, choice, el, heading, icon, plural, show } from "../dom.js";

const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
let parts = null, mirror = null;                          // parts: вещи и картинки, качаем при первом открытии. mirror: { canvas, frames }
const load = () => { parts ??= Promise.all([import("../../new/wear.js"), import("../../new/frames.js"), import("../../new/tips.js")]).then(([wear, frames, { BOX }]) => ({ ...wear, ...frames, BOX })).catch((error) => { parts = null; throw error; }); return parts; };

const image = (item) => el("img", { src: new URL(`../../new/img/wear/icon-${item}.webp`, import.meta.url).href, alt: "", width: 240, height: 240 });
const left = (days) => t`ещё ${plural(days, t`день`, t`дня`, t`дней`)}`;

// slotId: какую группу вещей открыть
export async function openHero(slotId = "top") {
  const player = Store.player, canvas = el("canvas", { role: "img", "aria-label": t`Герой в выбранной одежде` }), side = el("div", { class: "side" }, heading(t`Герой`), el("p", { role: "status" }, t`Загружаю вещи`));
  show("hero", "hero", el("div", { class: "scene" }, canvas), side);
  let kit; try { kit = await load(); } catch { side.lastChild.textContent = t`Вещи не загрузились, проверь интернет`; return; }
  if (!canvas.isConnected) return;                        // пока качалось, ушли на другой экран
  const { SLOTS, Outfit, Dresser, Frames } = kit;
  mirror = { canvas, kit, frames: mirror?.frames ?? new Frames({ bg: 1, sidle: 12 }, new Dresser("fishing"), ["sidle"]) };

  const place = el("div", { class: "wear" }), tabs = choice(t`Что надеть`, SLOTS.map(({ id, name }) => [id, translate(name)]), slotId, (id) => draw(id));
  tabs.classList.add("tabs");
  function draw(id, about = Outfit.now[id]) {
    const { items } = SLOTS.find((slot) => slot.id === id), days = daysUntil(player, about), name = translate(items.find(([item]) => item === about)[1]);
    const pick = (item) => { if (!daysUntil(player, item)) Outfit.wear(id, item); draw(id, item); place.querySelector(".picked").focus(); };
    place.replaceChildren(el("div", { class: "things" }, items.map(([item, title]) => { const wait = daysUntil(player, item), on = Outfit.now[id] === item; return button([item ? image(item) : icon("close"), on ? el("i", { class: "on" }, icon("done")) : null, wait ? el("small", {}, left(wait)) : null].filter(Boolean), () => pick(item), `${item === about ? "picked" : ""}${wait ? " locked" : ""}`, { "aria-pressed": String(on), "aria-label": wait ? `${translate(title)}, ${left(wait)}` : translate(title) }); })),
      el("div", { role: "status" }, el("h2", {}, name), days ? el("p", {}, t`Откроется, когда позанимаешься ${plural(days, t`день`, t`дня`, t`дней`)}`) : null));
  }
  side.replaceChildren(heading(t`Герой`), tabs, place, el("p", { class: "small" }, t`В этом герой выходит в новых играх: `, el("a", { href: "new/" }, t`попробовать`)));
  draw(slotId); tabs.querySelector('[aria-pressed="true"]').scrollIntoView?.({ inline: "center", block: "nearest" });
}

// Герой в зеркале: спокойные кадры из «Рыбалки», крупно. Вызывается на каждом кадре
export function heroFrame(now) {
  if (!mirror?.canvas.isConnected) return;
  const { canvas, frames, kit: { BOX, H, W } } = mirror;
  if (!frames.ready) { frames.load(); return; }
  const scale = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale), ctx = canvas.getContext("2d");
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const k = Math.max(Math.min(w / 285, h / 440), w / 900), tall = h / k;           // герой виден целиком, а фон закрывает всю ширину
  ctx.save(); ctx.scale(k, k); ctx.translate(w / k / 2 - 432, -Math.max(0, Math.min(H - tall, 222 - tall / 2)));
  frames.draw(ctx, "bg", 0, [-160, 0, W + 320, H]); frames.draw(ctx, "sidle", STILL ? 0 : now / 1000 * 7, BOX.hero, { loop: true, smooth: true }); ctx.restore();
}

// Карточка с вещью: новая после занятия или следующая в прогрессе. Появляется, когда вещи загрузились
export function prizeCard(item, fresh) {
  const card = el("div", { class: "prize", hidden: true });
  if (WARDROBE && item) load().then(({ SLOTS, Outfit }) => {
    const slot = SLOTS.find(({ items }) => items.some(([id]) => id === item)), title = translate(slot.items.find(([id]) => id === item)[1]);
    const name = ["top", "shoes"].includes(slot.id) ? title : `${translate(slot.name)}: ${title.toLowerCase()}`;   // «Чёрные» без слова «Наушники» непонятно
    card.append(el("div", {}, el("p", {}, fresh ? t`Новая вещь` : t`За следующий день с занятием`), el("b", {}, name), fresh ? button(t`Надеть`, (e) => { Outfit.wear(slot.id, item); e.currentTarget.replaceWith(el("p", { role: "status" }, t`Уже на герое`)); }, "link") : null), image(item)); card.hidden = false;
  }).catch(() => {});                                    // без интернета карточки просто нет
  return card;
}
export const nextCard = (player) => prizeCard(nextPrize(player), false);
