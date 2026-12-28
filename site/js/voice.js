// Звук и голос. Во время упражнения на экран смотреть неудобно, поэтому всё важное слышно.
import { LANG } from "./i18n.js";

// Голос берём только тот, что установлен в системе и работает без интернета. Нет голоса на нужном языке: остаются сигналы и текст.
export const Sound = {
  context: null, muted: false, voice: null, lastSpoken: 0,

  unlock() {                                         // браузер разрешает звук только после нажатия кнопки
    try { this.context = this.context || new AudioContext(); this.context.resume(); } catch { this.context = null; }
    this.findVoice();
  },
  findVoice() {
    if (!("speechSynthesis" in window)) return;
    this.voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(LANG) && v.localService) || null;
  },
  note(frequency, seconds = 0.25, volume = 0.14, delay = 0, type = "triangle") {
    if (!this.context || this.muted) return;
    const osc = this.context.createOscillator(), gain = this.context.createGain(), at = this.context.currentTime + delay;
    osc.type = type; osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(volume, at + 0.015); gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(gain).connect(this.context.destination); osc.start(at); osc.stop(at + seconds + 0.02);
  },
  // Шорох: барабан, маракасы. from: ниже этой частоты звука нет
  hiss(seconds, volume, delay = 0, from = 5000) {
    if (!this.context || this.muted) return;
    const { context } = this, at = context.currentTime + delay, source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    if (!this.noise) { this.noise = context.createBuffer(1, context.sampleRate / 2, context.sampleRate); const data = this.noise.getChannelData(0); for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1; }
    source.buffer = this.noise; filter.type = "highpass"; filter.frequency.value = from; gain.gain.setValueAtTime(volume, at); gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter).connect(gain).connect(context.destination); source.start(at); source.stop(at + seconds + 0.02);
  },
  play(name, step = 0, delay = 0) {
    if (name === "tick") this.note(440 * 2 ** (step * 2 / 12), 0.18, 0.1);
    if (name === "zone") this.note(392, 0.2, 0.1);
    if (name === "finger") this.note([523, 587, 659, 784][step], 0.7, 0.13, delay);         // у каждого пальца своя нота
    if (name === "hit") [523, 659, 784].forEach((f, i) => this.note(f, 0.4, 0.12, i * 0.07));
    if (name === "good") this.note(988, 0.35, 0.08, 0.05, "sine");
    if (name === "fail") [330, 262, 196].forEach((f, i) => this.note(f, 0.32, 0.13, i * 0.13));
    if (name === "warn") this.note(233, 0.28, 0.13);
    if (name === "ready") [440, 587].forEach((f, i) => this.note(f, 0.25, 0.1, i * 0.12));
    if (name === "win") [523, 659, 784, 1047].forEach((f, i) => this.note(f, 0.6, 0.12, i * 0.13));
  },
  // urgent прерывает то, что голос говорит сейчас. Неважная фраза молча пропускается, если голос занят.
  say(text, urgent = false) {
    if (this.muted || !this.voice) return;
    if (speechSynthesis.speaking || speechSynthesis.pending) { if (!urgent) return; speechSynthesis.cancel(); }
    const phrase = new SpeechSynthesisUtterance(text);
    phrase.voice = this.voice; phrase.lang = this.voice.lang; phrase.rate = 1.05;
    speechSynthesis.speak(phrase);
  },
  hush() { if ("speechSynthesis" in window) speechSynthesis.cancel(); },
};
if ("speechSynthesis" in window) speechSynthesis.addEventListener("voiceschanged", () => Sound.findVoice());
