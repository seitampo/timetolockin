// Общее для новых игр: готовые кадры из Blender, показ нужного кадра и подгонка картинки под экран.
// Живого 3D в браузере нет, поэтому игра идёт и на слабом телефоне.
export const W = 1280, H = 720;                                          // размер сцены, в этих координатах всё и рисуем
const url = (name) => new URL(`img/${name}.webp`, import.meta.url).href;

export class Frames {
  constructor(sets, dresser = null, dressed = []) { this.dresser = dresser; this.dressed = new Set(dressed); this.sets = sets; this.images = {}; this.ready = false; }     // sets: { low: 24 } это low00 ... low23, dressed: наборы, где на героя надо надеть вещи
  load() {
    this.loading ??= Promise.all(Object.entries(this.sets).flatMap(([name, count]) => {
      this.images[name] = [];
      return Array.from({ length: count }, async (_, i) => { const image = new Image(); image.src = url(`${name}${String(i).padStart(2, "0")}`); await image.decode(); this.images[name][i] = image; });
    })).then(() => this.dresser?.load()).then(() => { this.ready = true; }, () => { this.loading = null; });          // не скачалось: следующий кадр попробует ещё раз
    return this.loading;
  }
  image(name, i) { const image = this.images[name][i]; return this.dressed.has(name) ? this.dresser.frame(name + String(i).padStart(2, "0"), image) : image; }
  // position дробный. smooth смешивает соседние кадры: годится там, где они почти одинаковы, иначе картинка двоится
  draw(ctx, name, position, [x, y, w, h] = [0, 0, W, H], { loop = false, smooth = false, alpha = 1 } = {}) {
    const n = this.images[name].length, p = loop ? ((position % n) + n) % n : Math.max(0, Math.min(n - 1, position)), i = Math.floor(p), part = p - i, was = ctx.globalAlpha;
    ctx.globalAlpha = was * alpha; ctx.drawImage(this.image(name, smooth ? i : Math.round(p) % n), x, y, w, h);
    if (smooth && part > 0.02) { ctx.globalAlpha = was * alpha * part; ctx.drawImage(this.image(name, (i + 1) % n), x, y, w, h); }
    ctx.globalAlpha = was;
  }
}

// Сцена, где едет вся картинка, лежит роликом: так она и чёткая, и лёгкая. Ролик рисуем на том же canvas
export class Clip {
  constructor(name) { this.name = name; }
  load() {
    this.loading ??= (async () => {
      const video = document.createElement("video"), type = video.canPlayType('video/mp4; codecs="avc1.640028"') ? "mp4" : "webm";
      video.muted = video.playsInline = true; video.preload = "auto";
      const answer = await fetch(new URL(`img/${this.name}.${type}`, import.meta.url)); if (!answer.ok) throw new Error(answer.status);
      video.src = URL.createObjectURL(await answer.blob()); video.load(); this.video = video;
      const seen = (_, about) => { this.shown = about.mediaTime; video.requestVideoFrameCallback(seen); }; video.requestVideoFrameCallback?.(seen);
    })().catch(() => { this.loading = null; });
    return this.loading;
  }
  // false значит, что ролик не загрузился или браузер не дал его включить: игра идёт дальше без него
  play() { if (!this.video) return false; this.stuck = false; this.video.currentTime = 0; this.video.playbackRate = 1; this.video.play().catch(() => { this.stuck = true; }); return true; }
  stop() { this.video?.pause(); }
  get frame() { return Math.max(0, Math.round((this.shown ?? this.video.currentTime - 0.02) * 24)); }        // какой кадр сейчас на экране, чтобы герой поверх ролика шёл в ногу
  get over() { return this.stuck || this.video.ended; }
  draw(ctx) { if (this.video.readyState >= 2) ctx.drawImage(this.video, 0, 0, W, H); }
}

// Картинка закрывает весь экран. Если экран узкий, края обрезаются, а место focus (доля ширины) остаётся видно.
// side: сколько запасной картинки нарисовано слева и справа от сцены. На широком окне видно её, а верх и низ не срезаются
export function cover(ctx, w, h, focus, side = 0) {
  const k = Math.max(w / (W + 2 * side), h / H), left = Math.min(side * k, Math.max(w - (W + side) * k, w / 2 - focus * W * k));
  ctx.imageSmoothingQuality = "high"; ctx.translate(left, (h - H * k) / 2); ctx.scale(k, k);
}

export const near = (value, goal, dt, speed) => value + (goal - value) * (1 - Math.exp(-dt * speed));

// Докуда человек дошёл: 0 исходное положение, 1 его личная цель. Пробный повтор герой тоже повторяет
export function reach(coach, time) {
  if (!coach) return 0.5 - 0.5 * Math.cos(time * 1.3);                    // на экране результата герой двигается сам
  if (coach.mistake || !["trial", "work"].includes(coach.phase)) return 0;
  return Math.max(0, Math.min(1, coach.progress / (coach.phase === "work" ? 0.85 : 1)));
}
export const preparing = (coach) => Boolean(coach) && ["setup", "still", "trial"].includes(coach.phase);

// Человечек справа показывает, как встать и что сделать
export function showHow(ctx, w, h, frames, coach, time) {
  const size = Math.min(w, h) * 0.36, x = w - size - Math.max(14, w * 0.03), y = (h - size) * 0.3, wave = coach.phase === "trial" ? Math.max(0, Math.min(1, 1.4 * Math.sin(time * 1.7 - 1) + 0.5)) * 12 : 0;
  ctx.save(); ctx.fillStyle = "#e6e9ff"; ctx.beginPath(); ctx.roundRect(x, y, size * 0.98, size * 1.04, size * 0.12); ctx.fill();
  if (coach.side === "right") { ctx.translate(2 * x + size * 0.98, 0); ctx.scale(-1, 1); }      // картинка как в зеркале
  frames.draw(ctx, "how", wave, [x + size * 0.05, y + size * 0.04, size * 0.88, size * 0.98]); ctx.restore();
}

export function loading(ctx, w, h) { ctx.fillStyle = "#fff"; ctx.font = `600 ${Math.round(Math.min(w, h) * 0.06)}px "Golos Text", system-ui, sans-serif`; ctx.textAlign = "center"; ctx.fillText("Загружаю картинки…", w / 2, h / 2); }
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
