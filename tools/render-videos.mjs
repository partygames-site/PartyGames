#!/usr/bin/env node
/* =========================================================
   GENERATORE DI VIDEO VERTICALI PER I SOCIAL (TikTok, Reels, Pinterest)
   Crea brevi video 1080×1920 dai contenuti dei giochi:
     - quiz "Indovina la canzone dalle emoji" (3 canzoni per video)
     - "Indovina la Top 10" (una classifica per video)
     - "Preferiresti…?" (2 dilemmi per video)
   Ogni video è una pagina HTML animata, catturata fotogramma per
   fotogramma con Chrome headless e codificata in MP4 con ffmpeg.
   Nessuna musica: l'audio di tendenza si aggiunge dall'app social.

   Uso:   node tools/render-videos.mjs            (tutti i video)
          node tools/render-videos.mjs it-01      (solo i video il cui nome contiene "it-01")
   Uscita: marketing/videos/ (fuori da git)
   Richiede: ffmpeg nel PATH (oppure variabile FFMPEG)
   ========================================================= */

import { spawn } from "node:child_process";
import { once } from "node:events";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { ROOT, LOGO, FONT_CSS, esc } from "./brand.mjs";
import { launch } from "./cdp.mjs";
import { GAMES } from "../src/games/registry.mjs";

const OUT = path.join(ROOT, "marketing/videos");
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const FPS = 30;
const W = 1080, H = 1920;

const data = async (file) => (await import(pathToFileURL(path.join(ROOT, "public/assets/data", file)).href)).default;
const color = (id) => GAMES.find((g) => g.id === id).color;

/* ---------------- Testi dei video ---------------- */
const TXT = {
  it: {
    cta: "Gioca gratis su partygamesclub.com",
    emojiHook1: "Indovina la canzone", emojiHook2: "dalle emoji 🎵", emojiHookSub: "3 canzoni · 5 secondi ciascuna",
    song: "Canzone {n}/3", emojiOut1: "Quante ne hai indovinate?", emojiOut2: "Scrivilo nei commenti 👇",
    topHook: "Riesci a nominarli tutti e 10?", topTimer: "Hai 10 secondi", topOut1: "Quanti ne sapevi?", topOut2: "Scrivilo nei commenti 👇",
    dilEyebrow: "Preferiresti… {n}/2", dilComment: "Commenta A o B 👇", dilOut1: "Le tue scelte?", dilOut2: "Scrivile nei commenti (es. A-B) 👇"
  },
  en: {
    cta: "Play free at partygamesclub.com",
    emojiHook1: "Guess the song", emojiHook2: "from the emoji 🎵", emojiHookSub: "3 songs · 5 seconds each",
    song: "Song {n}/3", emojiOut1: "How many did you get?", emojiOut2: "Tell us in the comments 👇",
    topHook: "Can you name all 10?", topTimer: "You have 10 seconds", topOut1: "How many did you get?", topOut2: "Tell us in the comments 👇",
    dilEyebrow: "Would you rather… {n}/2", dilComment: "Comment A or B 👇", dilOut1: "Your picks?", dilOut2: "Drop them in the comments (e.g. A-B) 👇"
  }
};

/* ---------------- Contenuti scelti per i video ----------------
   Canzoni e classifiche molto note, per far commentare il più possibile. */
const PLAN = {
  it: {
    emoji: [["Azzurro", "Sapore di sale", "Bohemian Rhapsody"], ["Nel blu dipinto di blu", "Occidentali's Karma", "Waka Waka"],
      ["50 Special", "Felicità", "Thriller"], ["Gelato al cioccolato", "Andiamo a comandare", "Despacito"],
      ["Laura non c'è", "Vamos a la playa", "Happy"], ["Bella", "Sarà perché ti amo", "Dancing Queen"]],
    top10: ["I 10 Paesi più Popolosi al Mondo", "Le 10 Città più Popolose d'Italia", "I 10 Animali Terrestri più Veloci",
      "I 10 Videogiochi più Venduti di Sempre", "Le 10 Squadre più Titolate della Serie A (Scudetti)", "I 10 Nomi Femminili più Dati in Italia nel 2024"],
    dilemmi: [[["morali", 5], ["milione", 1]], [["morali", 7], ["milione", 0]], [["morali", 11], ["milione", 6]],
      [["morali", 1], ["milione", 4]], [["morali", 0], ["milione", 10]], [["morali", 9], ["milione", 11]]]
  },
  en: {
    emoji: [["Bohemian Rhapsody", "Shape of You", "Let It Go"], ["Thriller", "Uptown Funk", "Dancing Queen"],
      ["Yellow Submarine", "Happy", "Shake It Off"], ["Eye of the Tiger", "Levitating", "Believer"],
      ["Umbrella", "Hotel California", "All Star"], ["Firework", "Africa", "Old Town Road"]],
    top10: ["The 10 Most Populous Countries", "The 10 Fastest Land Animals", "The 10 Highest-Grossing Films of All Time",
      "The 10 Best-Selling Video Games of All Time", "The 10 Most Common Phobias", "The 10 Most Popular Dog Breeds"],
    dilemmi: [[["moral", 5], ["million", 1]], [["moral", 7], ["million", 0]], [["moral", 11], ["million", 6]],
      [["moral", 1], ["million", 4]], [["moral", 0], ["million", 10]], [["moral", 9], ["million", 11]]]
  }
};

/* ---------------- Costruzione delle scene ----------------
   Ogni elemento animato ha data-in (secondo di entrata), data-out
   (uscita, facoltativo) e data-anim (up | pop | fade). I conti alla
   rovescia hanno data-cd (inizio) e data-dur; le barre data-bar. */
const fmt = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k]);

function anim(inT, outT, kind = "up") {
  return `data-in="${inT}"${outT != null ? ` data-out="${outT}"` : ""} data-anim="${kind}"`;
}

function ring(start, dur, inT, outT, size = 240) {
  const r = size / 2 - 14, c = (2 * Math.PI * r).toFixed(1);
  return `<div class="ring" style="width:${size}px;height:${size}px" ${anim(inT, outT, "pop")}>
    <svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring__bg"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring__fg" stroke-dasharray="${c}" data-ring="${start}" data-dur="${dur}" data-c="${c}"/></svg>
    <span class="ring__num" data-cd="${start}" data-dur="${dur}">${dur}</span></div>`;
}

function emojiScene(t, songs) {
  let html = `<div class="center" style="top:520px">
    <h1 class="hook" ${anim(0, 2.2, "pop")}>${esc(t.emojiHook1)}<br><span class="accent">${esc(t.emojiHook2)}</span></h1>
    <p class="sub" ${anim(0.3, 2.2)}>${esc(t.emojiHookSub)}</p></div>`;
  songs.forEach((s, k) => {
    const st = 2.2 + k * 7.2, end = st + 7.2;
    html += `<div class="center" style="top:330px"><p class="label" ${anim(st, end)}>${esc(fmt(t.song, { n: k + 1 }))}</p></div>
      <div class="center" style="top:470px"><div class="emoji" ${anim(st + 0.1, end, "pop")}>${s.e}</div></div>
      <div class="center" style="top:860px">${ring(st + 0.5, 5, st + 0.3, st + 5.5)}</div>
      <div class="center" style="top:860px"><div class="reveal" ${anim(st + 5.5, end, "pop")}>
        <p class="reveal__title">🎵 ${esc(s.title)}</p><p class="reveal__by">${esc(s.artist)} · ${s.year}</p></div></div>`;
  });
  const o = 2.2 + songs.length * 7.2;
  html += `<div class="center" style="top:640px"><h2 class="out" ${anim(o, null, "pop")}>${esc(t.emojiOut1)}</h2>
    <p class="out2" ${anim(o + 0.3)}>${esc(t.emojiOut2)}</p></div>`;
  return { html, duration: o + 3.4 };
}

function top10Scene(t, cat) {
  const answers = cat.items.map((x) => x.split("|")[0]);
  const reveal0 = 13.0, step = 0.75;
  let rows = "";
  answers.forEach((a, i) => {
    rows += `<div class="row" ${anim(2.6 + i * 0.05, null, "up")}><span class="row__n">${i + 1}</span>
      <span class="row__a" ${anim(reveal0 + i * step, null, "pop")}>${esc(a)}</span></div>`;
  });
  const o = reveal0 + 10 * step + 0.4;
  const html = `<div class="center" style="top:230px"><div class="cat" ${anim(0, null, "pop")}>🏆 ${esc(cat.title)}</div></div>
    <div class="center" style="top:640px"><h1 class="hook hook--sm" ${anim(0.4, 2.5, "pop")}>${esc(t.topHook)}</h1></div>
    <div class="timer" ${anim(2.7, 12.9, "fade")}><span>${esc(t.topTimer)}</span><b data-cd="2.9" data-dur="10">10</b>
      <div class="bar"><i data-bar="2.9" data-dur="10"></i></div></div>
    <div class="board">${rows}</div>
    <div class="center" style="top:1372px"><p class="out2 out2--sm" ${anim(o)}>${esc(t.topOut1)} ${esc(t.topOut2)}</p></div>`;
  return { html, duration: o + 3.2 };
}

function dilemmaScene(t, items) {
  let html = "";
  items.forEach((d, k) => {
    const st = k * 7.6, end = st + 7.6;
    html += `<div class="center" style="top:300px"><p class="label" ${anim(st, end)}>${esc(fmt(t.dilEyebrow, { n: k + 1 }))}</p></div>
      <div class="center" style="top:420px"><h1 class="q" ${anim(st + 0.05, end, "pop")}>${esc(d.q)}</h1></div>
      <div class="center" style="top:860px"><div class="opt opt--a" ${anim(st + 0.6, end, "up")}><b>A</b>${esc(d.a)}</div>
        <div class="vs" ${anim(st + 0.8, end, "pop")}>VS</div>
        <div class="opt opt--b" ${anim(st + 0.9, end, "up")}><b>B</b>${esc(d.b)}</div></div>
      <div class="center" style="top:1330px"><p class="out2 out2--sm" ${anim(st + 1.2, end)}>${esc(t.dilComment)}</p>
        <div class="bar bar--wide" ${anim(st + 1.2, end, "fade")}><i data-bar="${st + 1.4}" data-dur="6"></i></div></div>`;
  });
  const o = items.length * 7.6;
  html += `<div class="center" style="top:640px"><h2 class="out" ${anim(o, null, "pop")}>${esc(t.dilOut1)}</h2>
    <p class="out2" ${anim(o + 0.3)}>${esc(t.dilOut2)}</p></div>`;
  return { html, duration: o + 3.2 };
}

/* ---------------- Pagina HTML del video ---------------- */
function pageHtml({ html, duration }, accent, t) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONT_CSS}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
body{background:#0a0e1a;color:#f2f4ff;font-family:Inter,sans-serif;position:relative}
.blob{position:absolute;border-radius:50%;filter:blur(130px)}
.b1{width:900px;height:900px;background:#ff2d55;top:-380px;left:-380px;opacity:.32}
.b2{width:1000px;height:1000px;background:${accent};bottom:-360px;right:-420px;opacity:.5}
.b3{width:600px;height:600px;background:#4dd9ff;top:760px;left:-260px;opacity:.16}
.brand{position:absolute;top:120px;left:0;right:0;display:flex;justify-content:center;align-items:center;gap:16px;font-family:Poppins;font-weight:900;font-size:46px}
.brand b{background:linear-gradient(90deg,#4dd9ff,#b06aff 55%,#ff2d55);-webkit-background-clip:text;color:transparent}
.brand i{font-style:normal;font-weight:700;color:#aab3d6}
.center{position:absolute;left:90px;right:90px;display:flex;flex-direction:column;align-items:center;text-align:center}
[data-anim]{opacity:0;will-change:transform,opacity}
.hook{font-family:Poppins;font-weight:900;font-size:104px;line-height:1.05;margin:0;letter-spacing:-1px;word-spacing:6px}
.hook--sm{font-size:84px}
.accent{color:${accent}}
.sub{font-size:44px;font-weight:700;color:#c3cae3;margin:34px 0 0}
.label{display:inline-block;font-family:Poppins;font-weight:800;font-size:44px;letter-spacing:2px;text-transform:uppercase;color:${accent};margin:0;
  padding:10px 30px;border:3px solid ${accent};border-radius:999px;background:rgba(0,0,0,.25)}
.emoji{font-size:190px;line-height:1.15;letter-spacing:10px}
.ring{position:relative;display:grid;place-items:center}
.ring svg{position:absolute;inset:0;transform:rotate(-90deg)}
.ring__bg{fill:rgba(255,255,255,.06);stroke:rgba(255,255,255,.14);stroke-width:14}
.ring__fg{fill:none;stroke:${accent};stroke-width:14;stroke-linecap:round}
.ring__num{font-family:Poppins;font-weight:900;font-size:110px}
.reveal{padding:40px 50px;border-radius:44px;background:color-mix(in srgb, ${accent} 22%, #12172a);border:4px solid ${accent}}
.reveal__title{font-family:Poppins;font-weight:900;font-size:76px;line-height:1.1;margin:0}
.reveal__by{font-size:44px;font-weight:700;color:#d5dbf0;margin:18px 0 0}
.out{font-family:Poppins;font-weight:900;font-size:96px;line-height:1.05;margin:0}
.out2{font-size:52px;font-weight:700;color:#ffd600;margin:30px 0 0}
.out2--sm{font-size:42px;margin:0}
.cat{font-family:Poppins;font-weight:900;font-size:58px;line-height:1.12;padding:30px 40px;border-radius:40px;
  background:color-mix(in srgb, ${accent} 20%, #12172a);border:4px solid ${accent}}
.timer{position:absolute;left:90px;right:90px;top:470px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px 20px;font-size:38px;font-weight:700;color:#c3cae3}
.timer b{font-family:Poppins;font-weight:900;font-size:56px;color:${accent}}
.timer .bar{grid-column:1/-1}
.bar{height:18px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;width:100%}
.bar--wide{width:900px;margin-top:22px}
.bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ffd600,${accent})}
.board{position:absolute;left:90px;right:90px;top:600px;display:grid;gap:10px}
.row{display:flex;align-items:center;gap:22px;height:62px;padding:0 26px;border-radius:20px;background:rgba(255,255,255,.07);border:2px solid rgba(255,255,255,.12)}
.row__n{font-family:Poppins;font-weight:900;font-size:36px;color:${accent};width:52px}
.row__a{font-family:Poppins;font-weight:800;font-size:38px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.q{font-family:Poppins;font-weight:900;font-size:68px;line-height:1.12;margin:0}
.opt{width:100%;box-sizing:border-box;display:flex;align-items:center;gap:26px;padding:30px 34px;border-radius:34px;font-family:Poppins;font-weight:800;font-size:46px;line-height:1.15;text-align:left;
  background:rgba(255,255,255,.07);border:3px solid}
.opt b{flex:none;display:grid;place-items:center;width:84px;height:84px;border-radius:50%;font-size:46px;color:#0a0e1a}
.opt--a{border-color:#ff2d55}.opt--a b{background:#ff2d55}
.opt--b{border-color:#4dd9ff}.opt--b b{background:#4dd9ff}
.vs{font-family:Poppins;font-weight:900;font-size:52px;color:#aab3d6;margin:18px 0}
.cta{position:absolute;left:0;right:0;top:1450px;display:flex;justify-content:center}
.cta span{font-family:Poppins;font-weight:800;font-size:40px;color:#0a0e1a;background:#ffd600;border-radius:999px;padding:18px 40px}
</style></head><body>
<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>
<div class="brand">${LOGO(70)}<span>Party<b>Games</b> <i>Club</i></span></div>
${html}
<div class="cta"><span>▶ ${esc(t.cta)}</span></div>
<script>
window.DURATION = ${duration};
var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
var easeOut = function (x) { return 1 - Math.pow(1 - x, 3); };
var easeBack = function (x) { var c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
var anims = Array.prototype.slice.call(document.querySelectorAll("[data-anim]"));
var cds = Array.prototype.slice.call(document.querySelectorAll("[data-cd]"));
var rings = Array.prototype.slice.call(document.querySelectorAll("[data-ring]"));
var bars = Array.prototype.slice.call(document.querySelectorAll("[data-bar]"));
window.renderAt = function (t) {
  var key = "";
  anims.forEach(function (el) {
    var a = +el.dataset.in, o = el.dataset.out ? +el.dataset.out : 1e9;
    var pin = clamp((t - a) / 0.4), pout = clamp((t - o) / 0.25);
    var op = pin * (1 - pout), tr = "none";
    if (el.dataset.anim === "up") tr = "translateY(" + ((1 - easeOut(pin)) * 50).toFixed(1) + "px)";
    else if (el.dataset.anim === "pop") tr = "scale(" + (0.6 + 0.4 * easeBack(pin)).toFixed(3) + ")";
    el.style.opacity = op.toFixed(3);
    el.style.transform = tr;
    el.style.visibility = op <= 0 ? "hidden" : "visible";
    key += op.toFixed(3) + tr;
  });
  cds.forEach(function (el) {
    var n = Math.max(0, Math.ceil(+el.dataset.dur - Math.max(0, t - +el.dataset.cd)));
    el.textContent = n; key += n;
  });
  rings.forEach(function (el) {
    var p = clamp((t - +el.dataset.ring) / +el.dataset.dur), v = (+el.dataset.c * p).toFixed(1);
    el.style.strokeDashoffset = v; key += v;
  });
  bars.forEach(function (el) {
    var p = (clamp((t - +el.dataset.bar) / +el.dataset.dur) * 100).toFixed(2);
    el.style.width = p + "%"; key += p;
  });
  return key;
};
</script></body></html>`;
}

/* ---------------- Rendering ---------------- */
async function renderVideo(browser, scene, accent, t, out, tmpDir) {
  const file = path.join(tmpDir, path.basename(out, ".mp4") + ".html");
  await fs.writeFile(file, pageHtml(scene, accent, t));
  await browser.goto(pathToFileURL(file).href);
  const duration = await browser.evaluate("window.DURATION");
  const frames = Math.ceil(duration * FPS);

  const ff = spawn(FFMPEG, [
    "-y", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
    "-map", "0:v", "-map", "1:a", "-shortest",
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", String(FPS),
    "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", out
  ], { stdio: ["pipe", "ignore", "inherit"] });
  const done = once(ff, "close");

  let lastKey = null, lastBuf = null;
  for (let i = 0; i < frames; i++) {
    const key = await browser.evaluate(`renderAt(${(i / FPS).toFixed(4)})`);
    if (key !== lastKey || !lastBuf) {
      lastBuf = await browser.screenshot({ format: "jpeg", quality: 92 });
      lastKey = key;
    }
    if (!ff.stdin.write(lastBuf)) await once(ff.stdin, "drain");
  }
  ff.stdin.end();
  const [code] = await done;
  if (code !== 0) throw new Error(`ffmpeg è terminato con codice ${code} per ${out}`);
  return duration;
}

async function main() {
  const filter = process.argv[2] || "";
  await fs.mkdir(OUT, { recursive: true });
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "pg-video-"));
  const jobs = [];

  for (const lang of ["it", "en"]) {
    const t = TXT[lang], plan = PLAN[lang];
    const songs = (await data(`canzoni-emoji.${lang}.mjs`)).songs;
    const cats = (await data(`top10.${lang}.mjs`)).categories;
    const packs = (await data(`dilemmi.${lang}.mjs`)).packs;
    const find = (list, key, val) => {
      const x = list.find((i) => i[key] === val);
      if (!x) throw new Error(`Contenuto non trovato (${lang}): ${val}`);
      return x;
    };
    // Ordine di pubblicazione: alterna i tre formati
    for (let k = 0; k < 6; k++) {
      const n = (i) => String(k * 3 + i).padStart(2, "0");
      jobs.push({ name: `${lang}-${n(1)}-emoji`, accent: color("canzoni-emoji"), t,
        scene: emojiScene(t, plan.emoji[k].map((title) => find(songs, "title", title))) });
      jobs.push({ name: `${lang}-${n(2)}-top10`, accent: color("top10"), t,
        scene: top10Scene(t, find(cats, "title", plan.top10[k])) });
      jobs.push({ name: `${lang}-${n(3)}-dilemmi`, accent: color("dilemmi"), t,
        scene: dilemmaScene(t, plan.dilemmi[k].map(([p, i]) => find(packs, "id", p).items[i])) });
    }
  }

  const todo = jobs.filter((j) => j.name.includes(filter));
  const browser = await launch({ width: W, height: H });
  try {
    for (const j of todo) {
      const started = Date.now();
      const out = path.join(OUT, `${j.name}.mp4`);
      const dur = await renderVideo(browser, j.scene, j.accent, j.t, out, tmpDir);
      console.log(`✔ ${j.name}.mp4  ${dur.toFixed(1)} s  (${((Date.now() - started) / 1000).toFixed(0)} s di rendering)`);
    }
  } finally {
    await browser.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
  console.log(`✔ ${todo.length} video in marketing/videos/`);
}

main().catch((err) => {
  console.error(`✖ ${err.message}`);
  process.exit(1);
});
