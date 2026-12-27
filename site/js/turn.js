// Комната выбора режима. Это одна широкая картинка вокруг зрителя (190 градусов в ширину, 56 в высоту), а камера стоит в середине и поворачивается.
// Картинку на экран проецирует видеокарта, поэтому поворот выглядит настоящим, а не сдвигом картинки. Нет WebGL: картинка просто сдвигается.
const WIDE = 190, TALL = 56, RAD = Math.PI / 180;
const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;

const VERTEX = "attribute vec2 p; varying vec2 at; void main() { at = p; gl_Position = vec4(p, 0.0, 1.0); }";
// Для каждой точки экрана ищем, куда смотрит луч. На быстром повороте берём 20 лучей вдоль движения, получается смаз, а на месте хватает одного
const FRAGMENT = `precision highp float; varying vec2 at; uniform sampler2D room; uniform vec2 open; uniform vec4 look; uniform vec2 size;
void main() {
  float c = cos(look.z), s = sin(look.z); vec2 q = mat2(c, s, -s, c) * (at * open); vec3 sum = vec3(0.0); float count = 0.0;
  for (int i = 0; i < 20; i++) {
    if (i > 0 && abs(look.w) < 0.0008) break;
    float yaw = look.x + look.w * ((float(i) + 0.5) / 20.0 - 0.5); vec3 d = vec3(q.x, q.y * cos(look.y) + sin(look.y), cos(look.y) - q.y * sin(look.y));
    vec2 lonlat = vec2(atan(d.x, d.z) + yaw, atan(d.y, length(d.xz)));
    sum += texture2D(room, clamp(lonlat / size + 0.5, 0.001, 0.999)).rgb; count += 1.0;
  }
  gl_FragColor = vec4(sum / count, 1.0);
}`;

export class Turn {
  // box: место на странице, картинка у него фоном
  constructor(box) {
    this.box = box; this.canvas = document.createElement("canvas"); this.canvas.setAttribute("aria-hidden", "true");
    this.to = 0; this.yaw = 0; this.speed = 0; this.lean = 0; this.near = 0; this.go = 0;      // to: куда повернуться, от -1 до 1. lean: лёгкий наклон к стороне, на которую навели
    this.last = performance.now(); this.start();
  }
  async start() {
    const image = new Image(); image.src = getComputedStyle(this.box).backgroundImage.slice(5, -2);
    try { await image.decode(); this.prepare(image); this.box.append(this.canvas); } catch { this.gl = null; }
    this.frame(performance.now());
  }
  prepare(image) {
    const gl = this.canvas.getContext("webgl", { antialias: false }); if (!gl) throw new Error("WebGL");
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const shader = gl.createShader(type); gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(program, shader); }
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("WebGL");
    gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    if (gl.getError()) throw new Error("WebGL");                       // например, картинка больше, чем умеет видеокарта
    this.set = Object.fromEntries(["open", "look", "size"].map((name) => [name, gl.getUniformLocation(program, name)])); this.gl = gl;
  }
  frame = (now) => {
    if (!this.box.isConnected) { this.gl?.getExtension("WEBGL_lose_context")?.loseContext(); return; }
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    // Пружина: камера разгоняется, чуть проскакивает и встаёт на место
    const phone = this.box.clientWidth < this.box.clientHeight * 1.2, goal = this.to * (!phone ? 45 : this.to > 0 ? 40 : 36) + this.lean * 5;      // на узком экране встаём так, чтобы герой или человек был посередине
    if (STILL) { this.yaw = goal; this.speed = 0; } else for (let i = 0; i < 4; i += 1) { this.speed += ((goal - this.yaw) * 24 - this.speed * 7.4) * (dt / 4); this.yaw += this.speed * (dt / 4); }
    this.near += ((this.to ? 1 : 0) - this.near) * Math.min(1, dt * 3);
    this.draw(now);
  };
  draw(now) {
    const { clientWidth: w, clientHeight: h } = this.box, phone = w < h * 1.2, life = STILL ? 0 : now / 1000;
    const wander = Math.sin(life * 0.55) * (this.to ? 1.2 : phone ? 30 : 7), yaw = this.yaw + wander * (this.to ? 1 : 1 - this.near), pitch = Math.sin(life * 0.8) * 0.5;      // пока выбора нет, камера сама поглядывает в обе стороны
    if (!this.gl) { this.box.style.backgroundPosition = `${50 + (yaw / (WIDE / 2)) * 62}% 50%`; return; }
    const tall = Math.tan(((phone ? 50 : 45) - this.near * 2 - this.go * 14 + Math.min(4, Math.abs(this.speed) * 0.04)) * RAD / 2), wide = Math.min(tall * (w / h), Math.tan(43 * RAD));
    const scale = Math.min(2, devicePixelRatio || 1), W = Math.round(w * scale), H = Math.round(h * scale), { gl, set } = this;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; gl.viewport(0, 0, W, H); }
    gl.uniform2f(set.open, wide, wide * (h / w)); gl.uniform4f(set.look, yaw * RAD, pitch * RAD, STILL ? 0 : -this.speed * 0.00035, this.speed * RAD * 0.016); gl.uniform2f(set.size, WIDE * RAD, TALL * RAD);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
