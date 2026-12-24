// Режим без камеры: вместо человека двигается рисованная фигура, пока держишь пробел.
// Методы и поля те же, что у PoseCamera, поэтому остальной код не знает, кто перед ним.
import { mannequinPoints } from "./mannequin.js";

export class PracticeBody {
  constructor() { this.width = 640; this.height = 480; this.p = 0; this.slip = 0; this.pressed = false; this.mistake = false; this.lastRun = 0; this.points = null; }
  async start() { this.p = 0; this.pressed = this.mistake = false; }
  stop() { this.points = null; }
  get time() { return this.lastRun; }
  get lost() { return false; }
  use(exercise, side) { this.exercise = exercise; this.side = side; this.p = 0; }

  detect(now) {
    const dt = Math.min(0.2, (now - this.lastRun) / 1000);
    if (dt < 1 / 30) return false;
    this.lastRun = now;
    const target = this.pressed ? 1 : 0;
    this.p += Math.max(-dt * 1.1, Math.min(dt * 1.1, target - this.p));
    this.slip += ((this.mistake ? 1 : 0) - this.slip) * Math.min(1, dt * 6);
    const slip = { seated: { lean: 26 }, raise: { knee: 45 }, squat: { lean: 36 } }[this.exercise];
    const slipNow = Object.fromEntries(Object.entries(slip).map(([key, value]) => [key, value * this.slip]));
    this.points = mannequinPoints(this.exercise, this.p, this.side, slipNow, this.width, this.height);
    return true;
  }
}
