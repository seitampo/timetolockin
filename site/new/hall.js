// Зал музея для телевизора. В памяти лежат несколько готовых картинок зала, снятых с разных мест, и его простая форма.
// Пока камера едет за героем, видеокарта натягивает на форму две ближайшие картинки. Распаковывать на ходу ничего не надо, поэтому зал не дёргается.
// Файл .hall (tools/scenes/hall_film.py и hall.py): описание, форма, картинки, расстояния до камеры на каждой картинке, следы героя (тень и пыль).
import { H, W, download, forget, place, unpack } from "./frames.js";

const SIZE = [1600, 900];                                                // холст зала, его растягивает сам браузер
// q: место точки на одной из двух картинок. На картинке эту точку может загораживать тумба, тогда берём её с другой, а если и там не видно, со снимка голой стены
const VERTEX = `attribute vec3 p; uniform vec3 size, low; uniform mat4 eye, one, two; varying vec4 a, b; varying vec3 where;
void main() { vec4 at = vec4(p * size + low, 1.); where = at.xyz; a = one * at; b = two * at; gl_Position = eye * at; }`;
const FRAGMENT = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D oneImage, twoImage, oneFar, twoFar, wall; uniform float share; uniform vec2 far; uniform vec4 bare; varying vec4 a, b; varying vec3 where;
vec2 spot(vec4 q) { return vec2(.5 + .5 * q.x / q.w, .5 - .5 * q.y / q.w); }
// красный канал расстояний взят с запасом вокруг предметов: по нему край тумбы не отпечатается на стене. Зелёный точный, он для узких щелей
float seen(sampler2D map, vec2 at, float z) {
  vec2 edge = smoothstep(0., .04, at) * smoothstep(0., .04, 1. - at);
  vec2 open = clamp((1. / (texture2D(map, at).rg * far.x + far.y) + .6 - z) * 4., 0., 1.);
  return edge.x * edge.y * (open.x + .03 * open.y) + .0005;
}
void main() {
  vec2 i = spot(a), j = spot(b);
  float x = (1. - share) * seen(oneFar, i, a.w), y = share * seen(twoFar, j, b.w), z = .01 * step(2.3, where.y);
  gl_FragColor = vec4((texture2D(oneImage, i).rgb * x + texture2D(twoImage, j).rgb * y + texture2D(wall, vec2((where.x - bare.x) * bare.y, (bare.z - where.z) * bare.w)).rgb * z) / (x + y + z), 1.);
}`;

function program(gl) {
  const made = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const shader = gl.createShader(type); gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(made, shader); }
  gl.linkProgram(made); if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(`зал: ${gl.getProgramInfoLog(made)}`);
  return made;
}

// Одна видеокарта на все залы: холст лежит под холстом игры
export const Screen = {
  gl: null, canvas: null, none: false,
  open() {
    if (this.none || (this.gl && !this.gl.isContextLost())) return this.gl;
    const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: true, stencil: false, failIfMajorPerformanceCaveat: true });
    if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 2048) { this.none = true; this.gl = null; return null; }
    canvas.style.cssText = "position:absolute;left:0;top:0;transform-origin:0 0"; canvas.hidden = true; [canvas.width, canvas.height] = SIZE; canvas.setAttribute("aria-hidden", "true");
    const use = program(gl), at = (name) => gl.getUniformLocation(use, name);
    gl.useProgram(use); gl.enable(gl.DEPTH_TEST); gl.viewport(0, 0, ...SIZE); gl.clearColor(0.1, 0.17, 0.42, 1);
    ["oneImage", "twoImage", "oneFar", "twoFar", "wall"].forEach((name, i) => gl.uniform1i(at(name), i));
    this.at = Object.fromEntries(["size", "low", "eye", "one", "two", "share", "far", "bare"].map((name) => [name, at(name)])); this.canvas?.remove();
    return Object.assign(this, { canvas, gl }).gl;
  },
  // Под холстом игры и ровно там, куда cover в frames.js поставил сцену
  show(scene) {
    const { canvas } = this, at = `translate(${place.left}px, ${place.top}px) scale(${place.k * W / SIZE[0]}, ${place.k * H / SIZE[1]})`;
    if (canvas.parentNode !== scene.parentNode) scene.before(canvas);
    if (this.place !== at) { this.place = at; canvas.style.transform = at; }
    if (canvas.hidden) canvas.hidden = false;
  },
  hide() { if (this.canvas && !this.canvas.hidden) this.canvas.hidden = true; },
  close() { if (!this.gl) return; this.gl.getExtension("WEBGL_lose_context")?.loseContext(); this.canvas.remove(); this.canvas.width = this.canvas.height = 0; this.gl = this.canvas = this.place = null; },
};

export class Hall {
  constructor(name) { this.name = name; this.marks = new Map(); }
  get file() { return `${this.name}.hall`; }
  fetch() { return download(this.file).catch(() => {}); }
  load() {
    this.wanted = true; if (this.gl?.isContextLost()) this.drop();
    this.loading ??= this.read().catch((error) => { this.drop(); throw error; });
    return this.loading;
  }
  async read() {
    const gl = Screen.open(); if (!gl) throw new Error("зал: телевизор не даёт рисовать видеокартой");
    const parts = await unpack(this.file), bytes = (blob) => new Response(blob).arrayBuffer(), about = JSON.parse(new TextDecoder().decode(await bytes(parts[0]))), points = await bytes(parts[1]), faces = await bytes(parts[2]), n = about.pictures;
    if (!this.wanted) return;
    Object.assign(this, { gl, about, textures: [], buffers: [gl.createBuffer(), gl.createBuffer()] });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]); gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
    // по одной: видеокарта успевает принять картинку между кадрами игры
    for (let i = 0; i <= 2 * n; i += 1) {
      const image = await createImageBitmap(parts[3 + i]); if (!this.wanted || this.gl !== gl) { image.close(); return; }
      const texture = gl.createTexture(); this.textures.push(texture);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, texture); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image); image.close();
      for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
      await new Promise((done) => { setTimeout(done, 20); });
    }
    this.traces = parts.slice(4 + 2 * n); this.ready = true;
  }
  drop() {
    const { gl } = this; if (gl && !gl.isContextLost()) { for (const texture of this.textures) gl.deleteTexture(texture); for (const buffer of this.buffers) gl.deleteBuffer(buffer); }
    this.ready = false; this.need(0, 0); this.gl = this.loading = this.traces = null; this.textures = this.buffers = [];
  }
  free() { this.wanted = false; this.drop(); forget((name) => name === this.file); }

  // Как точка зала попадает на экран, если камера сдвинута на x: сначала поворот камеры, потом перспектива
  look(x) {
    const { turn: r, eye, lens } = this.about, e = [eye[0] + x, eye[1], eye[2]], sx = 2 * lens, sy = sx * W / H, near = 8, far = 60, k = (far + near) / (far - near), m = 2 * far * near / (far - near);
    const row = (i) => [r[0][i], r[1][i], r[2][i], -(r[0][i] * e[0] + r[1][i] * e[1] + r[2][i] * e[2])], [right, up, back] = [row(0), row(1), row(2)];
    const out = []; for (let c = 0; c < 4; c += 1) out.push(right[c] * sx, up[c] * sy, -back[c] * k - (c === 3 ? m : 0), -back[c]);
    return new Float32Array(out);
  }
  // frame: кадр перебежки, их 60 в секунду
  draw(frame) {
    const { gl, about, textures } = this, { at } = Screen, x = about.path[frame], { eyes, pictures: n } = about, next = (i) => (i + 1) % n; if (gl.isContextLost()) { this.drop(); return false; }
    let i = 0; while (i < eyes.length - 2 && x > eyes[i + 1]) i += 1;
    const part = Math.max(0, Math.min(1, (x - eyes[i]) / (eyes[i + 1] - eyes[i])));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers[1]); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 8, 0);
    [i, next(i), n + i, n + next(i), 2 * n].forEach((one, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, textures[one]); });
    gl.uniform3fv(at.size, about.size); gl.uniform3fv(at.low, about.low); gl.uniform2fv(at.far, about.far); gl.uniform4fv(at.bare, about.bare); gl.uniform1f(at.share, part * part * (3 - 2 * part));
    gl.uniformMatrix4fv(at.eye, false, this.look(x)); gl.uniformMatrix4fv(at.one, false, this.look(eyes[i])); gl.uniformMatrix4fv(at.two, false, this.look(eyes[i + 1]));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, about.faces - about.prize, gl.UNSIGNED_SHORT, 0);
    if (about.prize && frame < about.gone) { if (i + 2 === n) gl.uniform1f(at.share, 0); gl.drawElements(gl.TRIANGLES, about.prize, gl.UNSIGNED_SHORT, 2 * (about.faces - about.prize)); }      // алмаз. На последней картинке его уже нет, берём с предпоследней
    return true;
  }
  // Следы: тень героя и пыль из-под ног. Их много, но они маленькие: распаковываем на несколько вперёд, показанные выбрасываем
  need(from, count) {
    const { traces, marks } = this;
    for (const [i, image] of marks) if (i < from || i >= from + count) { marks.delete(i); image?.close?.(); }
    for (let i = from; i < Math.min(from + count, traces?.length ?? 0); i += 1) if (!marks.has(i) && this.about.trace[i][2]) {
      marks.set(i, null); createImageBitmap(traces[i]).then((image) => { if (this.traces === traces && marks.get(i) === null) marks.set(i, image); else image.close(); }, () => { marks.delete(i); });
    }
  }
  // Сняты они через кадр, а пыль стоит на полу, поэтому между снятыми сдвигаем её вместе с залом
  mark(ctx, frame) { const { trace, path } = this.about, i = Math.min(trace.length - 1, frame >> 1), image = this.marks.get(i); if (image) { const [x, y, w, h] = trace[i]; ctx.drawImage(image, x - (path[frame] - path[2 * i]) * 100, y, w, h); } }
}

// Перебежка целиком: зал, следы, герой в наряде. Показывает то же, что ролик, и слушается тех же команд (Clip и Reel в frames.js).
// spare: прежний способ, кадрами из файла. Он остаётся телевизору, где видеокарта странице недоступна или не успевает
const RATE = 60, POSES = 10, SLOW = 0.05;                                // POSES: столько поз героя распаковано вперёд. SLOW: если кадр в среднем дольше (в секундах), видеокарта слабая и дальше играем прежним способом
export class Walk {
  constructor(name, cast, path, spare) { Object.assign(this, { cast, path, spare, hall: new Hall(name), frame: -1, time: 0, count: 0, spent: 0, waited: 0, speed: 1, held: false }); }
  get plain() { return !Screen.open(); }
  fetch() { return this.plain ? this.spare.fetch() : Promise.all([this.hall.fetch(), this.cast.fetch()]).catch(() => {}); }
  load() {
    this.wanted = true; if (this.plain) return this.spare.load();
    if (this.cast.stale || (this.ready && !this.hall.ready)) this.loading = null;
    this.loading ??= Promise.all([this.hall.load(), this.cast.load()]).then(() => { if (!this.wanted) { this.free(); return; } this.ready = true; this.rewind(); }).catch(() => { this.loading = null; });
    return this.loading;
  }
  free() { this.wanted = this.ready = false; this.loading = null; this.spare.free(); this.hall.free(); this.cast.free(); }
  play() { if (this.plain) return this.spare.play(); if (!this.ready || !this.hall.ready) return false; this.time = this.count = this.spent = this.waited = 0; this.frame = this.shown = -1; this.speed = 1; this.held = false; this.ahead(0); return true; }
  stop() { this.held = true; if (this.plain) this.spare.stop(); }
  hold(on) { this.held = on; if (this.plain) this.spare.hold(on); }
  rewind() {
    if (!this.plain && this.count > 20 && this.spent / this.count > SLOW) { this.hall.free(); Screen.close(); Screen.none = true; this.ready = false; this.loading = null; if (this.wanted) this.spare.load(); }
    if (this.plain) { this.spare.rewind(); return; } this.time = this.count = this.spent = this.waited = 0; this.frame = this.shown = -1; this.ahead(0);
  }
  get over() { return this.plain ? this.spare.over : !this.hall.ready || this.time * RATE >= this.path.length; }
  ahead(from) { const need = this.shown < 0 ? [] : [this.shown]; for (let i = from; i < this.path.length && need.length < POSES; i += 1) if (!need.includes(this.path[i][0])) need.push(this.path[i][0]); this.cast.need(need); this.hall.need(from >> 1, POSES); }
  // Без первой позы не начинаем: зал поехал бы без героя
  draw(ctx, dt) {
    if (this.plain) { this.spare.speed = this.speed; return this.spare.draw(ctx, dt); }
    const { cast, path, hall } = this; if (this.shown < 0 && !cast.has(path[0][0])) { if (!this.held && (this.waited += dt) > 1.5) this.time = path.length; return false; }     // позы нет полторы секунды: идём дальше без перебежки
    if (!this.held) { this.time += dt * this.speed; this.spent += dt; this.count += 1; }
    const frame = Math.min(path.length - 1, Math.floor(this.time * RATE)), [pose, dx, dy] = path[frame]; if (!hall.draw(frame)) return false;
    Screen.show(ctx.canvas); ctx.clearRect(-W, -H, 3 * W, 3 * H); hall.mark(ctx, frame);
    if (cast.has(pose)) { this.shown = pose; cast.draw(ctx, pose, dx, dy); } else cast.draw(ctx, this.shown, 0, 0);
    if (frame !== this.frame) { this.frame = frame; this.ahead(frame); }
    return true;
  }
}
