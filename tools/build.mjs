// Собирает версии, которые работают без интернета и открываются двойным щелчком: npm run build
// dist/movemo.html это приложение, dist/zapis.html это страница съёмки. Код, стили, шрифты и модель лежат внутри файла.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url)), site = path.join(root, "site"), dist = path.join(root, "dist");
const MIME = { ".woff2": "font/woff2", ".svg": "image/svg+xml", ".webp": "image/webp" };
const inline = (file) => `data:${MIME[path.extname(file)]};base64,${fs.readFileSync(file).toString("base64")}`;
const pack = (name) => zlib.gzipSync(fs.readFileSync(path.join(site, "vendor", name)), { level: 9 }).toString("base64");
const assets = JSON.stringify({ loader: pack("vision_wasm_internal.js"), wasm: pack("vision_wasm_internal.wasm"), pose: pack("pose_landmarker_full.task"), hand: pack("hand_landmarker.task") });

async function single(page, output) {
  const folder = path.dirname(path.join(site, page));
  let html = fs.readFileSync(path.join(site, page), "utf8");
  const script = html.match(/<script type="module" src="(.+?)"><\/script>/);
  const code = await build({ entryPoints: [path.join(folder, script[1])], bundle: true, format: "iife", charset: "utf8", write: false, logOverride: { "empty-import-meta": "silent" } });
  const js = code.outputFiles[0].text.replaceAll("</script", "<\\/script");
  // Вторым параметром replace берём функцию: в коде встречается "$&", а в строке замены это особый знак
  html = html
    .replace(script[0], () => `<script>window.PoseAssets = ${assets};</script>\n<script>\n${js}</script>`)
    .replace(/<link rel="stylesheet" href="(.+?)">/g, (_, href) => {
      const file = path.join(folder, href);
      return `<style>\n${fs.readFileSync(file, "utf8").replace(/url\("(.+?)"\)/g, (__, url) => `url("${inline(path.join(path.dirname(file), url))}")`)}</style>`;
    })
    .replace(/(<link rel="icon" href=")(.+?)"/, (_, start, href) => `${start}${inline(path.join(folder, href))}"`)
    .replace("connect-src 'self' blob: data:", "connect-src blob: data:");                      // этому файлу свои адреса не нужны, остаётся только связь с телефоном
  fs.mkdirSync(dist, { recursive: true });
  fs.writeFileSync(path.join(dist, output), html);
  console.log(`dist/${output}: ${(html.length / 1e6).toFixed(1)} МБ`);
}
await single("index.html", "movemo.html");
await single("record/index.html", "zapis.html");
