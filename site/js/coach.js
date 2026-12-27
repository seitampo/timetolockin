// Тренер. Получает точки тела или кисти кадр за кадром, считает повторы и замечает ошибки.
// Здесь нет камеры, экрана и звука: только числа на входе и события на выходе, поэтому его легко проверять тестами.
//
// Этапы (phase):
//   setup   ждём, пока человека хорошо видно и он принял исходное положение
//   still   просим замереть и запоминаем исходные углы
//   trial   пробный повтор: запоминаем, докуда человеку удобно двигаться
//   work    повторы
//   done    все повторы сделаны
// Внутри work есть step: "down" исходное положение, "up" идёт вверх, "hold" удержание, "back" пора опускать.

import { median, nearSide } from "./geometry.js";
import { BODIES } from "./bodies.js";

export class Coach {
  constructor(exercise, { reps, hold, leg }, config, model = null) {
    this.exercise = exercise; this.targetReps = reps; this.holdSeconds = hold; this.leg = leg;
    this.body = BODIES[exercise.body];
    this.set = { ...config.detect, ...exercise.detect };
    this.judge = model ? model.start(exercise.id) : null;     // наша обученная модель, null если для упражнения её нет
    this.phase = "setup"; this.step = "down";
    this.side = leg; this.face = 1;
    this.angles = null;          // сглаженные углы сейчас
    this.rest = null;            // углы в исходном положении
    this.first = null;           // они же в самом начале: rest потом подстраивается, а first нет
    this.gap = null;             // сколько секунд после повтора ладонь ещё не раскрыта, null если проверять нечего
    this.top = null;             // углы в пробном повторе
    this.range = null;           // личный размах движения
    this.goal = null;            // докуда двигаться: исходное положение плюс размах
    this.progress = 0;           // 0 исходное положение, 1 личная цель
    this.reps = [];              // засчитанные повторы
    this.failed = {};            // незасчитанные из-за ошибки: { lean_back: 2 }
    this.misses = 0; this.missRow = 0;   // недотянул до цели или мало подержал
    this.enough = false;         // попытки кончились раньше, чем повторы
    this.started = false;        // уже сказали «начали»
    this.handed = 0;             // какая рука в кадре: от -1 левая до 1 правая, 0 пока не знаем
    this.away = false;           // пропадал из кадра во время повторов, исходное положение надо проверить заново
    this.holdTime = 0;
    this.checks = [];            // что не так с положением перед камерой
    this.problem = null; this.liveError = null;
    this.window = []; this.errorTime = {}; this.attempt = null;
    this.time = null; this.badTime = 0; this.trialPeak = 0;
  }

  get repsDone() { return this.reps.length; }
  get part() { return this.exercise.parts ? this.reps.length % this.exercise.parts.length : 0; }   // какой палец сейчас работает
  get failedCount() { return Object.values(this.failed).reduce((a, b) => a + b, 0); }
  get mistake() { return this.attempt ? this.attempt.failed : null; }   // ошибка, из-за которой этот повтор уже не засчитают
  get wrongHand() { return Boolean(this.body.sides) && this.handed * (this.leg === "left" ? -1 : 1) < -0.4; }   // в кадре не та рука, которую тренируем
  get holdProgress() { return this.mistake ? 0 : this.step === "back" ? 1 : Math.min(1, this.holdTime / this.holdSeconds); }
  get bestAngle() { return this.reps.length ? Math.round(median(this.reps.map((rep) => rep.peak))) : null; }

  // time в секундах, points это точки MediaPipe (33 тела или 21 кисти) или null, width и height это размер кадра.
  // hand: левая это кисть или правая, от -1 до 1; 0, если неизвестно. Возвращает события кадра: [{ type: "rep", ... }, ...]
  update(time, points, width, height, hand = 0) {
    const events = [], dt = this.time === null ? 0 : Math.min(0.5, time - this.time);
    this.time = time;
    if (this.phase === "done") return events;

    // Один кадр модель может перепутать, поэтому верим среднему примерно за полсекунды. Рука ушла из кадра: следующую узнаём заново
    this.handed = points ? this.handed + (hand - this.handed) * (1 - Math.exp(-dt / 0.3)) : 0;
    const seen = this._look(points, width, height);
    if (seen.problem) return this._onProblem(seen.problem, dt, events);
    this.badTime = 0; this.problem = null;
    this._smooth(dt, seen.angles);

    if (this.phase === "setup") this._setup(events);
    else if (this.phase === "still") this._still(events);
    else if (this.phase === "trial") this._trial(events);
    else if (this.phase === "work") this._work(dt, events);
    return events;
  }

  // ---------- что видно в кадре ----------
  _look(points, width, height) {
    const { minVisibility, edge } = this.set, { exercise: ex, body } = this;
    if (!points) { this.checks = this._checkList(false, false, false); return { problem: "nobody" }; }

    // В приседе работают обе ноги, поэтому берём ту, что ближе к камере
    let joints = body.joints(points, this.side, width, height);
    if (this.phase === "setup") {
      this.face = body.face(joints, ex.lying);
      if (!ex.oneSide) { this.side = nearSide(this.face); joints = body.joints(points, this.side, width, height); }
    }
    this.joints = joints;
    const need = body.need.map((name) => joints[name]);
    const cut = need.some((p) => p.x < width * edge || p.x > width * (1 - edge) || p.y < height * edge || p.y > height * (1 - edge));
    const dim = body.sure.some((name) => joints[name].visibility < minVisibility);
    const angles = body.angles(joints, this.face);
    // Нужная рука опущена, а другая поднята. Обе сразу поднимать можно: нужная всё равно считается
    const swapped = Boolean(body.swapped) && ["trial", "work"].includes(this.phase) && ex.measure(angles) < this.restValue + 10 && Math.min(joints.other_elbow.visibility, joints.other_wrist.visibility) >= minVisibility && body.swapped(joints, this.face);
    const turned = this.phase === "setup" ? body.turned(joints, this.face, { points, width, height, set: this.set, oneSide: ex.oneSide, leg: this.leg }) : null;

    if (this.phase === "setup") this.checks = this._checkList(!cut && !dim, !turned, ex.ready(angles), turned === "otherSide");
    if (this.wrongHand || swapped) return { problem: this.leg === "left" ? "needLeft" : "needRight" };
    if (cut) return { problem: "edge" };
    if (dim) return { problem: "dim" };
    if (turned) return { problem: turned };
    return { angles };
  }

  _checkList(visible, view, pose, otherSide) {
    return [
      { ok: visible, text: this.body.seen },
      ...(this.body.sides ? [{ ok: visible && !this.wrongHand, text: this.body.sides[this.leg] }] : []),
      { ok: visible && view, text: otherSide ? this.body.other : this.body.view },
      { ok: visible && view && pose, text: this.exercise.pose },
    ];
  }

  _onProblem(problem, dt, events) {
    this.badTime += dt;
    if (this.badTime < this.set.lostSeconds && this.phase !== "setup") return events;   // короткий сбой не замечаем
    if (this.problem !== problem) events.push({ type: "problem", problem });
    this.problem = problem;
    this.window = []; this.errorTime = {}; this.liveError = null;
    if (this.phase === "work") { this.step = "back"; this.attempt = null; this.holdTime = 0; this.away = true; this.gap = null;   // недоделанный повтор не ругаем, ждём возвращения
      if (this.judge) this.judge.forget();                                              // камеру могли сдвинуть: личный образец модели берём заново
    }
    if (this.phase === "still") this.phase = "setup";
    if (this.badTime > 1) this.angles = null;
    return events;
  }

  _smooth(dt, raw) {
    const k = this.angles ? 1 - Math.exp(-dt / this.set.smoothing) : 1;
    const next = {};
    for (const key of Object.keys(raw)) next[key] = this.angles ? this.angles[key] + turn(raw[key] - this.angles[key]) * k : raw[key];
    this.angles = next;
    this.value = this.exercise.measure(next, this.part);
    this.window.push({ time: this.time, value: this.value, angles: next });
    while (this.time - this.window[0].time > this.set.stillSeconds + 0.1) this.window.shift();
  }

  // Поза не меняется seconds секунд: возвращает кадры этого времени, иначе null
  _steady(seconds) {
    const part = this.window.filter((item) => this.time - item.time <= seconds);
    if (part.length < 4 || this.time - this.window[0].time < seconds) return null;
    const values = part.map((item) => item.value);
    return Math.max(...values) - Math.min(...values) <= this.set.stillSpread ? part : null;
  }

  // ---------- подготовка ----------
  _setup(events) {
    if (!this.exercise.ready(this.angles)) return;
    this.phase = "still"; this.window = [];
    events.push({ type: "still" });
  }

  _still(events) {
    if (!this.exercise.ready(this.angles)) { this.phase = "setup"; return; }
    const part = this._steady(this.set.stillSeconds);
    if (!part) return;
    this.rest = {};
    for (const key of Object.keys(this.angles)) this.rest[key] = median(part.map((item) => item.angles[key]));
    this.restValue = this.exercise.measure(this.rest, this.part);
    this.first = { ...this.rest };
    this.phase = "trial"; this.trialPeak = 0; this.window = [];
    events.push({ type: "calibrated" });
  }

  // Личная цель: докуда человек сам удобно дошёл в пробном повторе
  _trial(events) {
    const moved = this.value - this.restValue, { minRange, cap } = this.exercise;
    if (moved >= this.trialPeak) { this.trialPeak = moved; this.top = this.angles; }
    this.progress = Math.max(0, moved / Math.max(minRange * 1.6, this.trialPeak));
    const paused = moved >= minRange && this._steady(0.6);
    const returned = this.trialPeak >= minRange && moved < this.trialPeak * 0.4;
    if (!paused && !returned) return;
    const reached = paused ? median(paused.map((item) => item.value)) - this.restValue : this.trialPeak * 0.95;
    this.goal = this.restValue + Math.min(reached, cap); this._aim();
    this.phase = "work"; this.step = "back"; this.attempt = null;      // ждём, пока вернётся вниз
    events.push({ type: "trialDone", range: this.range });
  }

  // ---------- повторы ----------
  _work(dt, events) {
    const { start, zone, zoneExit } = this.set;
    const p = this.progress = (this.value - this.restValue) / this.range;
    if (this.attempt) this._record(dt, p, events);
    const moving = p > start || Boolean(this.exercise.astray && this.exercise.astray(this.angles, this.part));

    if (this.step === "down") {
      if (this.gap !== null) this._checkOpen(dt, moving, events);
      if (moving) {
        this.step = "up"; this.holdTime = 0; this.errorTime = {};
        this.attempt = { samples: [{ t: this.lowTime ?? this.time, p: 0.1 }], said: new Set(), peakP: p, peak: this.value, hit: false, failed: null, points: [] };
        events.push({ type: "up" });
      } else {
        if (p < 0.1) this.lowTime = this.time;
        this._followRest(dt, p);
      }
    } else if (this.step === "up" && p >= zone) {
      this.step = "hold"; events.push({ type: "zone" });
    } else if (this.step === "hold") {
      if (p < zoneExit) this.step = "up";
      else {
        const before = Math.floor(this.holdTime);
        this.holdTime += dt;
        if (before === 0 && this.holdTime >= 0.25 && repTempo(this.attempt.samples).rise < this.set.fastSeconds) this._fail("fast", events);
        else if (this.holdTime >= this.holdSeconds) { this.step = "back"; this.attempt.hit = true; events.push({ type: "hit" }); }
        else if (Math.floor(this.holdTime) > before) events.push({ type: "second", left: Math.ceil(this.holdSeconds - this.holdTime) });
      }
    }
    if (this.step !== "down" && !moving) this._finishAttempt(events);
    else if (this.away && !this.attempt && p < 0.5 && this.exercise.ready(this.angles)) this._newRest(events);
  }

  // Вернулся в кадр и сел чуть иначе: старое исходное положение уже не подходит, запоминаем новое
  _newRest(events) {
    const part = this._steady(this.set.stillSeconds);
    if (!part) return;
    for (const key of Object.keys(this.rest)) this.rest[key] = median(part.map((item) => item.angles[key]));
    this.first = { ...this.rest };
    this._aim();
    this._finishAttempt(events);
  }

  // Вернулся после повтора не до конца: только совет. Ждём 3 секунды: на видео многие раскрывают ладонь медленно, и при 1,2 с совет зря получали 22 из 60
  _checkOpen(dt, moving, events) {
    this.gap += dt;
    if (this.exercise.opened(this.angles, this.first)) this.gap = null;
    else if (moving || this.gap > 3) { this.gap = null; events.push({ type: "advice", key: "half_open", late: true }); }
  }

  // Исходное положение или палец сменились: докуда двигаться, остаётся прежним, а размах считаем заново
  _aim() {
    this.restValue = this.exercise.measure(this.rest, this.part);
    const { enough = Infinity, minRange } = this.exercise;
    this.range = Math.max(minRange, Math.min(this.goal - this.restValue, (enough - this.restValue) / this.set.zone));
  }

  _record(dt, p, events) {
    const attempt = this.attempt;
    attempt.samples.push({ t: this.time, p });
    attempt.points.push(this.joints);
    if (p > attempt.peakP) { attempt.peakP = p; attempt.peak = this.value; }
    this.liveError = null;
    if (attempt.failed) return;                                             // одна ошибка уже найдена, вторую не ищем
    for (const [key, error] of Object.entries(this.exercise.errors)) {
      if (!error.test) continue;                                            // эту ошибку видит только модель
      this.errorTime[key] = error.test(this.angles, this.rest, this.top, this.part) ? (this.errorTime[key] || 0) + dt : 0;
      if (this.errorTime[key] < this.set.errorSeconds) continue;
      if (!error.soft) this.liveError = this.liveError || key;
      if (attempt.said.has(key)) continue;
      attempt.said.add(key);
      if (error.soft) events.push({ type: "advice", key });
      else return this._fail(key, events);
    }
  }

  // Ошибка: повтор не засчитан, игра останавливается, надо вернуться в начало и попробовать снова
  _fail(key, events) {
    this.attempt.failed = key; this.step = "back"; this.holdTime = 0;
    this.failed[key] = (this.failed[key] || 0) + 1;
    events.push({ type: "fail", key });
  }

  _finishAttempt(events) {
    const attempt = this.attempt;
    this.step = "down"; this.attempt = null; this.liveError = null; this.lowTime = this.time; this.away = false;
    if (!attempt) {                                                         // вернулся после пробного повтора или после паузы
      if (!this.started) events.push({ type: "ready" });
      this.started = true; return;
    }
    if (attempt.failed) { events.push({ type: "again" }); return this._checkTries(events); }
    if (!attempt.hit) { this._miss(attempt, events); return this._checkTries(events); }

    const tempo = repTempo(attempt.samples);
    const rep = { peak: attempt.peak, rise: tempo.rise, back: tempo.back };
    let wrong = tempo.rise < this.set.fastSeconds ? "fast" : tempo.back < this.set.dropSeconds ? "drop" : null, advice = null;
    // Правила ошибок не нашли, теперь смотрит модель. Первый такой повтор она берёт как личный образец.
    // sure: почти уверена, повтор не засчитываем. wrong: похоже на ошибку, но бывает и зря, поэтому только совет.
    if (!wrong && this.judge) {
      const answer = this.judge.look({ points: attempt.points, face: this.face, rest: this.restValue }), key = this.exercise.causes[answer.cause];
      if (key && answer.sure && !this.exercise.errors[key].unsure) wrong = key;   // key пустой, если такой причины среди наших ошибок нет
      else if (key && answer.wrong) advice = key;
    }
    if (wrong) {
      this.failed[wrong] = (this.failed[wrong] || 0) + 1; this.holdTime = 0;
      events.push({ type: "fail", key: wrong, late: true });
      return this._checkTries(events);
    }
    this.reps.push(rep); this.missRow = 0; this.holdTime = 0;
    if (this.exercise.opened) this.gap = 0;
    if (this.exercise.parts) this._aim();                                   // очередь следующего пальца
    events.push({ type: "rep", rep, count: this.reps.length });
    if (this.reps.length >= this.targetReps) { this.phase = "done"; events.push({ type: "done" }); }
    else if (advice) events.push({ type: "advice", key: advice, late: true });
  }

  _checkTries(events) {
    if (this.reps.length + this.misses + this.failedCount < this.targetReps * this.set.maxTries) return;
    this.enough = true; this.phase = "done"; events.push({ type: "done" });
  }

  // Не дошёл до цели или опустил раньше. Не ругаем, а после трёх раз подряд делаем цель легче.
  _miss(attempt, events) {
    this.holdTime = 0;
    if (attempt.peakP < this.set.noise) return;
    const reason = attempt.peakP < this.set.zone ? "short" : "hold";
    this.misses += 1; this.missRow += 1;
    events.push({ type: "miss", reason });
    if (this.missRow < this.set.missesToEase) return;
    this.missRow = 0;
    if (reason === "short") { this.range = Math.max(this.exercise.minRange, this.range * 0.85); this.goal = this.restValue + this.range; }
    else this.holdSeconds = Math.max(1, this.holdSeconds - 1);
    events.push({ type: "easier" });
  }

  // Человек мог чуть пересесть: между повторами исходное положение медленно подстраивается
  _followRest(dt, p) {
    if (Math.abs(p) > 0.15) return;
    const k = 1 - Math.exp(-dt / 4);
    for (const key of Object.keys(this.rest)) this.rest[key] += turn(this.angles[key] - this.rest[key]) * k;
    this.restValue = this.exercise.measure(this.rest, this.part);
    if (!this.exercise.parts) this.goal = this.restValue + this.range;       // цель сдвигается вместе с человеком, а касание остаётся касанием
  }
}

// Разница углов с учётом круга: от 179 до -179 всего 2 градуса, а не 358
function turn(delta) { return Math.abs(delta) > 300 ? delta - Math.sign(delta) * 360 : delta; }

// Сколько секунд занял подъём (от 10% до 90% высоты этого повтора) и сколько спуск
export function repTempo(samples) {
  const top = 0.9 * Math.max(...samples.map((s) => s.p)), low = 0.25;
  const firstTop = samples.find((s) => s.p >= top).t;
  const reversed = [...samples].reverse(), lastTop = reversed.find((s) => s.p >= top).t;
  return { rise: firstTop - samples[0].t, back: (samples.find((s) => s.t > lastTop && s.p <= low) || samples[samples.length - 1]).t - lastTop };
}
