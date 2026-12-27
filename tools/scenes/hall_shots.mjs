// Пустой зал музея глазами игры, каждый второй кадр перебежки. node hall_shots.mjs папка [run|final]   Нужен playwright. Картинки сравнивает hall.py marks
import { writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright"), SITE = new URL("../../site/", import.meta.url).pathname, OUT = process.argv[2], TYPE = { ".js": "text/javascript", ".html": "text/html", ".webp": "image/webp" };
const server = createServer(async (ask, answer) => {
  const path = new URL(ask.url, "http://x").pathname;
  if (path === "/") { answer.setHeader("Content-Type", TYPE[".html"]); answer.end("<!doctype html>"); return; }
  try { const body = await readFile(join(SITE, path)); answer.setHeader("Content-Type", TYPE[extname(path)] ?? "application/octet-stream"); answer.end(body); } catch { answer.statusCode = 404; answer.end(); }
}).listen(0, "127.0.0.1");
await new Promise((done) => { server.on("listening", done); });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const [name, count] of [["run", 120], ["final", 225]].filter(([name]) => !process.argv[3] || process.argv[3] === name)) {
  const page = await browser.newPage({ userAgent: "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/120.0 Safari/537.36" }); await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.evaluate(async (name) => { const { Hall, Screen } = await import("/new/hall.js"); globalThis.hall = new Hall(name); globalThis.view = Screen; await globalThis.hall.load(); }, name);
  for (let k = 0; k < count; k += 2) writeFileSync(join(OUT, `${name}-shot${k}.png`), Buffer.from((await page.evaluate((k) => { globalThis.hall.draw(k); return globalThis.view.canvas.toDataURL("image/png"); }, k)).split(",")[1], "base64"));
  await page.close(); console.log(name, "снято");
}
await browser.close(); server.close();
