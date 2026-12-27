// Локальный сервер. Нужен для разработки и чтобы играть с телефоном без интернета.
//   npm start            экран: http://localhost:8000, телефон: https://<адрес ноутбука>:8443/phone/
//   npm start -- 9000    другой порт для экрана
import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../site/", import.meta.url)), certFile = fileURLToPath(new URL("../.cert.json", import.meta.url));
const port = Number(process.argv[2] || 8000), phonePort = 8443;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };

// Адреса ноутбука в сети Wi-Fi. Сети виртуальных машин пропускаем: телефон их не видит
function addresses() {
  return Object.entries(os.networkInterfaces()).filter(([name]) => !/virtual|vmware|vethernet|vbox|docker|wsl|tailscale|loopback/i.test(name))
    .flatMap(([, list]) => list).filter((a) => a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254.")).map((a) => a.address);
}
const phoneUrl = () => { const [address] = addresses(); return address && secure ? `https://${address}:${phonePort}/phone/` : null; };

// ---------- связь телефона и экрана: что прислал телефон, сразу отдаём экрану с тем же кодом ----------
const screens = new Map(), wants = new Map(), news = new Map();   // wants: что экран просит искать, тело или кисть. news: последние новости занятия, телефон забирает их вместе с ответом на кадр
function link(request, response, url) {
  const code = url.searchParams.get("code"), json = (status, data) => response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(data));
  if (url.pathname === "/link/info") return phoneUrl() ? json(200, { url: phoneUrl() }) : json(404, {});
  if (!/^(\d{6}|[0-9a-f]{32})$/.test(code || "")) return json(400, {});
  if (url.pathname === "/link/want" && request.method === "POST") { wants.set(code, url.searchParams.get("kind") === "hand" ? "hand" : "pose"); return json(200, {}); }
  if (url.pathname === "/link/listen") {
    response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }); response.write(":\n\n");
    if (!screens.has(code)) screens.set(code, new Set());
    screens.get(code).add(response);
    request.on("close", () => { screens.get(code)?.delete(response); if (!screens.get(code)?.size) { screens.delete(code); wants.delete(code); news.delete(code); } });
    return;
  }
  if (["/link/send", "/link/say"].includes(url.pathname) && request.method === "POST") {
    let body = "";
    request.on("data", (part) => { body += part; if (body.length > 20000) request.destroy(); });
    request.on("end", () => {
      const list = screens.get(code) || new Set();
      if (url.pathname === "/link/say") { try { if (list.size) news.set(code, JSON.parse(body)); } catch { /* испорченное сообщение пропускаем */ } return json(200, {}); }
      for (const screen of list) screen.write(`data: ${body.replace(/[\r\n]/g, "")}\n\n`);
      json(200, { screens: list.size, want: wants.get(code), news: news.get(code) });
    });
    return;
  }
  json(404, {});
}

function answer(request, response) {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname.startsWith("/link/")) return link(request, response, url);
  let file = path.join(root, decodeURIComponent(url.pathname));
  if (!file.startsWith(root) || !fs.existsSync(file)) return response.writeHead(404).end("Нет такого файла");
  if (fs.statSync(file).isDirectory()) {
    if (!url.pathname.endsWith("/")) return response.writeHead(301, { Location: `${url.pathname}/` }).end();
    file = path.join(file, "index.html");
    if (!fs.existsSync(file)) return response.writeHead(404).end("Нет такого файла");
  }
  response.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Content-Length": fs.statSync(file).size, "Cache-Control": "no-cache" });
  fs.createReadStream(file).pipe(response);
}

// Телефон включает камеру только на https, поэтому делаем себе сертификат. Он хранится в .cert.json и в репозиторий не попадает
async function certificate() {
  const names = addresses();
  try { const old = JSON.parse(fs.readFileSync(certFile, "utf8")); if (old.until > Date.now() && names.every((n) => old.names.includes(n))) return old; } catch { /* файла ещё нет */ }
  const { generate } = await import("selfsigned"), until = new Date(Date.now() + 90 * 864e5);
  const made = await generate([{ name: "commonName", value: "movemo" }], { notAfterDate: until, algorithm: "sha256", extensions: [{ name: "subjectAltName", altNames: [{ type: 2, value: "localhost" }, ...names.map((ip) => ({ type: 7, ip }))] }] });
  const fresh = { key: made.private, cert: made.cert, names, until: until.getTime() };
  fs.writeFileSync(certFile, JSON.stringify(fresh), { mode: 0o600 });
  return fresh;
}

let secure = false;
http.createServer(answer).listen(port, "127.0.0.1", () => console.log(`Экран:   http://localhost:${port}`));
try {
  const { key, cert } = await certificate();
  https.createServer({ key, cert }, answer).on("error", (e) => console.log(`Телефон без интернета не подключить: ${e.message}`))
    .listen(phonePort, "0.0.0.0", () => { secure = true; console.log(phoneUrl() ? `Телефон: ${phoneUrl()} (в той же сети Wi-Fi, код будет на экране)` : "Телефон: ноутбук не в сети Wi-Fi"); });
} catch (error) { console.log(error.code === "ERR_MODULE_NOT_FOUND" ? "Чтобы подключать телефон без интернета, один раз запусти: npm install" : error); }
