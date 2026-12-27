// Гардероб. Герой нарисован без майки, обуви и ключа, каждая вещь лежит отдельной прозрачной картинкой со всеми кадрами.
// Все кадры собираем заранее, поэтому на скорость игры одежда не влияет.
import { daysUntil } from "../js/wardrobe.js";
import { TV } from "../js/device.js";
import { SCALE, download, forget, number, picture, unpack, wipe } from "./frames.js";
import { TRIM } from "./trim.js";
import { WEAR } from "./wear-data.js";

// Новая вещь: добавить строку сюда, картинки и координаты сделают скрипты в tools/scenes
export const SLOTS = [
  { id: "top", name: "Одежда", items: [["jersey", "Красная майка"], ["m23", "Майка 23"], ["bomber", "Мятный бомбер"], ["vest", "Дутый жилет"]] },
  { id: "shoes", name: "Обувь", items: [["trainers", "Жёлтые кроссовки"], ["keds", "Синие кеды"], ["vans", "Слипоны в клетку"]] },
  { id: "key", name: "Ключ", items: [["loop", "Заводной"], ["star", "Звёздный"], ["bolt", "Молния"]] },
  { id: "glasses", name: "Очки", items: [["", "Без очков"], ["round", "Круглые"], ["black", "Чёрные"], ["ski", "Лыжная маска"]] },
  { id: "phones", name: "Наушники", items: [["", "Без наушников"], ["blue", "Голубые"], ["coral", "Коралловые"], ["night", "Чёрные"]] },
  { id: "pack", name: "Рюкзак", items: [["", "Без рюкзака"], ["green", "Походный"], ["pigeon", "Голубь"], ["purple", "Фиолетовый"]] },
];
const ORDER = ["shoes", "top", "pack", "glasses", "phones", "key"];      // в каком порядке вещи ложатся на героя
// Лямки рюкзака лежат по кофте, поэтому рюкзак снят с каждой кофтой отдельно. У майки 23 та же форма, что у красной
const layers = (outfit) => ORDER.filter((slot) => outfit[slot]).map((slot) => slot === "pack" ? `${outfit.pack}_${outfit.top === "m23" ? "jersey" : outfit.top}` : outfit[slot]);
const KEY = "movemo-outfit", first = () => Object.fromEntries(SLOTS.map((slot) => [slot.id, slot.items[0][0]]));

function saved() {
  const outfit = first();
  try { const old = JSON.parse(localStorage.getItem(KEY)) || {}; for (const { id, items } of SLOTS) if (items.some(([item]) => item === old[id])) outfit[id] = old[id]; } catch { /* испорченная запись: начальный наряд */ }
  return outfit;
}
// player: чей дневник решает, какие вещи открыты. Без него на герое только начальные.
// guest: наряд, который прислал телефон. Дневник остался там, поэтому проверяем только, что такие вещи бывают.
export const Outfit = {
  chosen: saved(), player: null, guest: null,
  can(slot, item) { return item === first()[slot] || (this.player !== null && !daysUntil(this.player, item)); },
  get now() { const { guest, chosen } = this; return Object.fromEntries(SLOTS.map(({ id, items }) => [id, guest ? (items.some(([item]) => item === guest[id]) ? guest[id] : items[0][0]) : this.can(id, chosen[id]) ? chosen[id] : items[0][0]])); },
  wear(slot, item) { if (!this.can(slot, item)) return; this.chosen[slot] = item; try { localStorage.setItem(KEY, JSON.stringify(this.chosen)); } catch { /* память браузера закрыта: наряд до перезагрузки */ } },
};

const EDGE = SCALE < 1 ? 2048 : 4096;                                                                    // наибольшая сторона холста с кадрами
const PACK = (game) => TV && game === "museum";                           // телевизор: вещи по кадру, а не листами (tools/scenes/pack.py)
const pack = (game, item) => `wear/${game}-${item}.pack`, names = (game, item) => Object.keys(WEAR[game][item]).filter((key) => key !== "sheets");
export class Dresser {
  constructor(game) { this.game = game; this.body = WEAR[game].body ? ["body"] : []; }
  fetch() { return Promise.all([...this.body, ...this.worn].flatMap((item) => PACK(this.game) ? [download(pack(this.game, item))] : Array.from({ length: WEAR[this.game][item].sheets }, (_, i) => download(`wear/${this.game}-${item}-${i}.webp`)))); }
  // mirror: игра показывает сцену зеркально, и майка 23 нужна с обратными цифрами, тогда на экране они читаются верно
  get worn() { return layers(Outfit.now).map((item) => this.mirror && item === "m23" && WEAR[this.game].m23l ? "m23l" : item); }
  forget() { forget((name) => name.startsWith(`wear/${this.game}-`)); }
  get look() { return this.worn.join(); }
  // Собираем героя в наряде заранее на несколько больших холстов, во время игры остаётся показать кусок.
  // sets: { low: 24 } кадры, снятые вместе с куском фона. clips: { run: 48 } герой без фона, для роликов.
  // Возвращает для каждого кадра его части [холст, слева, сверху, ширина, высота, место]. Место для sets это рамка в долях кадра и сколько точек снизу заходит под следующую полосу, для clips точка на сцене 1280 на 720
  async bake(sets, clips) {
    const { worn } = this, items = [...this.body, ...worn], jobs = [], made = new Map(), all = WEAR[this.game], down = (v) => Math.floor(v * SCALE), up = (v) => Math.ceil(v * SCALE);
    // Кусок фона вокруг героя не храним: берём полосы, где кадр отличается от фона, и добавляем к ним вещи
    for (const [name, count] of Object.entries(sets)) for (let i = 0; i < count; i += 1) {
      const frame = name + number(i), [W, H, rows] = TRIM[this.game][frame], at = worn.map((item) => all[item][frame]).filter(Boolean), strips = [];
      rows.forEach((row, r) => {
        const top = H * r / rows.length, bottom = H * (r + 1) / rows.length, sides = [...(row ? [[row[0], row[0] + row[1]]] : []), ...at.filter((a) => a[5] < bottom && a[5] + a[3] > top).map((a) => [a[4], a[4] + a[2]])]; if (!sides.length) return;
        // низ полосы на 2 точки заходит под следующую, иначе между ними просвечивал бы шов
        const x = Math.max(0, down(Math.min(...sides.map((v) => v[0])))), y = down(top), one = { x, y, w: Math.min(up(W), up(Math.max(...sides.map((v) => v[1])))) - x, h: Math.min(up(H), up(bottom) + 2) - y }, last = strips[strips.length - 1];
        const left = last && Math.min(last.x, x), wide = last && Math.max(last.x + last.w, x + one.w) - left;
        if (last && last.y + last.h >= y && wide * (y + one.h - last.y) < 1.05 * (last.w * last.h + one.w * one.h)) Object.assign(last, { x: left, w: wide, h: y + one.h - last.y }); else strips.push(one);
      });
      for (const [i, strip] of strips.entries()) jobs.push({ frame, photo: true, ...strip, at: [strip.x / SCALE / W, strip.y / SCALE / H, strip.w / SCALE / W, strip.h / SCALE / H, strips[i + 1] ? Math.max(0, strip.y + strip.h - strips[i + 1].y) : 0] });
    }
    for (const [name, count] of Object.entries(clips)) for (let i = 0; i < count; i += 1) {
      const frame = name + number(i), at = items.map((item) => all[item][frame]).filter(Boolean), x = Math.round(Math.min(...at.map((a) => a[4])) * SCALE), y = Math.round(Math.min(...at.map((a) => a[5])) * SCALE);
      jobs.push({ frame, x, y, w: up(Math.max(...at.map((a) => a[4] + a[2]))) - x + 1, h: up(Math.max(...at.map((a) => a[5] + a[3]))) - y + 1, at: [x / SCALE / 2, y / SCALE / 2] });
    }
    // раскладываем полками от высоких к низким: кусок встаёт на первую полку, где хватает места. Между кусками 2 точки, чтобы соседний не просвечивал по краю
    const canvases = [], shelves = [];
    for (const job of [...jobs].sort((a, b) => b.h - a.h)) {
      let shelf = shelves.find(({ x }) => x + job.w <= EDGE);
      if (!shelf) {
        if (!canvases.length || canvases[canvases.length - 1].h + 2 + job.h > EDGE) canvases.push({ w: 0, h: -2 });
        const page = canvases.length - 1; shelf = { page, x: 0, y: canvases[page].h + 2 }; shelves.push(shelf); canvases[page].h = shelf.y + job.h;
      }
      Object.assign(job, { left: shelf.x, top: shelf.y, page: shelf.page }); shelf.x += job.w + 2; canvases[shelf.page].w = Math.max(canvases[shelf.page].w, shelf.x - 2);
    }
    const contexts = canvases.map(({ w, h }) => { const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h; return canvas.getContext("2d"); }), frames = new Map();
    for (const job of jobs) { if (!frames.has(job.frame)) { frames.set(job.frame, []); made.set(job.frame, []); } frames.get(job.frame).push(job); made.get(job.frame).push([contexts[job.page].canvas, job.left, job.top, job.w, job.h, ...job.at]); }
    const paint = (frame, draw) => { for (const { x, y, w, h, left, top, page } of frames.get(frame)) { const ctx = contexts[page]; ctx.save(); ctx.beginPath(); ctx.rect(left, top, w, h); ctx.clip(); ctx.translate(left - x, top - y); draw(ctx); ctx.restore(); } };
    // Сначала тело, потом вещи по порядку. Каждую картинку распаковали, нарисовали и сразу выбросили: все сразу занимали бы больше самой игры
    const each = async (list, get, draw) => { for (let i = 0; i < list.length; i += 4) for (const [k, image] of (await Promise.all(list.slice(i, i + 4).map(get))).entries()) { draw(image, list[i + k]); image.close(); } };
    const lay = (item, image, sx, sy, sw, sh, frame) => { const [, , w, h, x, y] = all[item][frame]; paint(frame, (ctx) => ctx.drawImage(image, sx, sy, sw, sh, x * SCALE, y * SCALE, w * SCALE, h * SCALE)); };
    try {
      await each(jobs.filter((job, i) => job.photo && jobs[i - 1]?.frame !== job.frame).map((job) => job.frame), (frame) => picture(`${frame}.webp`), (image, frame) => paint(frame, (ctx) => ctx.drawImage(image, 0, 0)));
      for (const item of items) {
        const here = names(this.game, item).filter((frame) => frames.has(frame));
        if (PACK(this.game)) {
          const parts = await unpack(pack(this.game, item)), order = names(this.game, item);
          await each(here, (frame) => createImageBitmap(parts[order.indexOf(frame)]), (image, frame) => lay(item, image, 0, 0, image.width, image.height, frame));
        } else for (let i = 0; i < all[item].sheets; i += 1) {
          const mine = here.filter((frame) => all[item][frame][6] === i); if (!mine.length) continue;
          const image = await picture(`wear/${this.game}-${item}-${i}.webp`);
          // понемногу за раз: страница успевает ответить на нажатия
          for (const [n, frame] of mine.entries()) { const [x, y, w, h] = all[item][frame]; lay(item, image, x * SCALE, y * SCALE, w * SCALE, h * SCALE, frame); if (n % 24 === 23) await new Promise((done) => { setTimeout(done); }); }
          image.close();
        }
      }
    } catch (error) { wipe(made); throw error; }           // не скачалось что-то: без одежды героя не показываем, игра попробует снова
    return made;
  }
}

// Герой в наряде для перебежек на телевизоре: держим распакованными только ближайшие позы, каждую из тела и вещей
export class Cast {
  constructor(game, name) { Object.assign(this, { game, name, poses: new Map(), packs: null }); }
  get stale() { return this.packs !== null && this.look !== layers(Outfit.now).join(); }
  get items() { return ["body", ...layers(Outfit.now)]; }
  fetch() { return Promise.all(this.items.map((item) => download(pack(this.game, item)))); }
  async load() {
    this.free(); const { items } = this; this.look = items.slice(1).join();
    this.packs = await Promise.all(items.map(async (item) => { const parts = await unpack(pack(this.game, item)); return { at: WEAR[this.game][item], parts: new Map(names(this.game, item).map((frame, i) => [frame, parts[i]])) }; }));
  }
  free() { this.need([]); this.packs = null; }
  need(list) {
    for (const [pose, layers] of this.poses) if (!list.includes(pose)) { this.poses.delete(pose); for (const [image] of layers ?? []) image.close(); }
    for (const pose of list) if (!this.poses.has(pose) && this.packs) {
      const frame = this.name + number(pose), { poses } = this, mine = {}; poses.set(pose, null); this.asked ??= new Map(); this.asked.set(pose, mine);
      Promise.all(this.packs.filter(({ at }) => at[frame]).map(async ({ at, parts }) => { const [, , w, h, x, y] = at[frame]; return [await createImageBitmap(parts.get(frame)), x / 2, y / 2, w / 2, h / 2]; })).then((layers) => {
        if (poses.has(pose) && this.asked.get(pose) === mine) poses.set(pose, layers); else for (const [image] of layers) image.close();
      }, () => { if (this.asked.get(pose) === mine) poses.delete(pose); });
    }
  }
  has(pose) { return Boolean(this.poses.get(pose)); }
  draw(ctx, pose, dx, dy) { for (const [image, x, y, w, h] of this.poses.get(pose)) ctx.drawImage(image, x + dx, y + dy, w, h); }
}
