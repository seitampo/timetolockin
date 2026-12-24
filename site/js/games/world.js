import { words } from "../i18n.js";
// Общее для всех игр: цвета мира, места по уровням, облака, звёзды и мелкие помощники рисования.

// У каждого упражнения свой цветной мир
const WORLDS = {
  seated: { skyTop: "#ffc21a", skyLow: "#ffe27a", sun: "#fff6d2", far: "#ff9f2e", mid: "#f47a1f", near: "#d9541a", cloud: "#fffaf0", cloudShade: "#ffe3b0" },
  raise: { skyTop: "#2f6df6", skyLow: "#9ed4ff", sun: "#eaf6ff", far: "#6ea8f5", mid: "#3f7be6", near: "#17318f", water: "#1b3fb8", waterLow: "#0f2470", cloud: "#ffffff", cloudShade: "#d3e8ff" },
  squat: { skyTop: "#0c8f62", skyLow: "#5fd08a", sun: "#d8ffc2", far: "#2fae73", mid: "#0f7f57", near: "#075b42", water: "#0a6b5c", waterLow: "#043b3a", cloud: "#c9f7bd", cloudShade: "#93df9f" },
  arm_side: { skyTop: "#ff7fa8", skyLow: "#ffd9c2", sun: "#fff3d6", far: "#f0729c", mid: "#c94f86", near: "#8c2f68", water: "#d9487f", waterLow: "#7d2160", cloud: "#fff4f4", cloudShade: "#ffc9d2" },
  arm_back: { skyTop: "#7a45e0", skyLow: "#d9a8ff", sun: "#ffe9b8", far: "#9a63ea", mid: "#6a37c8", near: "#3d1c8a", cloud: "#f3e6ff", cloudShade: "#cfaef7" },
  fist: { skyTop: "#12b3c7", skyLow: "#a5f0e4", sun: "#fff7c9", far: "#38c6d0", mid: "#0f97ab", near: "#0a6d85", water: "#0e9fb5", waterLow: "#08718a", cloud: "#f2fffb", cloudShade: "#bfeee6" },
  pinch: { skyTop: "#ff8a2b", skyLow: "#ffd889", sun: "#fff2cc", far: "#f5742a", mid: "#d4531d", near: "#8f3112", cloud: "#fff6e6", cloudShade: "#ffd7a3" },
};
// Каждый уровень меняет время суток или погоду: все цвета мира смешиваются с одним общим.
// Розовый и рыжий с зелёным дают грязно-серый, поэтому для болота у таких мест свои цвета (squat)
export const PLACES = words([
  { name: "Ясный день" },
  { name: "Розовое утро", mix: "#ff9ec4", k: 0.22, squat: { mix: "#7ff0d0", k: 0.2, skyTop: "#ff9ec4", skyLow: "#ffe3c9" } },
  { name: "Золотой час", mix: "#ff7a00", k: 0.28, raise: { mix: "#7a3cff", k: 0.12, skyTop: "#f78a2e", skyLow: "#ffe09a" }, squat: { mix: "#ffe100", k: 0.22, skyTop: "#f7a51c", skyLow: "#ffe58a" } },
  { name: "Закат", mix: "#d81e63", k: 0.36, squat: { mix: "#123a8c", k: 0.3, skyTop: "#b8326e", skyLow: "#ffb067" } },
  { name: "Сумерки", mix: "#3a2a9e", k: 0.45, skyTop: "#3b2ba0", skyLow: "#ff9a86", sun: "#ffd9b8" },
  { name: "Звёздная ночь", mix: "#0a1452", k: 0.6, skyTop: "#0a1550", skyLow: "#4257c4", sun: "#f6f1cf", stars: true },
  { name: "Северное сияние", mix: "#002c4a", k: 0.6, skyTop: "#021f38", skyLow: "#0f7f7c", sun: "#e6fbe9", stars: true, aurora: true },
  { name: "Снегопад", mix: "#cfe0ff", k: 0.42, snow: true },
]);

function blend(a, b, k) {
  const part = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * k).toString(16).padStart(2, "0")).join("")}`;
}

// Псевдослучайное число по номеру: облака и звёзды всегда стоят на своих местах
export const fixed = (i, salt = 1) => { const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return x - Math.floor(x); };
export const ease = (from, to, dt, speed) => from + (to - from) * (1 - Math.exp(-dt * speed));
const wrap = (x, span) => ((x % span) + span) % span;
export function shape(ctx, color, draw) { ctx.fillStyle = color; ctx.beginPath(); draw(); ctx.fill(); }
export function stroke(ctx, color, width, draw) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); draw(); ctx.stroke(); }

// Насколько высоко сейчас должен быть герой игры: 0 внизу, 1 на личной цели. После ошибки он опускается.
export function heroGoal(coach, limit = 1.1) { return coach && coach.range && !coach.mistake ? Math.max(0, Math.min(limit, coach.progress)) : 0; }

export class World {
  constructor(exercise, level = 1) {
    const place = PLACES[(level - 1) % PLACES.length];
    this.place = { ...place, ...place[exercise] }; this.time = 0; this.distance = 0;
    this.color = Object.fromEntries(Object.entries(WORLDS[exercise]).map(([key, value]) => [key, this.place.mix ? blend(value, this.place.mix, this.place.k) : value]));
    for (const key of ["skyTop", "skyLow", "sun"]) if (this.place[key]) this.color[key] = this.place[key];
  }
  move(dt, speed) { this.time += dt; this.distance += speed * dt; }

  sky(ctx, w, h, { sunX = 0.74, sunY = 0.34, sunSize = 0.2 } = {}) {
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.85), size = Math.min(h, w * 1.3);
    g.addColorStop(0, this.color.skyTop); g.addColorStop(1, this.color.skyLow); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    if (this.place.aurora) this._aurora(ctx, w, h);
    if (this.place.stars) for (let i = 0; i < 70; i += 1) { ctx.globalAlpha = 0.45 + 0.4 * Math.sin(this.time * (1 + fixed(i, 4)) + i); shape(ctx, "#ffffff", () => ctx.arc(fixed(i) * w, fixed(i, 2) * h * 0.6, 1 + fixed(i, 5) * 1.8, 0, 7)); }
    ctx.globalAlpha = 1; shape(ctx, this.color.sun, () => ctx.arc(w * sunX, h * sunY, size * sunSize, 0, 7));
  }
  _aurora(ctx, w, h) {
    for (const [i, color] of ["#3dffb0", "#7aa8ff"].entries()) {
      ctx.globalAlpha = 0.28; shape(ctx, color, () => {
        for (let x = 0; x <= w; x += 20) ctx.lineTo(x, h * (0.1 + i * 0.12) + Math.sin((x / w) * 5 + this.time * 0.3 + i * 2) * h * 0.06);
        for (let x = w; x >= 0; x -= 20) ctx.lineTo(x, h * (0.27 + i * 0.12) + Math.sin((x / w) * 6 + this.time * 0.25 + i) * h * 0.07);
      });
    }
    ctx.globalAlpha = 1;
  }

  // Плавная гряда: дальние едут медленнее ближних, поэтому картинка кажется глубокой
  ridge(ctx, w, h, y, size, color, { speed = 0.2, wave = 2, salt = 0 } = {}) {
    const top = (x) => { const q = (x + this.distance * speed) / h; return y + Math.sin(q * wave + salt) * size + Math.sin(q * wave * 2.3 + salt * 2) * size * 0.4; };
    shape(ctx, color, () => { ctx.moveTo(0, h); for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, top(x)); ctx.lineTo(w + 12, h); });
  }

  // Кучевое облако с ровным низом и тенью
  cloud(ctx, x, y, s) {
    const parts = [[-1.5, -0.35, 0.55], [-0.75, -0.75, 0.8], [0.25, -0.95, 1], [1.15, -0.55, 0.72], [1.8, -0.28, 0.45]];
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const body = () => { ctx.roundRect(-2.05, -0.62, 4.3, 0.62, 0.31); for (const [cx, cy, r] of parts) { ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, 7); } };
    ctx.beginPath(); ctx.rect(-3, -3, 6, 3); ctx.clip();
    shape(ctx, this.color.cloudShade, body); ctx.translate(-0.12, -0.24); shape(ctx, this.color.cloud, body);
    ctx.restore();
  }
  clouds(ctx, w, h, { count = 5, top = 0.08, bottom = 0.5, size = 0.05, speed = 0.12, salt = 7 } = {}) {
    const unit = Math.min(h, w * 1.2) * size, span = w + unit * 8;
    for (let i = 0; i < count; i += 1) {
      const s = unit * (0.7 + fixed(i, salt) * 0.8);
      this.cloud(ctx, wrap((i + fixed(i, salt + 1) * 0.6) * (span / count) - this.distance * speed * (0.6 + s / unit / 2), span) - unit * 4, h * (top + fixed(i, salt + 2) * (bottom - top)), s);
    }
  }
  weather(ctx, w, h) {
    if (!this.place.snow) return;
    for (let i = 0; i < 60; i += 1) shape(ctx, "#ffffff", () => ctx.arc(wrap(fixed(i, 11) * w + Math.sin(this.time + i) * 18, w), (fixed(i, 12) * h + this.time * (30 + fixed(i, 13) * 40)) % h, 1.6 + fixed(i, 14) * 2.6, 0, 7));
  }
}

export function drawStar(ctx, x, y, r, turn = 0, color = "#ffffff") {
  shape(ctx, color, () => { for (let i = 0; i < 10; i += 1) { const q = i % 2 ? r * 0.5 : r, a = (i * Math.PI) / 5 - Math.PI / 2 + turn; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } });
}

// Кольцо вокруг героя: сколько ещё держать
export function holdRing(ctx, x, y, r, share, width) {
  if (share <= 0) return;
  stroke(ctx, "rgba(255,255,255,.35)", width, () => ctx.arc(x, y, r, 0, 7));
  stroke(ctx, "#ffffff", width, () => ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, share)));
}

// Искры, которые разлетаются при успехе
export class Sparks {
  constructor() { this.items = []; }
  burst(x, y, count = 14, power = 200, colors = ["#ffffff", "#ffe04a", "#ff5a36"]) {
    for (let i = 0; i < count; i += 1) { const a = Math.random() * 6.28, v = power * (0.4 + Math.random()); this.items.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, size: 5 + Math.random() * 7, color: colors[i % colors.length] }); }
  }
  draw(ctx, dt, drift = 0) {
    this.items = this.items.filter((s) => (s.life -= dt * 1.1) > 0);
    for (const s of this.items) { s.x += (s.vx - drift) * dt; s.y += s.vy * dt; s.vy += 160 * dt; ctx.globalAlpha = Math.min(1, s.life * 1.6); drawStar(ctx, s.x, s.y, s.size, s.life * 4, s.color); }
    ctx.globalAlpha = 1;
  }
}
