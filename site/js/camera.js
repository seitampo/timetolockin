// Камера и модели MediaPipe: "pose" находит 33 точки тела, "hand" 21 точку кисти. Видео не записывается и никуда не отправляется.
import { t } from "./i18n.js";
import { HandLandmarker, PoseLandmarker } from "../vendor/mediapipe.js";

const FILES = { loader: "vision_wasm_internal.js", wasm: "vision_wasm_internal.wasm", pose: "pose_landmarker_full.task", hand: "hand_landmarker.task" };
const SIZES = { loader: 0.35e6, wasm: 13.8e6, pose: 9.4e6, hand: 7.8e6 };   // сколько байт весят файлы, чтобы показать ход загрузки

async function unpack(base64) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
// На сайте файлы лежат рядом и скачиваются один раз. В версии одним файлом они уже внутри страницы (window.PoseAssets).
async function readFile(name, onbytes) {
  if (window.PoseAssets) return unpack(window.PoseAssets[name]);
  const response = await fetch(new URL(`../vendor/${FILES[name]}`, import.meta.url));
  if (!response.ok) throw new Error(t`не скачалась модель, проверь интернет`);
  const reader = response.body.getReader(), parts = [];
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); onbytes(value.length); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

export class BodyCamera {
  constructor(video) { this.video = video; this.models = {}; this.kind = "pose"; this.points = null; this.hand = 0; this.lastRun = 0; this.lastFrame = -1; this.sent = 0; this.fresh = false; this.busy = false; }
  get time() { return this.lastRun; }                              // когда снят последний кадр, мс
  get width() { return this.video.videoWidth; }
  get height() { return this.video.videoHeight; }

  get landmarker() { return this.models[this.kind]; }

  // onprogress получает долю от 0 до 1, пока скачивается модель. kind: какая модель нужна. facing: "user" камера у экрана, "environment" сзади телефона
  async start(onprogress = () => {}, kind = "pose", facing = "user") {
    this.points = null;
    if (!navigator.mediaDevices) throw Object.assign(new Error(t`нет камеры`), { name: "NotFoundError" });
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: facing }, audio: false });
    this.stop(); this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play();
    await this.use(kind, onprogress);
  }

  // Включает нужную модель. Каждая скачивается один раз
  async use(kind, onprogress = () => {}) {
    if (!this.models[kind]) this.models[kind] = await this._loadModel(kind, onprogress);
    this.kind = kind; this.points = null;
  }

  async _loadModel(kind, onprogress) {
    const names = this.files ? [kind] : [kind, "loader", "wasm"], total = names.reduce((sum, name) => sum + SIZES[name], 0);   // вычислительная часть у моделей общая
    let bytes = 0;
    const [model, loader, wasm] = await Promise.all(names.map((name) => readFile(name, (n) => { bytes += n; onprogress(Math.min(1, bytes / total)); })));
    this.files = this.files || {
      wasmLoaderPath: URL.createObjectURL(new Blob([loader], { type: "text/javascript" })),
      wasmBinaryPath: URL.createObjectURL(new Blob([wasm], { type: "application/wasm" })),
    };
    const create = (delegate) => (kind === "hand" ? HandLandmarker : PoseLandmarker).createFromOptions(this.files, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: "VIDEO", [kind === "hand" ? "numHands" : "numPoses"]: 1 });

    if (await this._inWorker(kind, model)) return "worker";
    // Без отдельного потока модель работает прямо здесь. Пробуем видеокарту. Если её нет или она медленная, сравниваем с процессором и берём более быстрый вариант.
    let gpu = null, gpuTime = Infinity;
    try { gpu = await create("GPU"); gpuTime = this._measure(gpu); } catch { gpu = null; gpuTime = Infinity; }
    if (gpuTime <= 45) return gpu;
    const cpu = await create("CPU"), cpuTime = this._measure(cpu);
    const [best, unused] = cpuTime < gpuTime ? [cpu, gpu] : [gpu, cpu];
    if (unused) unused.close();
    return best;
  }

  // Отдельный поток, чтобы игра не ждала модель. false, если браузер так не умеет
  async _inWorker(kind, model) {
    if (this.direct || window.PoseAssets || !window.Worker || !window.createImageBitmap || !window.OffscreenCanvas) return false;
    try {
      const image = await createImageBitmap(this.video);
      // Поток из blob наследует запреты страницы (Content-Security-Policy): без этого MediaPipe смог бы отправлять свою статистику наружу
      this.worker ??= new Worker(URL.createObjectURL(new Blob([`importScripts("${new URL("./vision-worker.js", import.meta.url)}")`], { type: "text/javascript" })));
      await new Promise((done, fail) => {
        this.worker.onerror = (e) => fail(e); this.worker.onmessage = ({ data }) => { if (data.type === "loaded") done(); else if (data.type === "failed") fail(new Error(data.text)); else this._answer(data); };
        this.worker.postMessage({ type: "load", kind, files: this.files, model: model.buffer, image }, [image]);          // model копируется: он ещё нужен, если поток не справится
      });
      this.worker.onmessage = ({ data }) => this._answer(data); this.worker.onerror = () => this._answer({ type: "failed" });
      return true;
    } catch { this.worker?.terminate(); this.worker = null; this.direct = true; return false; }
  }

  // Поток нашёл точки. Если он сломался посреди занятия, модель переезжает на главный поток
  _answer({ type, kind, time, points, world, hand }) {
    this.busy = false;
    if (type === "failed") { this.worker?.terminate(); this.worker = null; this.direct = true; this.models = {}; this.use(this.kind).catch(() => {}); return; }
    if (type !== "points" || kind !== this.kind || !this.stream) return;
    this.lastRun = time; this._keep(points, world, hand); this.fresh = true;
  }

  // hand: левая это рука или правая, решает модель. Камера отдаёт кадр не зеркальным и спереди, и сзади телефона (зеркало только на экране), поэтому переворачивать ответ не нужно
  _keep(points, world, hand) {
    this.points = points; this.world = world; this.hand = hand ? (hand.categoryName === "Right" ? hand.score : -hand.score) : 0;      // от -1 точно левая до 1 точно правая, 0 неизвестно
    if (this.kind === "hand" && this.points) this.points = this.points.map((p) => ({ ...p, visibility: 1 }));       // у кисти модель не говорит, насколько уверена в точке
  }

  // Сколько миллисекунд занимает один кадр. Первые кадры медленные (разогрев), поэтому берём последний.
  _measure(landmarker) {
    let spent = 0;
    for (let i = 0; i < 3; i += 1) { const start = performance.now(); landmarker.detectForVideo(this.video, start); spent = performance.now() - start; }
    return spent;
  }

  // Прогоняет новый кадр через модель, но не чаще maxFps раз в секунду. true, если появились новые точки.
  detect(now, maxFps = 25) {
    if (!this.landmarker || !this.stream || this.video.readyState < 2) return false;
    const { fresh } = this; this.fresh = false;                        // точки, которые поток прислал с прошлого раза
    if (this.busy || now - this.sent < 1000 / maxFps || this.video.currentTime === this.lastFrame) return fresh;
    this.sent = now; this.lastFrame = this.video.currentTime;
    if (this.landmarker === "worker") {
      const { kind } = this; this.busy = true;
      createImageBitmap(this.video).then((image) => this.worker.postMessage({ type: "frame", kind, time: now, image }, [image])).catch(() => { this.busy = false; });
      return fresh;
    }
    this.lastRun = now;
    const found = this.landmarker.detectForVideo(this.video, performance.now());
    this._keep(found.landmarks[0] || null, found.worldLandmarks[0] || null, found.handedness?.[0]?.[0]);
    return true;
  }

  // Камеру выдернули или её забрала другая программа
  get lost() { return Boolean(this.stream) && this.stream.getVideoTracks().every((track) => track.readyState === "ended"); }

  stop() {
    if (this.stream) this.stream.getTracks().forEach((track) => track.stop());
    this.stream = null; this.points = null;
  }
}
