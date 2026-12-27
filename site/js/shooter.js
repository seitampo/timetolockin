// Телефон снимает: камера, точки поверх картинки и связь с большим экраном. Общее для страницы phone/ и для занятия, начатого в приложении на телефоне.
import { BODIES } from "./bodies.js";
import { CONFIG } from "./config.js";
import { PICTURE, PhoneLink, packFrame } from "./link.js";
import { Awake } from "./awake.js";

const BODY_BONES = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [27, 29], [29, 31], [24, 26], [26, 28], [28, 30], [30, 32]];

export class Shooter {
  // camera: общая с занятием на этом же телефоне, чтобы модель не скачивалась дважды. onchange: изменилась связь или модель. onnews: новости занятия с большого экрана. onfail(ошибка): камера или модель перестала работать
  constructor(camera, view, { onchange = () => {}, onnews, onfail = () => {} } = {}) {
    this.camera = camera; this.view = view; this.onchange = onchange; this.onnews = onnews; this.onfail = onfail;
    this.kind = "pose"; this.facing = "environment"; this.active = false; this.extra = {};            // extra: что отправить вместе с каждым кадром
    document.addEventListener("visibilitychange", () => { if (this.active && document.visibilityState === "visible" && this.camera.lost) this._again().catch((error) => this.onfail(error)); });
  }

  // kind: что искать на картинке, "pose" тело или "hand" кисть. Потом это решает большой экран
  // where: шесть цифр с экрана или готовая связь меню (pair.js)
  async start(where, kind, onprogress) {
    this.kind = kind;
    try { await this.camera.start(onprogress, kind, this.facing); } catch (error) { this.camera.stop(); throw error; }
    this.active = true; Awake.on();
    if (typeof where !== "string") { this.shared = where; where.join(this); this.link = where.link; this.link.show(this.camera.stream); return; }
    this.link = new PhoneLink({ code: where }, { onstate: this.onchange, onwant: (next) => this._want(next), onnews: this.onnews, stream: this.camera.stream });
  }

  get connected() { return Boolean(this.link?.ready); }
  get loading() { return this.camera.kind !== this.kind; }                                             // экран попросил другую модель, она ещё скачивается

  async _want(next) {
    if (next === this.kind || !this.active) return;
    this.kind = next; this.onchange();
    try { await this.camera.use(next); if (this.kind !== next) await this.camera.use(this.kind); } catch (error) { this.onfail(error); return; }
    this.onchange();
  }

  async _again() { await this.camera.start(undefined, this.kind, this.facing); this.link.show(this.camera.stream); }
  flip() { this.facing = this.facing === "user" ? "environment" : "user"; return this._again(); }

  // Вызывается на каждом кадре
  tick(now) {
    if (!this.active || !this.camera.detect(now, CONFIG.detect.maxFps)) return;
    const { points, width, height, kind, hand } = this.camera;
    this.link.send({ ...packFrame(now, points, width, height, kind, hand), ...this._picture(now, width, height), ...this.extra });
    this._draw(width, height);
  }

  // Снимок для экрана, который не может показать видео: десять в секунду, длинная сторона 320 точек. Не влезает в сообщение: следующий будет сжат сильнее
  _picture(now, w, h) {
    if (!w || !this.link.pictures || now - (this.shot ?? 0) < 95) return null;
    this.shot = now; this.paper ??= document.createElement("canvas"); this.quality ??= 0.6;
    const { paper } = this, k = 320 / Math.max(w, h); paper.width = Math.round(w * k); paper.height = Math.round(h * k);
    paper.getContext("2d").drawImage(this.camera.video, 0, 0, paper.width, paper.height);
    const pic = paper.toDataURL("image/jpeg", this.quality).split(",")[1];
    if (pic.length > PICTURE) { this.quality = Math.max(0.1, this.quality - 0.1); return null; }
    return { pic };
  }

  _draw(w, h) {
    const { view, camera } = this, ctx = view.getContext("2d");
    if (!w || !view.clientWidth) return;
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
    ctx.drawImage(camera.video, 0, 0, w, h);
    if (!camera.points) return;
    ctx.strokeStyle = "#c8f31d"; ctx.lineWidth = w / 90; ctx.lineCap = "round"; ctx.beginPath();
    for (const [a, b] of camera.kind === "hand" ? BODIES.hand.bones : BODY_BONES) { ctx.moveTo(camera.points[a].x * w, camera.points[a].y * h); ctx.lineTo(camera.points[b].x * w, camera.points[b].y * h); }
    ctx.stroke();
  }

  stop() { this.active = false; this.extra = {}; this.camera.stop(); Awake.off(); if (this.shared) this.shared.part(this); else this.link?.close(); this.link = this.shared = null; }
}
