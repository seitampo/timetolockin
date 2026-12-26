// Не даём экрану погаснуть во время занятия. Браузер отпускает экран, когда вкладку прячут, поэтому потом просим снова
let lock = null, wanted = false;
async function ask() { try { lock = await navigator.wakeLock.request("screen"); } catch { lock = null; } }

export const Awake = {
  on() { wanted = true; ask(); },
  off() { wanted = false; lock?.release().catch(() => {}); lock = null; },
};
document.addEventListener("visibilitychange", () => { if (wanted && document.visibilityState === "visible") ask(); });
