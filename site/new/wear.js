// Гардероб. Герой нарисован без майки, обуви и ключа, каждая вещь лежит отдельной прозрачной картинкой со всеми кадрами.
// Кадр собираем один раз и держим несколько последних, поэтому на скорость игры одежда почти не влияет.
import { SCALE, file } from "./frames.js";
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
// open(item) решает, открыта ли вещь. Правило ставит тот, кто знает дневник, а без него на герое только начальные вещи
export const Outfit = {
  chosen: saved(), open: () => false,
  can(slot, item) { return item === first()[slot] || this.open(item); },
  get now() { const outfit = first(); for (const slot in outfit) if (this.open(this.chosen[slot])) outfit[slot] = this.chosen[slot]; return outfit; },
  wear(slot, item) { if (!this.can(slot, item)) return; this.chosen[slot] = item; try { localStorage.setItem(KEY, JSON.stringify(this.chosen)); } catch { /* память браузера закрыта: наряд до перезагрузки */ } },
};

const sheets = new Map();                                                // картинки вещей, качаем только надетое
function sheet(game, item) {
  const name = `${game}-${item}`;
  if (!sheets.has(name)) {
    const images = Array.from({ length: WEAR[game][item].sheets }, (_, i) => { const image = new Image(); image.src = file(`wear/${name}-${i}.webp`); return image; }), entry = { images, ready: false };
    entry.loading = Promise.all(images.map((image) => image.decode())).then(() => { entry.ready = true; }, () => { sheets.delete(name); }); sheets.set(name, entry);
  }
  return sheets.get(name);
}
// Рисует одну вещь (или тело) на своём месте. Если на этом кадре её не видно, рисовать нечего
function put(ctx, game, item, frame, k = 1) {
  const at = WEAR[game][item][frame], { images, ready } = sheet(game, item);
  if (at && ready) ctx.drawImage(images[at[6]], at[0] * SCALE, at[1] * SCALE, at[2] * SCALE, at[3] * SCALE, at[4] * k, at[5] * k, at[2] * k, at[3] * k);
  return ready;
}

const KEEP = 6;                                                          // сколько собранных кадров держим
export class Dresser {
  constructor(game) { this.game = game; this.made = []; this.body = WEAR[game].body ? ["body"] : []; }
  // Без одежды героя не показываем: не скачалось что-то, значит кадры ещё не готовы, игра попробует снова
  async load() { const items = [...this.body, ...layers(Outfit.now)].map((item) => sheet(this.game, item)); await Promise.all(items.map((one) => one.loading)); if (!items.every((one) => one.ready)) throw new Error("одежда не скачалась"); }
  // Нынешний наряд. Пока новая вещь качается, герой остаётся в прежнем
  get items() { const wanted = layers(Outfit.now); if (!this.worn || wanted.every((item) => sheet(this.game, item).ready)) this.worn = wanted; return this.worn; }
  // Герой поверх ролика: тело и вещи своими слоями. Кадры сняты в 2560 на 1440, сцена 1280 на 720
  paint(ctx, name, i) { const frame = name + String(i).padStart(2, "0"); for (const item of [...this.body, ...this.items]) put(ctx, this.game, item, frame, 0.5); }
  // Собранный кадр. image: тело вместе с куском фона. Без него тело тоже слой, а box говорит, какую часть сцены собрать
  frame(name, image, box = [0, 0, image?.naturalWidth, image?.naturalHeight]) {
    const items = image ? this.items : [...this.body, ...this.items];
    const key = `${name} ${items}`, old = this.made.findIndex((one) => one.key === key);
    if (old >= 0) { const [one] = this.made.splice(old, 1); this.made.push(one); return one.canvas; }
    const canvas = this.made.length < KEEP ? document.createElement("canvas") : this.made.shift().canvas, ctx = canvas.getContext("2d");
    const size = image ? 1 : SCALE; canvas.width = Math.round(box[2] * size); canvas.height = Math.round(box[3] * size); if (image) ctx.drawImage(image, 0, 0); else ctx.translate(-box[0] * SCALE, -box[1] * SCALE);
    let whole = true;
    for (const item of items) whole = put(ctx, this.game, item, name, SCALE) && whole;
    this.made.push({ key: whole ? key : "", canvas });
    return canvas;
  }
}
