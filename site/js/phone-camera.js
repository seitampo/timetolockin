// Телефон вместо камеры ноутбука. Методы и поля те же, что у PoseCamera, поэтому тренеру всё равно, откуда точки.
import { ScreenLink, unpackFrame } from "./link.js";

const SILENT = 700, GONE = 30000;          // мс без кадров: ставим счёт на паузу; заканчиваем занятие

export class PhoneCamera {
  constructor(link = null) {
    this.link = link || new ScreenLink((packet) => this.receive(packet, performance.now()));
    this.points = null; this.width = this.height = 0; this.time = 0; this.fresh = false;
    this.lastPacket = -Infinity; this.lastSent = Infinity; this.offset = 0; this.now = 0;
  }

  // Время кадра берём с телефона: сеть доставляет кадры неровно, и по времени прихода плавное движение казалось бы рывком.
  // Часы у телефона свои, поэтому сдвигаем их: offset это самая быстрая доставка из всех.
  receive(packet, now) {
    const frame = unpackFrame(packet);
    if (!frame) return;
    const newPhone = frame.time < this.lastSent - 2000 || now - this.lastPacket > 2000;
    if (!newPhone && frame.time <= this.lastSent) return;                       // кадр опоздал, уже показали более новый
    this.offset = newPhone ? now - frame.time : Math.min(this.offset, now - frame.time);
    this.lastSent = frame.time; this.lastPacket = now;
    this.next = frame; this.fresh = true;
  }

  silent(now = performance.now()) { return now - this.lastPacket > SILENT; }
  get lost() { return this.active && performance.now() - this.lastPacket > GONE; }

  // Ждёт первый кадр от телефона. Если нажали «Назад», ожидание бросают: stop() его отменяет
  async start() {
    await this.link.open();
    this.points = null;
    await new Promise((resolve, reject) => {
      this.cancel = () => { clearInterval(timer); reject(new Error("отменили")); };
      const timer = setInterval(() => { if (!this.silent()) { clearInterval(timer); this.cancel = null; resolve(); } }, 100);
    });
    this.active = true;
  }

  detect(now) {
    if (this.silent(now)) {                                                     // телефон молчит: человека как будто не видно
      if (now - this.now < 40) return false;
      this.points = null; this._tick(now); return true;
    }
    if (!this.fresh) return false;
    this.fresh = false;
    Object.assign(this, { points: this.next.points, width: this.next.width, height: this.next.height });
    this._tick(this.next.time + this.offset);
    return true;
  }
  _tick(time) { this.time = this.now = Math.max(this.now + 1, time); }          // время идёт только вперёд

  stop() { if (this.cancel) this.cancel(); this.cancel = null; this.active = false; this.points = null; }   // связь с телефоном остаётся до следующего занятия
}
