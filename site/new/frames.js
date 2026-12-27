// Общее для новых игр: готовые кадры из Blender, показ нужного кадра и подгонка картинки под экран.
// Живого 3D в браузере нет, поэтому игра идёт и на слабом телефоне.
import { TV } from "../js/device.js";
export const W = 1280, H = 720;                                          // размер сцены, в этих координатах всё и рисуем
// Кадры лежат в двух размерах: 2560 для ноутбука и телевизора, 1600 для телефона, планшета и телевизора, чтобы хватало памяти
const SMALL = TV || matchMedia("(pointer: coarse)").matches || Math.max(screen.width, screen.height) * devicePixelRatio < 1700;
export const SCALE = SMALL ? 0.625 : 1;                                 // во сколько раз картинки меньше снятых
export const PICTURES = Boolean(import.meta.url);                       // в файле без интернета своего адреса у кода нет, и картинок рядом тоже
export const file = (name) => new URL(`img/${SMALL ? "s/" : ""}${name}`, import.meta.url).href;

// Скачиваем один раз и держим сжатым: это несколько мегабайт. Распакованная игра занимает сотни, поэтому распаковываем только ту, в которую играют
const blobs = new Map();
export function download(name) {
  if (!blobs.has(name)) blobs.set(name, fetch(file(name)).then((answer) => { if (!answer.ok) throw new Error(`${name}: ${answer.status}`); return answer.blob(); }).catch((error) => { blobs.delete(name); throw error; }));
  return blobs.get(name);
}
// Картинку распаковываем заранее и в фоне. Обычную браузер распаковывает в тот миг, когда она впервые нужна, и игра спотыкается
export const picture = async (name) => createImageBitmap(await download(name));
export const number = (i) => String(i).padStart(2, "0");

const wipe = (worn) => { for (const [canvas] of worn?.values() ?? []) canvas.width = canvas.height = 0; };     // холст без размера не занимает памяти

export class Frames {
  // sets: { low: 24 } это low00 ... low23. dressed: наборы, где на героя надо надеть вещи. clips: { run: 48 } герой для роликов, только слоями
  constructor(sets, dresser = null, dressed = [], clips = {}) { this.dresser = dresser; this.dressed = new Set(dressed); this.sets = sets; this.clips = clips; this.images = {}; this.ready = false; }
  // Только скачать, чтобы потом игра началась быстро
  fetch() { return Promise.all([...Object.entries(this.sets).flatMap(([name, count]) => Array.from({ length: count }, (_, i) => download(`${name}${number(i)}.webp`))), this.dresser?.fetch()]).catch(() => {}); }
  // Началась другая игра: отдаём память
  free() {
    this.wanted = false; if (this.busy || !this.ready) return;
    for (const images of Object.values(this.images)) for (const image of images) image.close();
    wipe(this.worn); this.images = {}; this.worn = this.loading = null; this.ready = false;
  }
  // Распаковать всё для игры. Если герой переоделся, собирает его заново, а до конца сборки остаётся прежний
  load() {
    this.wanted = true; if (this.busy || (this.ready && !this.stale) || performance.now() < this.retry) return this.loading;
    this.busy = true; this.look = this.dresser?.look;
    const plain = Object.entries(this.sets).filter(([name]) => !this.dressed.has(name) && !this.images[name]);
    this.loading = Promise.all([this.dress(), ...plain.map(async ([name, count]) => { this.images[name] = await Promise.all(Array.from({ length: count }, (_, i) => picture(`${name}${number(i)}.webp`))); })])
      .then(() => { this.ready = true; }, () => { this.retry = performance.now() + 3000; })      // не скачалось: попробуем ещё раз через 3 секунды
      .then(() => { this.busy = false; if (!this.wanted) this.free(); });
    return this.loading;
  }
  async dress() {
    if (!this.dresser) return;
    const before = this.worn;
    this.worn = await this.dresser.bake(Object.fromEntries([...this.dressed].map((name) => [name, this.sets[name]])), this.clips); wipe(before);
  }
  get stale() { return this.look !== this.dresser?.look; }                // герой ещё в старом наряде
  // Что рисовать: картинка и какой её кусок
  part(name, i) { if (this.dressed.has(name)) return this.worn.get(name + number(i)); const image = this.images[name][i]; return [image, 0, 0, image.width, image.height, 0, 0, 1, 1]; }
  // Один кадр в рамку. От кадра с героем храним только ту часть, что отличается от фона, последние четыре числа говорят, где она в рамке (в долях)
  put(ctx, name, i, x, y, w, h) { const [image, sx, sy, sw, sh, left, top, wide, high] = this.part(name, i); ctx.drawImage(image, sx, sy, sw, sh, x + left * w, y + top * h, wide * w, high * h); }
  // position дробный. smooth смешивает соседние кадры: годится там, где они почти одинаковы, иначе картинка двоится
  draw(ctx, name, position, [x, y, w, h] = [0, 0, W, H], { loop = false, smooth = false, alpha = 1 } = {}) {
    const n = this.sets[name], p = loop ? ((position % n) + n) % n : Math.max(0, Math.min(n - 1, position)), i = Math.floor(p), part = p - i, was = ctx.globalAlpha;
    ctx.globalAlpha = was * alpha; this.put(ctx, name, smooth ? i : Math.round(p) % n, x, y, w, h);
    if (smooth && part > 0.02) { ctx.globalAlpha = was * alpha * part; this.put(ctx, name, (i + 1) % n, x, y, w, h); }
    ctx.globalAlpha = was;
  }
  // Поворот вокруг точки pivot. angles: куда смотрит каждый кадр. Соседние кадры доворачиваем друг к другу, и поворот идёт без ступенек
  swing(ctx, name, position, [x, y, w, h], pivot, angles, { alpha = 1, add = false } = {}) {
    const p = Math.max(0, Math.min(angles.length - 1, position)), i = Math.min(angles.length - 2, Math.floor(p)), part = p - i, angle = angles[i] + (angles[i + 1] - angles[i]) * part;
    for (const [j, share] of [[i, add ? 1 - part : 1], [i + 1, part]]) {
      if (share < 0.01) continue;
      ctx.save(); ctx.globalAlpha *= alpha * share; ctx.translate(...pivot); ctx.rotate(angle - angles[j]); ctx.translate(-pivot[0], -pivot[1]); this.put(ctx, name, j, x, y, w, h); ctx.restore();
    }
  }
  // Герой поверх ролика. path: для каждого кадра ролика номер снятой позы и на сколько её сдвинуть. Ролик идёт в 60 кадров, позы сняты в 24
  over(ctx, name, path, frame) { const [pose, dx, dy] = path[Math.max(0, Math.min(path.length - 1, frame))]; this.cut(ctx, name, pose, dx, dy); }
  // Герой без фона, позы по кругу. Между соседними разница в пару точек, поэтому плавный переход не двоится
  round(ctx, name, position) {
    const n = this.clips[name], i = Math.floor(position), part = position - i, was = ctx.globalAlpha; this.cut(ctx, name, i % n);
    if (part > 0.02) { ctx.globalAlpha = was * part; this.cut(ctx, name, (i + 1) % n); ctx.globalAlpha = was; }
  }
  cut(ctx, name, pose, dx = 0, dy = 0) { const [image, sx, sy, sw, sh, x, y] = this.worn.get(name + number(pose)); ctx.drawImage(image, sx, sy, sw, sh, x + dx, y + dy, sw / (2 * SCALE), sh / (2 * SCALE)); }
}

// Часть телевизоров показывает видео мимо страницы, и на холст попадает пустота. Тогда ролик не нужен, герой остаётся в зале
function empty(canvas) { const small = document.createElement("canvas"); small.width = small.height = 8; const ctx = small.getContext("2d"); ctx.drawImage(canvas, 0, 0, 8, 8); return ctx.getImageData(0, 0, 8, 8).data.every((v, i) => i % 4 === 3 || v < 3); }
let plate = null;                                                        // кадр ролика. Одновременно идёт один ролик, холст на всех общий
// Сцена, где едет вся картинка, лежит роликом: так она и чёткая, и лёгкая. Ролик рисуем на том же canvas
export class Clip {
  constructor(name, rate = 60) { this.name = name; this.rate = rate; }
  get file() { return `${this.name}.${document.createElement("video").canPlayType('video/mp4; codecs="avc1.640033"') ? "mp4" : "webm"}`; }
  fetch() { return download(this.file).catch(() => {}); }
  free() { this.wanted = false; if (!this.video) return; this.stop(); URL.revokeObjectURL(this.video.src); this.video.removeAttribute("src"); this.video.load(); this.video = this.loading = null; }
  load() {
    this.wanted = true; this.loading ??= (async () => {
      const video = document.createElement("video");
      video.muted = video.playsInline = true; video.preload = "auto";
      const blob = await download(this.file); if (!this.wanted) { this.loading = null; return; }        // пока качалось, началась другая игра
      video.src = URL.createObjectURL(blob); video.load(); this.video = video;
      const seen = (_, about) => { this.keep(about.mediaTime); video.requestVideoFrameCallback(seen); }; video.requestVideoFrameCallback?.(seen);
    })().catch(() => { this.loading = null; });
    return this.loading;
  }
  // Кадр ролика вместе с его номером: герой рисуется по этому номеру и не расходится с залом ни на кадр
  keep(time) {
    const { video } = this; if (!video.videoWidth || !(time >= 0)) return; plate ??= document.createElement("canvas"); if (plate.width !== video.videoWidth) { plate.width = video.videoWidth; plate.height = video.videoHeight; }
    plate.getContext("2d").drawImage(video, 0, 0); if (this.blind === undefined) this.blind = empty(plate); this.frame = Math.round(time * this.rate); this.shown = true;
  }
  // false значит, что ролик не загрузился или браузер не дал его включить: игра идёт дальше без него
  play() { if (!this.video || this.blind) return false; this.stuck = this.shown = this.held = false; this.frame = this.waited = 0; if (this.video.currentTime) this.video.currentTime = 0; this.speed = 1; this.video.play().catch(() => { this.stuck = true; }); return true; }
  stop() { this.video?.pause(); }
  hold(on) { if (on === this.held) return; this.held = on; if (on) this.stop(); else if (!this.over) this.video.play().catch(() => { this.stuck = true; }); }      // занятие на паузе, и ролик тоже
  rewind() { if (this.video) this.video.currentTime = 0; }                // заранее, чтобы следующий пуск был сразу
  set speed(rate) { try { if (this.video.playbackRate !== rate) this.video.playbackRate = rate; } catch { /* браузер другую скорость не умеет: герой бежит как обычно */ } }
  get over() { return this.stuck || this.blind || !this.video || this.video.ended; }
  // Полторы секунды нет ни одного нового кадра: браузер ролик не играет, и ждать его конца бесполезно
  draw(ctx, dt) {
    const { frame } = this; this.waited = frame === this.last ? this.waited + dt : 0; this.last = frame; if (this.waited > 1.5) this.stuck = true;
    if (!this.video.requestVideoFrameCallback && this.video.readyState >= 2) this.keep(this.video.currentTime); if (this.shown) ctx.drawImage(plate, 0, 0, W, H); return this.shown;
  }
}

// То же самое без видео, для телевизора. Он обычно играет только одно видео сразу, а оно занято картинкой с телефона.
// Кадры лежат подряд в одном файле (tools/scenes/reel.py), распаковываем их на несколько вперёд, а показанные сразу выбрасываем
const AHEAD = 6, WAITING = 3;                                             // столько кадров распаковано во время показа и пока ролик ждёт своей очереди
export class Reel {
  constructor(name, rate = 30) { this.name = name; this.rate = rate; this.images = new Map(); this.every = 1; }
  fetch() { return download(`${this.name}.reel`).catch(() => {}); }
  load() {
    this.wanted = true; this.loading ??= (async () => {
      const blob = await download(`${this.name}.reel`), numbers = async (from, count) => { const view = new DataView(await new Response(blob.slice(from, from + 4 * count)).arrayBuffer()); return Array.from({ length: count }, (_, i) => view.getUint32(4 * i, true)); };
      const [count] = await numbers(0, 1), sizes = await numbers(4, count); let at = 4 + 4 * count;
      this.parts = sizes.map((size) => blob.slice(at, at += size, "image/webp")); this.rewind();
    })().catch(() => { this.loading = null; });
    return this.loading;
  }
  free() { this.wanted = false; this.parts = this.loading = null; this.clear(() => false); }
  clear(keep) { for (const [i, image] of this.images) if (!keep(i)) { image?.close?.(); this.images.delete(i); } }          // null: ещё распаковывается
  get step() { return this.every * Math.max(1, Math.round(this.speed)); }  // берём каждый такой кадр: на двойной скорости или на слабом телевизоре через один
  // Распаковываем кадры от first и дальше. Кадр, который за это время стал не нужен, сразу отдаём
  ahead(first, count = AHEAD) {
    const { parts, step } = this; if (!parts || !this.wanted) return;
    const need = Array.from({ length: count }, (_, i) => first + i * step).filter((i) => i < parts.length); this.clear((i) => need.includes(i) || (this.images.get(i) && i >= first && i < first + count));
    for (const i of need) if (!this.images.has(i)) {
      this.images.set(i, null);
      createImageBitmap(parts[i]).then((image) => { if (this.parts === parts && this.images.get(i) === null) this.images.set(i, image); else image.close(); }, () => { if (this.parts === parts) this.images.delete(i); });
    }
  }
  play() { if (!this.parts) return false; this.time = this.waited = this.late = this.frame = 0; this.speed = 1; this.held = this.stuck = false; this.now = -1; this.ahead(0); return true; }
  stop() { this.held = true; }
  hold(on) { this.held = on; }
  rewind() { this.now = -1; this.speed = 1; this.ahead(0, WAITING); }
  get over() { return this.stuck || !this.parts || this.time * this.rate >= this.parts.length; }
  // Идёт по часам, но не дальше распакованного. Телевизор не успевает: дальше берём кадры реже. Кадра нет полторы секунды: идём дальше без перебежки
  draw(ctx, dt) {
    if (!this.parts) return false;
    const last = this.parts.length - 1, goal = Math.min(last, Math.floor((this.time + (this.held ? 0 : dt * this.speed)) * this.rate));
    let next = goal; while (next > this.now && !this.images.get(next)) next -= 1;
    if (goal - next < this.step) this.time += this.held || next < 0 ? 0 : dt * this.speed; else { this.time = Math.max(this.time, (next + this.step - 0.01) / this.rate); if (this.speed === 1 && (this.late += dt) > 0.3 && this.every < 4) { this.every += 1; this.late = 0; } }
    this.waited = next > this.now || this.held || goal === this.now ? 0 : this.waited + dt; if (this.waited > 1.5) this.stuck = true;
    if (next > this.now) { this.now = next; this.frame = Math.round(next * 60 / this.rate); this.ahead(next); }
    const image = this.images.get(this.now); if (image) ctx.drawImage(image, 0, 0, W, H);
    return Boolean(image);
  }
}
export const film = (name) => TV ? new Reel(name) : new Clip(name);

// Картинка закрывает весь экран. Если экран узкий, края обрезаются, а место focus (доля ширины) остаётся видно.
// side: сколько запасной картинки нарисовано слева и справа от сцены. На широком окне видно её, а верх и низ не срезаются
export function cover(ctx, w, h, focus, side = 0) {
  const k = Math.max(w / (W + 2 * side), h / H), left = Math.min(side * k, Math.max(w - (W + side) * k, w / 2 - focus * W * k));
  ctx.imageSmoothingQuality = k * ctx.canvas.width / w < (TV ? 1 : 1.4) * SCALE ? "medium" : "low";       // уменьшать надо аккуратно, а почти один к одному хватает простого и быстрого. Старый браузер телевизора на medium рисовал 5 кадров в секунду вместо 60
  ctx.translate(left, (h - H * k) / 2); ctx.scale(k, k);
}

// Видеокарта не успевает: один раз снижаем чёткость холста, плавность важнее. 90 кадров подряд в среднем дольше 24 мс
export const pace = { ratio: 2.5, sum: 0, count: 0, tick(dt) { this.sum += dt; if (++this.count < 90) return; if (this.sum / this.count > 0.024) this.ratio = 1.5; this.sum = this.count = 0; } };

export const near = (value, goal, dt, speed) => value + (goal - value) * (1 - Math.exp(-dt * speed));

// Докуда человек дошёл: 0 исходное положение, 1 его личная цель. Пробный повтор герой тоже повторяет
export function reach(coach, time) {
  if (!coach) return 0.5 - 0.5 * Math.cos(time * 1.3);                    // на экране результата герой двигается сам
  if (coach.mistake || !["trial", "work"].includes(coach.phase)) return 0;
  return Math.max(0, Math.min(1, coach.progress / (coach.phase === "work" ? 0.85 : 1)));
}
export const preparing = (coach) => Boolean(coach) && ["setup", "still", "trial"].includes(coach.phase);

export function loading(ctx, w, h) { ctx.fillStyle = "#fff"; ctx.font = `600 ${Math.round(Math.min(w, h) * 0.06)}px "Golos Text", system-ui, sans-serif`; ctx.textAlign = "center"; ctx.fillText("Загружаю картинки…", w / 2, h / 2); }
// Кадр с ошибкой меньше обычного, и прежний герой выглядывал бы из-под него. Поэтому, пока один проявляется, другой исчезает
export const fading = (sad) => Math.min(1, 2 - 2 * sad);
export function dim(ctx, w, h, amount) { if (amount < 0.01) return; ctx.fillStyle = `rgba(16,10,44,${0.5 * amount})`; ctx.fillRect(0, 0, w, h); }

export class Confetti {
  constructor() { this.list = null; }
  draw(ctx, dt) {
    const colors = ["#ffd23d", "#ff4f6a", "#35d0c0", "#7a6cff", "#ffffff"];
    this.list ??= Array.from({ length: 110 }, (_, i) => ({ x: Math.random() * (W + 320) - 160, y: -Math.random() * H, v: 200 + Math.random() * 220, a: Math.random() * 6, s: 3 + Math.random() * 5, c: colors[i % 5] }));
    for (const bit of this.list) {
      bit.y += bit.v * dt; bit.a += dt * bit.s; ctx.fillStyle = bit.c; ctx.save(); ctx.translate(bit.x + Math.sin(bit.a) * 14, bit.y); ctx.rotate(bit.a); ctx.scale(1, Math.cos(bit.a * 1.7)); ctx.fillRect(-9, -5, 18, 10); ctx.restore();
    }
  }
}
