// Телефон вместо камеры ноутбука. Методы и поля те же, что у BodyCamera, поэтому тренеру всё равно, откуда точки.
import { ScreenLink, readPicture, unpackFrame } from "./link.js";

const SILENT = 1500, GONE = 30000, AWAY = 4000, LOOK = 500, BLIND = 1500;          // мс без кадров: ставим счёт на паузу; заканчиваем занятие. AWAY: телефон в меню замолчал, его экран погас.
                                                         // LOOK: как часто проверяем видео. BLIND: столько нет видео, просим снимки
// Часть телевизоров показывает видео мимо страницы, и на холст вместо кадра попадает чернота. Даже в тёмной комнате камера даёт хоть какой-то шум
let small = null;
function black(video) {
  if (!small) { small = document.createElement("canvas"); small.width = small.height = 8; }
  const ctx = small.getContext("2d"); ctx.drawImage(video, 0, 0, 8, 8); return ctx.getImageData(0, 0, 8, 8).data.every((v, i) => i % 4 === 3 || v < 6);
}

export class PhoneCamera {
  constructor(link = null) {
    this.kind = "pose";                    // что ищем: тело или кисть
    this.link = link || new ScreenLink((packet) => this.receive(packet, performance.now()));
    this.onhi = () => {};                  // телефон в меню (remote.js)
    this.lastHeard = -Infinity;            // когда телефон сказал хоть что-нибудь: в меню кадров нет
    this.onpacket = () => {};              // вместе с кадром телефон присылает занятие и нажатия кнопок (big-screen.js)
    this.points = null; this.width = this.height = 0; this.time = 0; this.fresh = false;
    this.lastPacket = -Infinity; this.lastSent = Infinity; this.offset = 0; this.now = 0;
    this.looked = this.seen = -Infinity; this.moment = -1; this.clear = false; this.picture = null; this.pictured = -Infinity;      // проверка видео и последний снимок
  }

  // Время кадра берём с телефона: сеть доставляет кадры неровно, и по времени прихода плавное движение казалось бы рывком.
  // Часы у телефона свои, поэтому сдвигаем их: offset это самая быстрая доставка из всех.
  receive(packet, now) {
    this.lastHeard = now;
    if (packet?.hi) this.onhi(packet.hi);
    const frame = unpackFrame(packet);
    if (!frame) return;
    this.onpacket(packet); this._picture(readPicture(packet), now);
    const newPhone = frame.time < this.lastSent - 2000 || now - this.lastPacket > 2000;
    if (!newPhone && frame.time <= this.lastSent) return;                       // кадр опоздал, уже показали более новый
    this.offset = newPhone ? now - frame.time : Math.min(this.offset, now - frame.time);
    this.lastSent = frame.time; this.lastPacket = now; this.lastKind = frame.kind;
    if (frame.kind === this.kind) { this.next = frame; this.fresh = true; }
  }

  // Что показать в углу: видео с телефона, если оно идёт и в нём что-то видно, иначе последний снимок. null: связь через сервер, есть только точки
  get video() {
    const { video } = this.link, now = performance.now(); if (this.silent(now)) return null;
    if (now - this.looked > LOOK) {
      const live = Boolean(video?.srcObject?.active) && video.readyState >= 2;
      this.clear = live && video.currentTime !== this.moment && !black(video); this.looked = now; this.moment = live ? video.currentTime : -1; if (this.clear) this.seen = now;
    }
    return this.clear && video?.srcObject ? video : now - this.pictured < SILENT ? this.picture : null;
  }
  get blind() { return Boolean(this.active) && performance.now() - this.seen > BLIND; }
  async _picture(pic, now) {
    if (!pic) return;
    try {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(pic), (char) => char.charCodeAt(0))], { type: "image/jpeg" }));
      this.picture?.close(); this.picture = image; this.pictured = now;
    } catch { /* испорченный снимок: остаётся прошлый */ }
  }

  away(now = performance.now()) { return now - this.lastHeard > AWAY; }
  silent(now = performance.now()) { return now - this.lastPacket > SILENT; }
  get ready() { return !this.silent() && this.lastKind === this.kind; }              // телефон на связи и уже ищет то, что нужно
  get lost() { return this.active && performance.now() - this.lastPacket > GONE; }

  // Ждёт первый кадр от телефона. Если нажали «Назад», ожидание бросают: stop() его отменяет
  async start(onprogress, kind = "pose") {
    this.kind = kind; this.link.want(kind);
    await this.link.open();
    this.points = null;
    await new Promise((resolve, reject) => {
      this.cancel = () => { clearInterval(timer); reject(new Error("отменили")); };
      const timer = setInterval(() => { if (this.ready) { clearInterval(timer); this.cancel = null; resolve(); } }, 100);
    });
    this.active = true; this.seen = performance.now();
  }

  detect(now) {
    if (this.silent(now) || this.lastKind !== this.kind) {                                                     // телефон молчит: человека как будто не видно
      if (now - this.now < 40) return false;
      this.points = null; this._tick(now); return true;
    }
    if (!this.fresh) return false;
    this.fresh = false;
    Object.assign(this, { points: this.next.points, hand: this.next.hand, width: this.next.width, height: this.next.height });
    this._tick(this.next.time + this.offset);
    return true;
  }
  _tick(time) { this.time = this.now = Math.max(this.now + 1, time); }          // время идёт только вперёд

  stop() { if (this.cancel) this.cancel(); this.cancel = null; this.active = false; this.points = null; this.picture?.close(); this.picture = null; }   // связь с телефоном остаётся до следующего занятия
}
