// Телефон вместо камеры ноутбука. Методы и поля те же, что у BodyCamera, поэтому тренеру всё равно, откуда точки.
import { ScreenLink, unpackFrame } from "./link.js";

const SILENT = 1500, GONE = 30000, AWAY = 4000;          // мс без кадров: ставим счёт на паузу; заканчиваем занятие. AWAY: телефон в меню замолчал, его экран погас

export class PhoneCamera {
  constructor(link = null) {
    this.kind = "pose";                    // что ищем: тело или кисть
    this.link = link || new ScreenLink((packet) => this.receive(packet, performance.now()));
    this.onhi = () => {};                  // телефон в меню (who.js)
    this.lastHeard = -Infinity;            // когда телефон сказал хоть что-нибудь: в меню кадров нет
    this.onpacket = () => {};              // вместе с кадром телефон присылает занятие и нажатия кнопок (big-screen.js)
    this.points = null; this.width = this.height = 0; this.time = 0; this.fresh = false;
    this.lastPacket = -Infinity; this.lastSent = Infinity; this.offset = 0; this.now = 0;
  }

  // Время кадра берём с телефона: сеть доставляет кадры неровно, и по времени прихода плавное движение казалось бы рывком.
  // Часы у телефона свои, поэтому сдвигаем их: offset это самая быстрая доставка из всех.
  receive(packet, now) {
    this.lastHeard = now;
    if (packet?.hi) this.onhi(packet.hi);
    const frame = unpackFrame(packet);
    if (!frame) return;
    this.onpacket(packet);
    const newPhone = frame.time < this.lastSent - 2000 || now - this.lastPacket > 2000;
    if (!newPhone && frame.time <= this.lastSent) return;                       // кадр опоздал, уже показали более новый
    this.offset = newPhone ? now - frame.time : Math.min(this.offset, now - frame.time);
    this.lastSent = frame.time; this.lastPacket = now; this.lastKind = frame.kind;
    if (frame.kind === this.kind) { this.next = frame; this.fresh = true; }
  }

  // Живая картинка с телефона, если связь прямая. Иначе null, и в углу видны только точки
  get video() { const video = this.link.video; return video?.srcObject?.active && video.readyState >= 2 && !this.silent() ? video : null; }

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
    this.active = true;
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

  stop() { if (this.cancel) this.cancel(); this.cancel = null; this.active = false; this.points = null; }   // связь с телефоном остаётся до следующего занятия
}
