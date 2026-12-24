// Маленький сервер для разработки: node tools/serve.mjs, потом открыть http://localhost:8000
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = new URL("../site/", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1"), port = Number(process.argv[2] || 8000);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png" };
http.createServer((request, response) => {
  let file = path.join(root, decodeURIComponent(new URL(request.url, "http://localhost").pathname));
  if (file.endsWith(path.sep) || (fs.existsSync(file) && fs.statSync(file).isDirectory())) file = path.join(file, "index.html");
  if (!file.startsWith(path.normalize(root)) || !fs.existsSync(file)) { response.writeHead(404).end("Нет такого файла"); return; }
  response.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Content-Length": fs.statSync(file).size, "Cache-Control": "no-cache" });
  fs.createReadStream(file).pipe(response);
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
