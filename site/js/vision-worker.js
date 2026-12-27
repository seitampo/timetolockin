// Поиск тела на картинке идёт здесь, в отдельном потоке: он занимает 20 и больше миллисекунд, и на главном потоке от него дёргалась бы игра.
// Это обычный, а не модульный поток: вычислительная часть MediaPipe загружается через importScripts.
const running = {};
let last = 0;
const stamp = () => { last = Math.max(last + 1, performance.now()); return last; };       // модель требует, чтобы время кадров росло

// Сколько миллисекунд занимает один кадр. Первые кадры медленные (разогрев), поэтому берём последний
function measure(landmarker, image) {
  let spent = 0;
  for (let i = 0; i < 3; i += 1) { const start = performance.now(); landmarker.detectForVideo(image, stamp()); spent = performance.now() - start; }
  return spent;
}

// Пробуем видеокарту. Если её нет или она медленная, сравниваем с процессором и берём более быстрый вариант
async function load({ kind, files, model, image }) {
  const { HandLandmarker, PoseLandmarker } = await import("../vendor/mediapipe.js");
  const create = (delegate) => (kind === "hand" ? HandLandmarker : PoseLandmarker).createFromOptions(files, { baseOptions: { modelAssetBuffer: new Uint8Array(model.slice(0)), delegate }, runningMode: "VIDEO", [kind === "hand" ? "numHands" : "numPoses"]: 1 });
  let gpu = null, gpuTime = Infinity;
  try { gpu = await create("GPU"); gpuTime = measure(gpu, image); } catch { gpu = null; gpuTime = Infinity; }
  if (gpuTime <= 45) return gpu;
  const cpu = await create("CPU"), cpuTime = measure(cpu, image), [best, unused] = cpuTime < gpuTime ? [cpu, gpu] : [gpu, cpu];
  unused?.close();
  return best;
}

self.onmessage = async ({ data }) => {
  const { type, kind, image, time } = data;
  try {
    if (type === "load") { running[kind] = await load(data); self.postMessage({ type: "loaded", kind }); return; }
    const found = running[kind].detectForVideo(image, stamp());
    self.postMessage({ type: "points", kind, time, points: found.landmarks[0] || null, world: found.worldLandmarks[0] || null, hand: found.handedness?.[0]?.[0] });
  } catch (error) { self.postMessage({ type: "failed", kind, text: String(error) }); } finally { image?.close(); }
};
