// То, чего нет в старых браузерах телевизоров. Сборка (tools/build.mjs) ставит этот файл перед main.js, и вместе они становятся old/app.js. Новые браузеры его не загружают.
const add = (thing, name, value) => { if (thing && !thing[name]) Object.defineProperty(thing, name, { value, configurable: true, writable: true }); };

add(window, "globalThis", window);
add(window, "structuredClone", (thing) => JSON.parse(JSON.stringify(thing)));       // копируем только обычные данные: план и дневник
add(window, "queueMicrotask", (run) => { Promise.resolve().then(run); });
add(Object, "fromEntries", (pairs) => { const made = {}; for (const [key, value] of pairs) made[key] = value; return made; });
add(Object, "hasOwn", (thing, key) => Object.prototype.hasOwnProperty.call(thing, key));
for (const kind of [Array, String]) add(kind.prototype, "at", function at(i) { return this[i < 0 ? this.length + i : i]; });
add(Array.prototype, "findLast", function findLast(fits) { for (let i = this.length - 1; i >= 0; i -= 1) if (fits(this[i], i, this)) return this[i]; return undefined; });
add(Array.prototype, "findLastIndex", function findLastIndex(fits) { for (let i = this.length - 1; i >= 0; i -= 1) if (fits(this[i], i, this)) return i; return -1; });
add(Blob.prototype, "text", function text() { return new Response(this).text(); }); add(Blob.prototype, "arrayBuffer", function arrayBuffer() { return new Response(this).arrayBuffer(); });
add(Array.prototype, "flat", function flat(depth = 1) { return this.reduce((all, one) => all.concat(Array.isArray(one) && depth > 0 ? one.flat(depth - 1) : [one]), []); });
add(Array.prototype, "flatMap", function flatMap(change) { return this.map(change).flat(); });
add(String.prototype, "replaceAll", function replaceAll(from, to) { return this.split(from).join(to); });
add(Promise, "any", (list) => new Promise((resolve, reject) => { let left = list.length; for (const one of list) Promise.resolve(one).then(resolve, (error) => { left -= 1; if (!left) reject(error); }); }));
add(Element.prototype, "replaceChildren", function replaceChildren(...nodes) { while (this.lastChild) this.removeChild(this.lastChild); this.append(...nodes); });
add(HTMLImageElement.prototype, "decode", function decode() { return new Promise((done, fail) => { if (this.complete && this.naturalWidth) done(); else { this.addEventListener("load", () => done()); this.addEventListener("error", fail); } }); });
if (!("isConnected" in Node.prototype)) Object.defineProperty(Node.prototype, "isConnected", { get() { return document.documentElement.contains(this); } });
// Скруглённый прямоугольник с одним радиусом: другого в играх нет
add(CanvasRenderingContext2D.prototype, "roundRect", function roundRect(x, y, w, h, radius = 0) {
  const r = Math.min(Array.isArray(radius) ? radius[0] : radius, Math.abs(w) / 2, Math.abs(h) / 2);
  this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
});

// Умеет ли браузер отступы между flex-элементами: спросить нельзя, поэтому меряем
const probe = document.createElement("div"); probe.style.cssText = "display:flex;flex-direction:column;row-gap:1px;position:absolute"; probe.append(document.createElement("i"), document.createElement("i"));
document.body.append(probe); if (probe.scrollHeight !== 1) document.documentElement.classList.add("noGap"); probe.remove();

// Прямая связь с телефоном. Новый телефон описывает канал данных по-новому, а браузер старше Chrome 62 такую строку отвергает, и связи нет.
// Прежнюю запись понимают все, кто сюда попал, поэтому переводим в неё
export const oldChannel = (sdp) => sdp.replace(/^m=application (\d+) (?:UDP|TCP)\/DTLS\/SCTP webrtc-datachannel/gm, "m=application $1 DTLS/SCTP 5000").replace(/^a=sctp-port:(\d+)/gm, "a=sctpmap:$1 webrtc-datachannel 1024");
const Direct = globalThis.RTCPeerConnection?.prototype;
if (Direct && !Direct.addTransceiver) {
  const accept = Direct.setRemoteDescription;
  Direct.setRemoteDescription = function (about, ...rest) { return accept.call(this, about?.sdp ? new RTCSessionDescription({ type: about.type, sdp: oldChannel(about.sdp) }) : about, ...rest); };
}
