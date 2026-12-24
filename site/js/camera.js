// Камера и модель MediaPipe, которая находит 33 точки тела. Видео не записывается и никуда не отправляется.
import { PoseLandmarker } from "../vendor/mediapipe.js";

const FILES = { loader: "vision_wasm_internal.js", wasm: "vision_wasm_internal.wasm", model: "pose_landmarker_full.task" };
const TOTAL = 23.5e6;                                              // сколько байт весит модель, чтобы показать ход загрузки

async function unpack(base64) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
// На сайте файлы лежат рядом и скачиваются один раз. В версии одним файлом они уже внутри страницы (window.PoseAssets).
async function readFile(name, onbytes) {
  if (window.PoseAssets) return unpack(window.PoseAssets[name]);
  const response = await fetch(new URL(`../vendor/${FILES[name]}`, import.meta.url));
  if (!response.ok) throw new Error("не скачалась модель, проверь интернет");
  const reader = response.body.getReader(), parts = [];
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); onbytes(value.length); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

export class PoseCamera {
  constructor(video) { this.video = video; this.landmarker = null; this.points = null; this.lastRun = 0; this.lastFrame = -1; }
  get time() { return this.lastRun; }                              // когда снят последний кадр, мс
  get width() { return this.video.videoWidth; }
  get height() { return this.video.videoHeight; }

  // onprogress получает долю от 0 до 1, пока скачивается модель. facing: "user" камера у экрана, "environment" сзади телефона
  async start(onprogress = () => {}, facing = "user") {
    this.points = null;
    if (!navigator.mediaDevices) throw Object.assign(new Error("нет камеры"), { name: "NotFoundError" });
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: facing }, audio: false });
    this.stop(); this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play();
    if (!this.landmarker) await this._loadModel(onprogress);
  }

  async _loadModel(onprogress) {
    let bytes = 0;
    const [loader, wasm, model] = await Promise.all(Object.keys(FILES).map((name) => readFile(name, (n) => { bytes += n; onprogress(Math.min(1, bytes / TOTAL)); })));
    const files = {
      wasmLoaderPath: URL.createObjectURL(new Blob([loader], { type: "text/javascript" })),
      wasmBinaryPath: URL.createObjectURL(new Blob([wasm], { type: "application/wasm" })),
    };
    const create = (delegate) => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: "VIDEO", numPoses: 1 });

    // Пробуем видеокарту. Если её нет или она медленная, сравниваем с процессором и берём более быстрый вариант.
    let gpu = null, gpuTime = Infinity;
    try { gpu = await create("GPU"); gpuTime = this._measure(gpu); } catch { gpu = null; gpuTime = Infinity; }
    if (gpuTime <= 45) { this.landmarker = gpu; return; }
    const cpu = await create("CPU"), cpuTime = this._measure(cpu);
    this.landmarker = cpuTime < gpuTime ? cpu : gpu;
    const unused = this.landmarker === cpu ? gpu : cpu;
    if (unused) unused.close();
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
    if (now - this.lastRun < 1000 / maxFps || this.video.currentTime === this.lastFrame) return false;
    this.lastRun = now; this.lastFrame = this.video.currentTime;
    this.points = this.landmarker.detectForVideo(this.video, performance.now()).landmarks[0] || null;
    return true;
  }

  // Камеру выдернули или её забрала другая программа
  get lost() { return Boolean(this.stream) && this.stream.getVideoTracks().every((track) => track.readyState === "ended"); }

  stop() {
    if (this.stream) this.stream.getTracks().forEach((track) => track.stop());
    this.stream = null; this.points = null;
  }
}

export const CAMERA_ERRORS = {
  NotAllowedError: "Браузер не дал доступ к камере. Нажми на значок камеры в строке адреса, разреши и попробуй ещё раз.",
  NotFoundError: "Камера не найдена. Подключи её и попробуй ещё раз.",
  NotReadableError: "Камера занята другой программой. Закрой её и попробуй ещё раз.",
};
