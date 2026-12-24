// Тренер. Получает точки тела кадр за кадром, считает повторы и замечает ошибки.
// Здесь нет камеры, экрана и звука: только числа на входе и события на выходе, поэтому его легко проверять тестами.
//
// Этапы (phase):
//   setup   ждём, пока человека хорошо видно и он принял исходное положение
//   still   просим замереть и запоминаем исходные углы
//   trial   пробный повтор: запоминаем, докуда человеку удобно двигаться
//   work    повторы
//   done    все повторы сделаны
// Внутри work есть step: "down" нога внизу, "up" идёт вверх, "hold" удержание, "back" пора опускать.

import { median, sideJoints, facing, nearSide, bodyAngles, frontness } from "./geometry.js";

export class Coach {
  constructor(exercise, { reps, hold, leg }, config, model = null) {
    this.exercise = exercise; this.targetReps = reps; this.holdSeconds = hold; this.leg = leg;
    this.set = config.detect;
    this.judge = model ? model.start(exercise.id) : null;     // наша обученная модель, null если для упражнения её нет
    this.phase = "setup"; this.step = "down";
    this.side = leg; this.face = 1;
    this.angles = null;          // сглаженные углы сейчас
    this.rest = null;            // углы в исходном положении
    this.range = null;           // личный размах движения в градусах
    this.progress = 0;           // 0 исходное положение, 1 личная цель
    this.reps = [];              // засчитанные повторы
    this.failed = {};            // незасчитанные из-за ошибки: { lean_back: 2 }
    this.misses = 0; this.missRow = 0;   // недотянул до цели или мало подержал
    this.enough = false;         // попытки кончились раньше, чем повторы
    this.started = false;        // уже сказали «начали»
    this.away = false;           // пропадал из кадра во время повторов, исходное положение надо проверить заново
    this.holdTime = 0;
    this.checks = [];            // что не так с положением перед камерой
    this.problem = null; this.liveError = null;
    this.window = []; this.errorTime = {}; this.attempt = null;
    this.time = null; this.badTime = 0; this.trialPeak = 0;
  }

  get repsDone() { return this.reps.length; }
  get failedCount() { return Object.values(this.failed).reduce((a, b) => a + b, 0); }
  get mistake() { return this.attempt ? this.attempt.failed : null; }   // ошибка, из-за которой этот повтор уже не засчитают
  get holdProgress() { return this.mistake ? 0 : this.step === "back" ? 1 : Math.min(1, this.holdTime / this.holdSeconds); }
  get bestAngle() { return this.reps.length ? Math.round(median(this.reps.map((rep) => rep.peak))) : null; }

  // time в секундах, points это 33 точки MediaPipe или null, width и height это размер кадра.
  // Возвращает события кадра: [{ type: "rep", ... }, ...]
  update(time, points, width, height) {
    const events = [], dt = this.time === null ? 0 : Math.min(0.5, time - this.time);
    this.time = time;
    if (this.phase === "done") return events;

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
    const { minVisibility, edge, sideView } = this.set, ex = this.exercise;
    if (!points) { this.checks = this._checkList(false, false, false); return { problem: "nobody" }; }

    // В приседе работают обе ноги, поэтому берём ту, что ближе к камере
    let joints = sideJoints(points, this.side, width, height);
    if (this.phase === "setup") {
      this.face = facing(joints, ex.lying);
      if (!ex.oneLeg) { this.side = nearSide(this.face); joints = sideJoints(points, this.side, width, height); }
    }
    this.joints = joints;
    const need = ["shoulder", "hip", "knee", "ankle", "heel", "toe"].map((name) => joints[name]);
    const cut = need.some((p) => p.x < width * edge || p.x > width * (1 - edge) || p.y < height * edge || p.y > height * (1 - edge));
    const dim = need.slice(0, 4).some((p) => p.visibility < minVisibility);
    const angles = bodyAngles(joints, this.face);
    const sideways = frontness(points, joints, width, height) < sideView;
    const rightLeg = !ex.oneLeg || nearSide(this.face) === this.leg;

    if (this.phase === "setup") this.checks = this._checkList(!cut && !dim, sideways && rightLeg, ex.ready(angles), sideways && !rightLeg);
    if (cut) return { problem: "edge" };
    if (dim) return { problem: "dim" };
    if (this.phase === "setup" && !sideways) return { problem: "front" };
    if (this.phase === "setup" && !rightLeg) return { problem: "otherLeg" };
    return { angles };
  }

  _checkList(visible, side, pose, turned) {
    return [
      { ok: visible, text: "Вижу тебя от плеч до стоп" },
      { ok: visible && side, text: turned ? "Развернись: к камере нужна другая нога" : "Ты боком к камере" },
      { ok: visible && side && pose, text: { seated: "Сидишь, колено согнуто", raise: "Лежишь, нога вытянута", squat: "Стоишь прямо" }[this.exercise.id] },
    ];
  }

  _onProblem(problem, dt, events) {
    this.badTime += dt;
    if (this.badTime < this.set.lostSeconds && this.phase !== "setup") return events;   // короткий сбой не замечаем
    if (this.problem !== problem) events.push({ type: "problem", problem });
    this.problem = problem;
    this.window = []; this.errorTime = {}; this.liveError = null;
    if (this.phase === "work") { this.step = "back"; this.attempt = null; this.holdTime = 0; this.away = true;   // недоделанный повтор не ругаем, ждём, пока нога вернётся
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
    this.value = this.exercise.measure(next);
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
    this.restValue = this.exercise.measure(this.rest);
    this.phase = "trial"; this.trialPeak = 0; this.window = [];
    events.push({ type: "calibrated" });
  }

  // Личная цель: докуда человек сам удобно дошёл в пробном повторе
  _trial(events) {
    const moved = this.value - this.restValue, { minRange, cap } = this.exercise;
    this.trialPeak = Math.max(this.trialPeak, moved);
    this.progress = Math.max(0, moved / Math.max(minRange * 1.6, this.trialPeak));
    const paused = moved >= minRange && this._steady(0.6);
    const returned = this.trialPeak >= minRange && moved < this.trialPeak * 0.4;
    if (!paused && !returned) return;
    const reached = paused ? median(paused.map((item) => item.value)) - this.restValue : this.trialPeak * 0.95;
    this.range = Math.min(reached, cap);
    this.phase = "work"; this.step = "back"; this.attempt = null;      // ждём, пока вернётся вниз
    events.push({ type: "trialDone", range: this.range });
  }

  // ---------- повторы ----------
  _work(dt, events) {
    const { start, zone, zoneExit } = this.set;
    const p = this.progress = (this.value - this.restValue) / this.range;
    if (this.attempt) this._record(dt, p, events);

    if (this.step === "down") {
      if (p > start) {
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
    if (this.step !== "down" && p < start) this._finishAttempt(events);
    else if (this.away && !this.attempt && p < 0.5 && this.exercise.ready(this.angles)) this._newRest(events);
  }

  // Вернулся в кадр и сел чуть иначе: старое исходное положение уже не подходит, запоминаем новое
  _newRest(events) {
    const part = this._steady(this.set.stillSeconds);
    if (!part) return;
    for (const key of Object.keys(this.rest)) this.rest[key] = median(part.map((item) => item.angles[key]));
    const goal = this.restValue + this.range;                                 // докуда двигаться, остаётся прежним
    this.restValue = this.exercise.measure(this.rest);
    this.range = Math.max(this.exercise.minRange, goal - this.restValue);
    this._finishAttempt(events);
  }

  _record(dt, p, events) {
    const attempt = this.attempt;
    attempt.samples.push({ t: this.time, p });
    attempt.points.push(this.joints);
    if (p > attempt.peakP) { attempt.peakP = p; attempt.peak = this.value; }
    this.liveError = null;
    if (attempt.failed) return;                                             // одна ошибка уже найдена, вторую не ищем
    for (const [key, error] of Object.entries(this.exercise.errors)) {
      this.errorTime[key] = error.test(this.angles, this.rest) ? (this.errorTime[key] || 0) + dt : 0;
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
      if (answer.sure) wrong = key;
      else if (answer.wrong) advice = key;
    }
    if (wrong) {
      this.failed[wrong] = (this.failed[wrong] || 0) + 1; this.holdTime = 0;
      events.push({ type: "fail", key: wrong, late: true });
      return this._checkTries(events);
    }
    this.reps.push(rep); this.missRow = 0; this.holdTime = 0;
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
    if (reason === "short") this.range = Math.max(this.exercise.minRange, this.range * 0.85);
    else this.holdSeconds = Math.max(1, this.holdSeconds - 1);
    events.push({ type: "easier" });
  }

  // Человек мог чуть пересесть: между повторами исходное положение медленно подстраивается
  _followRest(dt, p) {
    if (Math.abs(p) > 0.15) return;
    const k = 1 - Math.exp(-dt / 4);
    for (const key of Object.keys(this.rest)) this.rest[key] += turn(this.angles[key] - this.rest[key]) * k;
    this.restValue = this.exercise.measure(this.rest);
  }
}

// Разница углов по короткому пути: от 179 до -179 всего 2 градуса, а не 358
function turn(delta) { return ((delta + 540) % 360) - 180; }

// Сколько секунд занял подъём (от 10% до 90% высоты этого повтора) и сколько спуск
export function repTempo(samples) {
  const top = 0.9 * Math.max(...samples.map((s) => s.p)), low = 0.25;
  const firstTop = samples.find((s) => s.p >= top).t;
  const reversed = [...samples].reverse(), lastTop = reversed.find((s) => s.p >= top).t;
  return { rise: firstTop - samples[0].t, back: (samples.find((s) => s.t > lastTop && s.p <= low) || samples[samples.length - 1]).t - lastTop };
}
