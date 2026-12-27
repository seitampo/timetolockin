// Телефон читает QR-код с большого экрана. Если код не читается, его шесть цифр можно набрать
import { t } from "../i18n.js";
import { CAMERA_ERRORS } from "../problems.js";
import { CONFIG } from "../config.js";
import { readCode } from "../link.js";
import { Pair } from "../pair.js";
import { $, button, el, go, heading, icon, show, view } from "../dom.js";

// oncode(код): что делать дальше. onalone: заниматься без большого экрана. onclose: закрыли крестиком
export function openScan({ oncode = (code) => { Pair.connect({ code }); go.home(); }, onalone = () => go.pain({ view: view() }), onclose = go.home } = {}) {
  const video = el("video", { playsinline: true, muted: true, "aria-label": t`Что видит камера` }), message = el("p", { role: "status" });
  const input = el("input", { id: "digits", inputmode: "numeric", autocomplete: "off", maxlength: "7", placeholder: "000 000", oninput: () => { const found = readCode(input.value); if (found) use(found); else message.textContent = ""; } });
  const typing = el("div", { class: "typing", hidden: true }, el("label", { for: "digits" }, t`Шесть цифр под QR-кодом`), input);
  const byHand = button(t`Ввести 6 цифр вместо кода`, () => { typing.hidden = false; byHand.hidden = true; input.focus(); }, "line");
  let stream = null, closed = false;
  const close = () => { closed = true; stream?.getTracks().forEach((track) => track.stop()); };
  const leave = (next) => { close(); next(); };
  function use({ code, url }) { close(); if (url) { location.href = url; return; } oncode(code); }

  show("scan", null, video, el("div", { class: "aim", "aria-hidden": "true" }),
    el("div", { class: "over" }, button(icon("close"), () => leave(onclose), "round", { "aria-label": t`Закрыть` }), heading(t`Наведи на код на большом экране`), message),
    el("div", { class: "sheetUp" }, el("p", {}, t`Открой на телевизоре или ноутбуке `, el("b", {}, CONFIG.site.replace("https://", "").replace(/\/$/, "")), t`. На ноутбуке нажми «Показать QR для телефона»`), typing, byHand, button([icon("phone"), t`Заниматься без экрана`], () => leave(onalone), "line")));

  look().catch((error) => { if (!closed) { message.textContent = CAMERA_ERRORS[error.name] || t`Камера не запустилась: ${error.message || error}`; byHand.click(); } });

  async function look() {
    if (!navigator.mediaDevices) throw Object.assign(new Error(t`нет камеры`), { name: "NotFoundError" });
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    if (closed) return close();
    video.srcObject = stream; await video.play();
    const { default: jsQR } = await import("../../vendor/jsqr.js"), canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
    while (!closed && video.isConnected) {
      const scale = Math.min(1, 900 / Math.max(video.videoWidth, video.videoHeight)), w = canvas.width = Math.round(video.videoWidth * scale), h = canvas.height = Math.round(video.videoHeight * scale);
      if (w && h) {
        ctx.drawImage(video, 0, 0, w, h);
        const seen = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" }), found = seen && readCode(seen.data);
        if (found) return use(found);
        if (seen) message.textContent = t`Это другой код. Нужен тот, что показывает Movemo`;
      }
      await new Promise((resolve) => { setTimeout(resolve, 150); });
    }
    close();
  }
}
