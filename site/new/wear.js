// Гардероб. Герой нарисован без майки, обуви и ключа, каждая вещь лежит отдельной прозрачной картинкой со всеми кадрами.
// Все кадры собираем заранее, поэтому на скорость игры одежда не влияет.
import { daysUntil } from "../js/wardrobe.js";
import { SCALE, download, number, picture } from "./frames.js";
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
// guest: наряд, который прислал телефон. Дневник остался там, поэтому проверяем только, что такие вещи бывают. Переоделся на экране: onguest скажет телефону
export const Outfit = {
  chosen: saved(), player: null, guest: null, onguest: () => {},
  can(slot, item) { return item === first()[slot] || (this.player !== null && !daysUntil(this.player, item)); },
  get now() { const { guest, chosen } = this; return Object.fromEntries(SLOTS.map(({ id, items }) => [id, guest ? (items.some(([item]) => item === guest[id]) ? guest[id] : items[0][0]) : this.can(id, chosen[id]) ? chosen[id] : items[0][0]])); },
  wear(slot, item) { if (!this.can(slot, item)) return; if (this.guest) { this.guest[slot] = item; this.onguest(); return; } this.chosen[slot] = item; try { localStorage.setItem(KEY, JSON.stringify(this.chosen)); } catch { /* память браузера закрыта: наряд до перезагрузки */ } },
};

const sheets = new Map();                                                // картинки вещей, качаем только надетое
function sheet(game, item) {
  const name = `${game}-${item}`;
  if (!sheets.has(name)) {
    const entry = { images: [], ready: false }; sheets.set(name, entry);
    entry.loading = Promise.all(Array.from({ length: WEAR[game][item].sheets }, (_, i) => picture(`wear/${name}-${i}.webp`))).then((images) => { entry.images = images; entry.ready = true; }, () => { sheets.delete(name); });
  }
  return sheets.get(name);
}
// Рисует одну вещь (или тело) на своём месте. Если на этом кадре её не видно, рисовать нечего
function put(ctx, game, item, frame, k = 1) {
  const at = WEAR[game][item][frame], { images, ready } = sheet(game, item);
  if (at && ready) ctx.drawImage(images[at[6]], at[0] * SCALE, at[1] * SCALE, at[2] * SCALE, at[3] * SCALE, at[4] * k, at[5] * k, at[2] * k, at[3] * k);
  return ready;
}

const EDGE = SCALE < 1 ? 2048 : 4096;                                                                    // наибольшая сторона холста с кадрами
export class Dresser {
  constructor(game) { this.game = game; this.body = WEAR[game].body ? ["body"] : []; }
  // Без одежды героя не показываем: не скачалось что-то, значит кадры ещё не готовы, игра попробует снова
  async load(names) { const items = names.map((item) => sheet(this.game, item)); await Promise.all(items.map((one) => one.loading)); if (!items.every((one) => one.ready)) throw new Error("одежда не скачалась"); }
  fetch() { return Promise.all([...this.body, ...layers(Outfit.now)].flatMap((item) => Array.from({ length: WEAR[this.game][item].sheets }, (_, i) => download(`wear/${this.game}-${item}-${i}.webp`)))); }
  get look() { return layers(Outfit.now).join(); }
  // Собираем героя в наряде заранее на несколько больших холстов, во время игры остаётся показать кусок.
  // sets: { low: 24 } кадры, снятые вместе с куском фона. clips: { run: 48 } герой без фона, для роликов.
  // Возвращает для каждого кадра [холст, слева, сверху, ширина, высота] и место: для sets рамку в долях кадра, для clips точку на сцене 1280 на 720
  async bake(sets, clips) {
    const worn = layers(Outfit.now), items = [...this.body, ...worn], jobs = [], made = new Map(), all = WEAR[this.game]; await this.load(items);
    // Кусок фона вокруг героя не храним: берём только рамку, где кадр отличается от фона, и добавляем к ней вещи
    for (const [name, count] of Object.entries(sets)) for (let i = 0; i < count; i += 1) {
      const frame = name + number(i), [x, y, w, h, W, H] = TRIM[this.game][frame], at = worn.map((item) => all[item][frame]).filter(Boolean);
      const left = Math.max(0, Math.min(x, ...at.map((a) => a[4]))), top = Math.max(0, Math.min(y, ...at.map((a) => a[5]))), right = Math.min(W, Math.max(x + w, ...at.map((a) => a[4] + a[2]))), bottom = Math.min(H, Math.max(y + h, ...at.map((a) => a[5] + a[3])));
      jobs.push({ frame, photo: true, x: left, y: top, w: Math.ceil((right - left) * SCALE), h: Math.ceil((bottom - top) * SCALE), full: [W, H] });
    }
    for (const [name, count] of Object.entries(clips)) for (let i = 0; i < count; i += 1) {
      const frame = name + number(i), at = items.map((item) => all[item][frame]).filter(Boolean), x = Math.min(...at.map((a) => a[4])), y = Math.min(...at.map((a) => a[5]));
      jobs.push({ frame, x, y, w: Math.ceil((Math.max(...at.map((a) => a[4] + a[2])) - x) * SCALE), h: Math.ceil((Math.max(...at.map((a) => a[5] + a[3])) - y) * SCALE) });
    }
    // раскладываем рядами, между кадрами 2 точки, чтобы соседний не просвечивал по краю
    const canvases = []; let left = 0, top = 0, tall = 0, sheet = 0;
    for (const job of jobs) {
      if (left + job.w > EDGE) { left = 0; top += tall + 2; tall = 0; }
      if (top + job.h > EDGE) { left = top = tall = 0; sheet += 1; }
      Object.assign(job, { left, top, sheet }); left += job.w + 2; tall = Math.max(tall, job.h); (canvases[sheet] ??= { w: 0, h: 0 }).w = Math.max(canvases[sheet].w, left); canvases[sheet].h = Math.max(canvases[sheet].h, top + job.h);
    }
    const contexts = canvases.map(({ w, h }) => { const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h; return canvas.getContext("2d"); });
    // по нескольку за раз: страница между ними успевает ответить на нажатия
    for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map(async ({ frame, x, y, w, h, left, top, sheet, photo, full }) => {
      const image = photo ? await picture(`${frame}.webp`) : await new Promise((done) => { setTimeout(done); }), ctx = contexts[sheet];
      ctx.save(); ctx.beginPath(); ctx.rect(left, top, w, h); ctx.clip(); ctx.translate(left - Math.round(x * SCALE), top - Math.round(y * SCALE));
      if (photo) { ctx.drawImage(image, 0, 0); image.close(); }
      for (const item of photo ? worn : items) put(ctx, this.game, item, frame, SCALE);
      ctx.restore(); made.set(frame, [ctx.canvas, left, top, w, h, ...(photo ? [Math.round(x * SCALE) / SCALE / full[0], Math.round(y * SCALE) / SCALE / full[1], w / SCALE / full[0], h / SCALE / full[1]] : [Math.round(x * SCALE) / SCALE / 2, Math.round(y * SCALE) / SCALE / 2])]);
    }));
    for (const item of items) { for (const image of sheets.get(`${this.game}-${item}`)?.images ?? []) image.close(); sheets.delete(`${this.game}-${item}`); }      // дальше не нужны
    return made;
  }
}
