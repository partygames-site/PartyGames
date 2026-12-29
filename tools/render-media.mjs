#!/usr/bin/env node
/* =========================================================
   SCREENSHOT E MINI VIDEO DEI GIOCHI
   Per ogni gioco e lingua apre la pagina reale (da dist/), esegue
   una breve sequenza di clic e registra l'area di gioco:
     public/assets/media/<id>-<lingua>.mp4   video in loop, muto
     public/assets/media/<id>-<lingua>.webp  screenshot (poster)
   Le pagine di gioco e le guide li mostrano (vedi templates).

   Uso:   node tools/build.mjs && node tools/render-media.mjs [filtro]
   Richiede ffmpeg nel PATH (oppure variabile FFMPEG).
   ========================================================= */

import http from "node:http";
import { spawnSync } from "node:child_process";
import { promises as fs, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { ROOT } from "./brand.mjs";
import { launch } from "./cdp.mjs";
import { SITE } from "../src/config.mjs";
import { GAMES } from "../src/games/registry.mjs";

const DIST = path.join(ROOT, "dist");
const OUT = path.join(ROOT, "public/assets/media");
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const VIEW_W = 1100, VIEW_H = 1300, OUT_W = 800;

/* Sequenze: pre = prima della registrazione, rec = registrate,
   poster = punto della clip (0-1) usato come screenshot (predefinito 0.6).
   Passi: ["wait", ms] · ["click", selettore, ms] · ["nth", selettore, indice, ms]
          ["submit", selettore form, valore, ms] (scrive nel primo campo e invia)
          ["tap", selettore, fx, fy, ms] (tocco col puntatore nel punto fx, fy dell'elemento, 0-1) */
const SCRIPTS = {
  "most-likely": { poster: 0.15, rec: [["wait", 1200], ["click", "[data-vote]", 2600], ["click", "[data-next]", 1600]] },
  "dilemmi": { rec: [["wait", 900], ["click", '[data-option="a"]', 280], ["click", '[data-option="a"]', 280], ["click", '[data-option="a"]', 280],
    ["click", '[data-option="b"]', 280], ["click", '[data-option="b"]', 600], ["click", "[data-discuss]", 2600]] },
  "coppie": { pre: [["click", "[data-start]", 900]], rec: [["wait", 1800], ["click", "[data-next]", 1800], ["click", "[data-next]", 1600]] },
  "fire-down": { poster: 0.3, rec: [["wait", 900], ["click", "[data-timer]", 2400], ["nth", ".gk-chip", 0, 1400], ["click", "[data-next]", 1400]] },
  "nomi-cose-citta": { rec: [["wait", 900], ["click", "[data-draw]", 2800], ["click", "[data-next]", 1600]] },
  "ordina": { rec: [["wait", 2200], ["click", "[data-reveal]", 2800]] },
  "top10": { rec: [["wait", 2000], ["click", "[data-show-all]", 3200]] },
  "thermostat": { pre: [["click", "[data-start]", 900]], rec: [["wait", 1000], ["submit", "form", "50", 1700], ["submit", "form", "75", 1700], ["submit", "form", "62", 1700]] },
  "il-picco": { rec: [["wait", 2200], ["click", "[data-reveal]", 2800]] },
  "skill-test": { rec: [["wait", 1800], ["nth", ".sk-cell", 2, 1600], ["click", "[data-next]", 1800]] },
  "battaglia-asta": { pre: [["nth", ".st-cat", 0, 900]], rec: [["wait", 800], ["click", '[data-add="1"]', 450], ["click", '[data-add="5"]', 700],
    ["click", '[data-assign="0"]', 1300], ["click", '[data-add="2"]', 600], ["click", '[data-assign="1"]', 1600]] },
  "canzoni-emoji": { rec: [["wait", 900], ["click", "[data-timer]", 2200], ["click", "[data-hint]", 1300], ["click", "[data-reveal]", 2400]] },
  "parola-nascosta": { rec: [["wait", 900], ["click", "[data-start]", 3000], ["click", "[data-reveal]", 2400]] },
  "duello-lampo": { rec: [["wait", 900], ["click", "[data-timer]", 2200], ["click", "[data-reveal]", 2400]] },
  "la-stecca": { pre: [["nth", ".st-cat", 0, 900]], rec: [["wait", 2200], ["click", "[data-reveal]", 2800]] },
  "intruso": { rec: [["wait", 1100], ["nth", ".in-flip", 0, 1200], ["nth", ".in-flip", 3, 1200], ["nth", ".in-flip", 6, 1500]] },
  "mappa": { poster: 0.8, rec: [["wait", 900], ["tap", "[data-map] svg", 0.42, 0.38, 700], ["click", "[data-confirm]", 1400],
    ["tap", "[data-map] svg", 0.6, 0.55, 700], ["click", "[data-confirm]", 2600]] },
  "indovinelli": { poster: 0.6, rec: [["wait", 1400], ["click", "[data-hint]", 1600], ["click", "[data-reveal]", 2200], ["nth", ".qz-who .gk-chip", 0, 1400]] },
  "quiz": { poster: 0.55, rec: [["wait", 900], ["click", "[data-timer]", 2400], ["nth", ".qz-option", 1, 2200], ["nth", ".qz-who .gk-chip", 0, 1600]] },
  "domande": { poster: 0.35, rec: [["wait", 2200], ["click", "[data-next]", 2200], ["click", "[data-next]", 1800]] },
  "chi-sono": { pre: [["click", "[data-start]", 4600]], rec: [["wait", 900], ["click", "[data-correct]", 1200], ["click", "[data-correct]", 1000],
    ["click", "[data-pass]", 1000], ["click", "[data-correct]", 1300]] }
};

/* Server statico minimo su dist/ */
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".mp4": "video/mp4", ".xml": "application/xml" };
function serve() {
  const server = http.createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(DIST, p);
    try {
      const body = await fs.readFile(file);
      res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
      res.end(body);
    } catch { res.writeHead(404); res.end("404"); }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

const runSteps = (steps) => `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const vis = (el) => el && el.offsetParent !== null;
  for (const s of ${JSON.stringify(steps)}) {
    const [kind] = s;
    if (kind === "wait") await sleep(s[1]);
    else if (kind === "click") { const el = [...document.querySelectorAll(s[1])].find(vis); if (el) el.click(); await sleep(s[2]); }
    else if (kind === "nth") { const el = [...document.querySelectorAll(s[1])].filter(vis)[s[2]]; if (el) el.click(); await sleep(s[3]); }
    else if (kind === "tap") {
      const el = [...document.querySelectorAll(s[1])].find(vis);
      if (el) { const r = el.getBoundingClientRect(), o = { bubbles: true, pointerId: 7, clientX: r.left + r.width * s[2], clientY: r.top + r.height * s[3] };
        el.dispatchEvent(new PointerEvent("pointerdown", o)); el.dispatchEvent(new PointerEvent("pointerup", o)); }
      await sleep(s[4]);
    }
    else if (kind === "submit") {
      const form = [...document.querySelectorAll("#game-stage " + s[1])].find(vis);
      const input = form && form.querySelector("input");
      if (input) { input.value = s[2]; input.dispatchEvent(new Event("input", { bubbles: true })); form.requestSubmit(); }
      await sleep(s[3]);
    }
  }
  window.__recDone = true;
  return true;
})()`;

async function record(browser, base, game, code, tmp) {
  const t = (await import(`../src/i18n/${code}.mjs`)).default;
  const url = `${base}${t.routes.games}${game.i18n[code].slug}/`.replace(/([^:])\/\/+/g, "$1/");
  const script = SCRIPTS[game.id];
  if (!script) throw new Error(`Nessuna sequenza per ${game.id}`);

  await browser.goto(url);
  await browser.evaluate(`new Promise((r) => { const s = document.getElementById("game-stage"); const ok = () => s.classList.contains("is-ready") ? r(true) : setTimeout(ok, 50); ok(); })`);
  await browser.evaluate(`document.getElementById("game-stage").scrollIntoView({ block: "start" }); new Promise((r) => setTimeout(() => r(true), 400))`);
  if (script.pre) await browser.evaluate(runSteps(script.pre));
  await browser.evaluate(`document.getElementById("game-stage").scrollIntoView({ block: "start" }); window.__recDone = false; new Promise((r) => setTimeout(() => r(true), 200))`);

  const rect = await browser.evaluate(`(() => { const r = document.getElementById("game-stage").getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(Math.min(r.height, ${VIEW_H} - r.top)) }; })()`);
  const clip = { ...rect, scale: 1 };

  const dir = path.join(tmp, `${game.id}-${code}`);
  await fs.mkdir(dir, { recursive: true });

  // Screencast: Chrome invia un fotogramma a ogni ridisegno della pagina
  const scrollY = await browser.evaluate("scrollY");
  const crop = { x: clip.x, y: clip.y - scrollY, width: clip.width, height: clip.height };
  const frames = [];
  const writes = [];
  let t0 = null;
  const off = browser.on("Page.screencastFrame", (p) => {
    browser.send("Page.screencastFrameAck", { sessionId: p.sessionId }).catch(() => {});
    const ts = p.metadata.timestamp * 1000;
    if (t0 === null) t0 = ts;
    const name = `f${String(frames.length).padStart(4, "0")}.jpg`;
    frames.push({ name, at: ts - t0 });
    writes.push(fs.writeFile(path.join(dir, name), Buffer.from(p.data, "base64")));
  });
  await browser.send("Page.startScreencast", { format: "jpeg", quality: 90, everyNthFrame: 1 });
  await browser.evaluate(runSteps(script.rec));
  await new Promise((r) => setTimeout(r, 150));
  await browser.send("Page.stopScreencast");
  off();
  await Promise.all(writes);
  if (!frames.length) throw new Error(`Nessun fotogramma registrato per ${game.id}-${code}`);
  // Tiene il fotogramma finale fino alla fine della sequenza
  frames.push({ name: frames[frames.length - 1].name, at: frames[frames.length - 1].at + 600 });

  // Elenco per il demuxer concat di ffmpeg, con la durata reale di ogni fotogramma
  let list = "";
  frames.forEach((f, i) => {
    const next = frames[i + 1] ? frames[i + 1].at : f.at + 400;
    list += `file '${f.name}'\nduration ${((next - f.at) / 1000).toFixed(3)}\n`;
  });
  list += `file '${frames[frames.length - 1].name}'\n`;
  await fs.writeFile(path.join(dir, "list.txt"), list);

  const base2 = path.join(OUT, `${game.id}-${code}`);
  const ff = (args) => {
    const r = spawnSync(FFMPEG, ["-y", "-loglevel", "error", ...args], { cwd: dir, encoding: "utf8" });
    if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
  };
  const cropF = `crop=${crop.width}:${crop.height}:${crop.x}:${crop.y}`;
  ff(["-f", "concat", "-safe", "0", "-i", "list.txt", "-vf", `${cropF},fps=24,scale=${OUT_W}:-2:flags=lanczos`, "-an",
    "-c:v", "libx264", "-preset", "slow", "-crf", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${base2}.mp4`]);
  // Poster: un fotogramma a metà azione
  // (posizione nel tempo, regolabile per gioco con script.poster)
  const total = frames[frames.length - 1].at;
  const at = total * (script.poster ?? 0.6);
  const poster = (frames.find((f) => f.at >= at) || frames[frames.length - 1]).name;
  ff(["-i", poster, "-vf", `${cropF},scale=${OUT_W}:-2:flags=lanczos`, "-c:v", "libwebp", "-quality", "78", `${base2}.webp`]);

  const size = (await fs.stat(`${base2}.mp4`)).size + (await fs.stat(`${base2}.webp`)).size;
  return { frames: frames.length, seconds: (frames[frames.length - 1].at / 1000).toFixed(1), kb: Math.round(size / 1024), w: OUT_W, h: Math.round(rect.height * OUT_W / rect.width / 2) * 2 };
}

async function main() {
  if (!existsSync(path.join(DIST, "index.html"))) throw new Error("dist/ non trovato: eseguire prima node tools/build.mjs");
  const filter = process.argv[2] || "";
  await fs.mkdir(OUT, { recursive: true });
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "pg-media-"));
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}${SITE.basePath}`;
  const browser = await launch({ width: VIEW_W, height: VIEW_H });
  const sizes = {};
  try {
    await browser.goto(`${base}/`);
    await browser.evaluate(`localStorage.setItem("pg_consent", JSON.stringify({ v: ${SITE.consentVersion}, ts: Date.now(), analytics: false, ads: false })); true`);
    for (const game of GAMES.filter((g) => g.status === "live" && g.id.includes(filter))) {
      for (const code of SITE.languages) {
        const r = await record(browser, base, game, code, tmp);
        sizes[`${game.id}-${code}`] = { w: r.w, h: r.h };
        console.log(`✔ ${game.id}-${code}  ${r.seconds} s, ${r.frames} fotogrammi, ${r.kb} KB`);
      }
    }
  } finally {
    await browser.close();
    server.close();
    await fs.rm(tmp, { recursive: true, force: true });
  }
  // Dimensioni dei video, lette dal build per width/height (niente spostamenti del layout)
  const manifestPath = path.join(OUT, "manifest.json");
  const old = existsSync(manifestPath) ? JSON.parse(await fs.readFile(manifestPath, "utf8")) : {};
  await fs.writeFile(manifestPath, JSON.stringify({ ...old, ...sizes }, null, 2) + "\n");
  console.log(`✔ media in public/assets/media/ (${Object.keys(sizes).length} giochi × lingua)`);
}

main().catch((err) => {
  console.error(`✖ ${err.message}`);
  process.exit(1);
});
