// Экран выбора режима. Слева комната героя: одна широкая картинка вокруг зрителя, камера в ней поворачивается. Картинку на экран проецирует видеокарта, поэтому поворот выглядит настоящим.
// Справа три листа с упражнениями. Они выезжают справа один за другим, пока камера поворачивается, и закрывают комнату. Нет WebGL: листы те же, а комната просто сдвигается.
import { muralSheet } from "./mural.js";

const RAD = Math.PI / 180, FROM = -95, WIDE = 135, TALL = 56;          // комната: где начинается и сколько в ней градусов
const HERO = [-42.5, -20.5, 19, 36.5], HERO_AT = -32.5, HOP = { frames: 48, row: 8, seconds: 1.6, rest: 1.3 };      // кусок комнаты с героем (левый край, низ, ширина, высота), середина героя и кадры, где он подпрыгивает
const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
const MOVES = { knee: [0.2, 5.1], arm: [0.8, 5.8], hand: [1.4, 6.6] };                             // секунды рисунка, в которые что-то двигается: остальное время лист стоит спокойно
const SPEED = 0.8, PAUSE = 0.9;                                                                 // листы двигаются чуть медленнее, чем нарисованы, и по очереди

const VERTEX = "attribute vec2 p; varying vec2 at; void main() { at = p; gl_Position = vec4(p, 0.0, 1.0); }";
// Для каждой точки экрана ищем, куда смотрит луч. На быстром повороте берём 20 лучей вдоль движения, получается смаз, а на месте хватает одного
const FRAGMENT = `precision highp float; varying vec2 at; uniform sampler2D room, hero; uniform vec2 open; uniform vec4 look, all, part; uniform float hop;
void main() {
  float c = cos(look.z), s = sin(look.z); vec2 q = mat2(c, s, -s, c) * (at * open); vec3 sum = vec3(0.0); float count = 0.0;
  for (int i = 0; i < 20; i++) {
    if (i > 0 && abs(look.w) < 0.0008) break;
    float yaw = look.x + look.w * ((float(i) + 0.5) / 20.0 - 0.5); vec3 d = vec3(q.x, q.y * cos(look.y) + sin(look.y), cos(look.y) - q.y * sin(look.y));
    vec2 lonlat = vec2(atan(d.x, d.z) + yaw, atan(d.y, length(d.xz))), h = (lonlat - part.xy) / part.zw, edge = smoothstep(0.0, 0.03, h) * smoothstep(0.0, 0.03, 1.0 - h);
    sum += mix(texture2D(room, clamp((lonlat - all.xy) / all.zw, 0.001, 0.999)).rgb, texture2D(hero, clamp(h, 0.001, 0.999)).rgb, hop * edge.x * edge.y); count += 1.0;
  }
  gl_FragColor = vec4(sum / count, 1.0);
}`;
const picture = async (node) => { const image = new Image(); image.src = getComputedStyle(node).backgroundImage.slice(5, -2); await image.decode(); return image; };

export class Turn {
  // box: место на странице, картинка у него фоном
  constructor(box) {
    this.box = box; this.canvas = document.createElement("canvas"); this.canvas.setAttribute("aria-hidden", "true");
    this.to = 0; this.lean = 0; this.go = 0;                                                       // to: что выбрано, -1 игровой, 1 серьёзный. lean: лёгкий сдвиг к стороне, на которую навели
    this.yaw = null; this.speed = 0; this.near = 0; this.since = 0; this.last = performance.now();
    this.sheets = ["knee", "arm", "hand"].map((name) => { const node = document.createElement("div"), svg = muralSheet(name); node.className = `leaf ${name}`; node.append(svg); return { name, node, svg, at: 1, speed: 0 }; });
    const hold = document.createElement("div"); hold.className = "leaves"; hold.setAttribute("aria-hidden", "true"); hold.append(...this.sheets.map((sheet) => sheet.node)); this.hold = hold;
    this.front = 1; this.turnOf = 0; this.clock = 0; this.start();
  }
  async start() {
    try { const room = await picture(this.box); this.prepare(room); this.box.append(this.canvas); } catch { this.gl = null; }
    this.box.append(this.hold); for (const { svg, name } of this.sheets) svg.setCurrentTime?.(MOVES[name][0]);
    this.last = this.began = performance.now(); this.frame(this.last);
    if (this.gl && !STILL) this.wake().catch(() => {});                                             // без этих кадров герой просто стоит
  }
  // Кадры героя лежат одной картинкой, по восемь в ряд. Раскладываем их в память видеокарты по одному за кадр экрана, чтобы страница не дёрнулась
  async wake() {
    const node = document.createElement("i"); node.className = "hop"; this.box.append(node); const sheet = await picture(node); node.remove();
    const cell = document.createElement("canvas"), w = cell.width = sheet.naturalWidth / HOP.row, h = cell.height = sheet.naturalHeight / (HOP.frames / HOP.row), pen = cell.getContext("2d"), all = [], { gl } = this;
    for (let i = 0; i < HOP.frames; i += 1) {
      await new Promise(requestAnimationFrame); if (gl.isContextLost() || !this.box.isConnected) return;
      pen.drawImage(sheet, -(i % HOP.row) * w, -Math.floor(i / HOP.row) * h); all.push(this.texture(1, cell));
    }
    this.hop = { all, began: performance.now() };
  }
  texture(unit, image) {
    const { gl } = this, texture = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture);
    if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    return texture;
  }
  prepare(image) {
    const gl = this.canvas.getContext("webgl", { antialias: false }); if (!gl) throw new Error("WebGL");
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const shader = gl.createShader(type); gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(program, shader); }
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("WebGL");
    gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    this.set = Object.fromEntries(["room", "hero", "open", "look", "all", "part", "hop"].map((name) => [name, gl.getUniformLocation(program, name)]));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    this.gl = gl; this.texture(1); this.texture(0, image);              // 0 комната, 1 герой: пока кадров нет, там одна точка
    if (gl.getError()) throw new Error("WebGL");                       // например, картинка больше, чем умеет видеокарта
    gl.uniform1i(this.set.room, 0); gl.uniform1i(this.set.hero, 1); gl.uniform4f(this.set.all, FROM * RAD, -TALL / 2 * RAD, WIDE * RAD, TALL * RAD); gl.uniform4f(this.set.part, ...HERO.map((a) => a * RAD));
  }
  frame = (now) => {
    if (!this.box.isConnected) { this.gl?.getExtension("WEBGL_lose_context")?.loseContext(); return; }
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000), { clientWidth: w, clientHeight: h } = this.box, phone = w < h * 1.2; this.last = now;
    if (this.to !== this.was) { this.was = this.to; this.since = 0; if (phone) { this.front = 1; this.behind = undefined; this.turnOf = 1; } else this.turnOf = this.to > 0 ? 0 : 1; this.clock = -0.5; } else this.since += dt;
    const tall = Math.tan(((phone ? 50 : 45) - this.near * 2 - this.go * 12 + Math.min(4, Math.abs(this.speed) * 0.04)) * RAD / 2), wide = Math.min(tall * (w / h), Math.tan(46 * RAD));
    // Пока выбора нет, герой стоит посередине левой половины. Выбран серьёзный режим: камера уходит вправо вслед за листами
    const half = HERO_AT + Math.atan(wide / 2) / RAD, goal = Math.max(FROM + Math.atan(wide) / RAD + 1.5, (this.to < 0 ? (phone ? HERO_AT : -46.5) : half + (this.to > 0 ? 26 : 0)) + this.lean * 4);
    if (this.yaw === null || STILL) { this.yaw = goal; this.speed = 0; } else for (let i = 0; i < 4; i += 1) { this.speed += ((goal - this.yaw) * 42 - this.speed * 10.5) * (dt / 4); this.yaw += this.speed * (dt / 4); }
    this.near += ((this.to ? 1 : 0) - this.near) * Math.min(1, dt * 3);
    this.slide(dt, w, phone); if (!STILL) this.move(dt, phone);
    const cover = this.sheets.find((sheet, i) => sheet.at < 0.002 && (!phone || i === this.front || i === this.behind));
    const top = this.sheets[phone ? this.front : 0], under = phone && top.at >= 0.2 ? this.sheets[this.behind] : top;
    this.box.dataset.front = this.to > 0 && under?.at < 0.2 ? under.name : "";                       // какой лист под логотипом: на светлом он тёмный
    if (!cover) this.draw(now, w, h, tall, wide);                                                     // комнату закрыли листы: рисовать её незачем
  };
  // Где стоит левый край каждого листа, в долях ширины. Каждый следующий лежит поверх предыдущего
  slide(dt, w, phone) {
    const { to, lean } = this, count = this.sheets.length;
    this.sheets.forEach((sheet, i) => {
      const first = i === 1, idle = first ? 0.5 - lean * 0.05 : i ? 1.02 : 0.56;                         // до выбора виден только человек, лист с ногой спрятан под ним
      const goal = to < 0 ? 1.04 : !to ? idle : phone ? (i === this.front || i === this.behind ? 0 : 1.04) : i / count;
      const wait = !to || phone ? 0 : (to > 0 ? i : count - 1 - i) * 0.07;                                 // листы едут не разом, а друг за другом
      if (STILL || this.fresh === undefined) { sheet.at = goal; sheet.speed = 0; } else if (this.since >= wait) for (let k = 0; k < 4; k += 1) { sheet.speed += ((goal - sheet.at) * 95 - sheet.speed * 19) * (dt / 4); sheet.at += sheet.speed * (dt / 4); }
      const full = phone ? w : w / count, part = first && !phone ? Math.max(1, Math.min(1.5, 1 + (sheet.at - 1 / 3) * 3)) : 1, slope = (!to && first ? 0.05 : 0) + Math.min(0.09, Math.abs(sheet.speed) * 0.03);
      sheet.slope = sheet.slope === undefined ? slope : sheet.slope + (slope - sheet.slope) * Math.min(1, dt * 12);
      const { style } = sheet.node; style.transform = `translate3d(${sheet.at * w}px, 0, 0)`; style.setProperty("--slope", `${sheet.slope * w}px`); style.setProperty("--art", `${full * part}px`);
      style.visibility = sheet.at > 1.03 || (!to && !i && Math.abs(sheet.speed) < 0.01) ? "hidden" : "visible"; style.zIndex = phone && to > 0 ? (i === this.front ? 3 : i === this.behind ? 2 : 1) : i;
    });
    this.fresh = false;
  }
  // Двигается всегда только один лист: доделал движение, постоял, очередь следующего. На телефоне листы при этом сменяют друг друга
  move(dt, phone) {
    this.clock += dt; if (this.clock < 0) return;
    const { svg, name } = this.sheets[this.turnOf], [from, till] = MOVES[name], time = from + this.clock * SPEED;
    svg.setCurrentTime(Math.min(till, time));
    if (time < till + PAUSE * SPEED) return;
    svg.setCurrentTime(from); this.clock = 0;
    if (this.to <= 0) { this.turnOf = 1; this.clock = -0.6; return; }                                 // до выбора виден один человек
    this.turnOf = (this.turnOf + 1) % this.sheets.length;
    if (phone) { this.behind = this.front; this.front = this.turnOf; const next = this.sheets[this.front]; next.at = 1.03; next.speed = 0; this.clock = -0.7; }
  }
  draw(now, w, h, tall, wide) {
    const life = STILL ? 0 : now / 1000, yaw = this.yaw + Math.sin(life * 0.55) * 1, pitch = Math.sin(life * 0.8) * 0.4 - (w < h * 1.2 ? 0 : 1.6);       // на широком экране смотрим чуть ниже, чтобы были видны ноги
    if (!this.gl) { const width = h * 1.25 * WIDE / TALL; this.box.style.backgroundPosition = `${Math.min(0, Math.max(w - width, w / 2 - (yaw - FROM) / WIDE * width))}px 50%`; return; }
    const scale = Math.min(2, devicePixelRatio || 1), W = Math.round(w * scale), H = Math.round(h * scale), { gl, set, hop } = this;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; gl.viewport(0, 0, W, H); }
    if (hop) {                                                                                       // два прыжка, потом герой немного стоит
      const time = ((now - hop.began) / 1000) % (HOP.seconds * 2 + HOP.rest), at = time < HOP.seconds * 2 ? Math.floor(time / HOP.seconds * HOP.frames) % HOP.frames : 0;
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, hop.all[at]);
    }
    gl.uniform1f(set.hop, hop ? 1 : 0); gl.uniform2f(set.open, wide, wide * (h / w)); gl.uniform4f(set.look, yaw * RAD, pitch * RAD, STILL ? 0 : -this.speed * 0.00035, this.speed * RAD * 0.016);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
