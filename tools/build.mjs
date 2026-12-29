#!/usr/bin/env node
/* =========================================================
   BUILD — genera il sito statico in dist/
   Uso:  node tools/build.mjs
   Nessuna dipendenza esterna (solo Node.js ≥ 18).
   ========================================================= */

import { promises as fs, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { SITE } from "../src/config.mjs";
import { GAMES, gamePath } from "../src/games/registry.mjs";
import { GUIDES, guidePath } from "../src/guides/registry.mjs";
import { homePage, contentPage, notFoundPage, gamePage, guidesIndexPage, guidePage } from "../src/templates/pages.mjs";
import { fill, href, absUrl, esc } from "../src/templates/util.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const PUBLIC = path.join(ROOT, "public");
const DIST = path.join(ROOT, "dist");

const CONTENT_PAGES = [
  // [chiave route, chiave testi in i18n.pages, file in src/content/<lingua>/]
  ["privacy", "privacy", "privacy.html"],
  ["cookies", "cookies", "cookies.html"],
  ["about", "about", "about.html"],
  ["contact", "contact", "contact.html"]
];

const written = [];

async function main() {
  const started = Date.now();
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.cp(PUBLIC, DIST, { recursive: true });

  const dicts = await loadDictionaries();
  validateRegistry(dicts);
  validateGuides();

  for (const code of SITE.languages) {
    const t = dicts[code];
    await writePage(t.routes.home, homePage(t, dicts));

    for (const [routeKey, pageKey, file] of CONTENT_PAGES) {
      const body = await readContent(code, file, t);
      await writePage(t.routes[routeKey], contentPage(t, dicts, routeKey, pageKey, body));
    }

    for (const game of GAMES.filter((g) => g.status === "live")) {
      await writePage(gamePath(game, t), gamePage(t, dicts, game, await loadGameFiles(game, code, t)));
    }

    if (GUIDES.length) await writePage(t.routes.guides, guidesIndexPage(t, dicts));
    const lists = await questionLists(code);
    for (const guide of GUIDES) {
      await writePage(guidePath(guide, t), guidePage(t, dicts, guide, await loadGuide(guide, code, t, lists)));
    }
  }

  await writeFile("404.html", notFoundPage(dicts));
  await writeFile("sitemap.xml", sitemap(dicts));
  await writeFile("robots.txt", robots());
  await writeFile("ads.txt", adsTxt());
  await writeFile("manifest.webmanifest", manifest(dicts));
  await writeFile(".nojekyll", "");

  console.log(`✔ Build completata in ${Date.now() - started} ms — ${written.length} file generati in dist/`);
}

async function loadDictionaries() {
  const dicts = {};
  for (const code of SITE.languages) {
    const file = path.join(SRC, "i18n", `${code}.mjs`);
    dicts[code] = (await import(pathToFileURL(file).href)).default;
  }
  return dicts;
}

/** Controlli di coerenza: slug unici, traduzioni presenti, categorie valide */
function validateRegistry(dicts) {
  const errors = [];
  const ids = new Set();
  for (const game of GAMES) {
    if (ids.has(game.id)) errors.push(`id duplicato: ${game.id}`);
    ids.add(game.id);
    for (const code of SITE.languages) {
      const m = game.i18n[code];
      if (!m) { errors.push(`${game.id}: manca la lingua "${code}"`); continue; }
      for (const field of ["slug", "title", "tagline", "desc", "keywords"]) {
        if (!m[field]) errors.push(`${game.id}.${code}: campo "${field}" mancante`);
      }
      for (const c of game.categories) {
        if (!dicts[code].categories[c]) errors.push(`${game.id}: categoria "${c}" non tradotta in ${code}`);
      }
    }
  }
  for (const code of SITE.languages) {
    const slugs = GAMES.map((g) => g.i18n[code]?.slug);
    const dup = slugs.filter((s, i) => slugs.indexOf(s) !== i);
    if (dup.length) errors.push(`slug duplicati in ${code}: ${dup.join(", ")}`);
  }
  if (errors.length) throw new Error(`Registro giochi non valido:\n  - ${errors.join("\n  - ")}`);
}

/** Legge un frammento HTML di contenuto, toglie i commenti interni e riempie i segnaposto */
async function readContent(code, file, t) {
  const raw = await fs.readFile(path.join(SRC, "content", code, file), "utf8");
  return fill(stripComments(raw), templateVars(t));
}

function templateVars(t) {
  return {
    site: { name: SITE.name, url: SITE.url },
    controller: SITE.controller,
    link: Object.fromEntries(Object.entries(t.routes).map(([k, v]) => [k, href(v)])),
    // {{game.fire_down}} → indirizzo del gioco nella lingua della pagina
    game: Object.fromEntries(GAMES.filter((g) => g.status === "live").map((g) => [g.id.replace(/-/g, "_"), href(gamePath(g, t))])),
    // {{guide.group_size}} → indirizzo della guida nella lingua della pagina
    guide: Object.fromEntries(GUIDES.map((g) => [g.id.replace(/-/g, "_"), href(guidePath(g, t))]))
  };
}

/** Controlli sulle guide: id e slug unici, traduzioni e giochi citati esistenti */
function validateGuides() {
  const errors = [];
  const ids = new Set();
  for (const guide of GUIDES) {
    if (ids.has(guide.id)) errors.push(`id duplicato: ${guide.id}`);
    ids.add(guide.id);
    for (const id of guide.games) if (!GAMES.some((g) => g.id === id)) errors.push(`${guide.id}: gioco sconosciuto "${id}"`);
    for (const code of SITE.languages) {
      const m = guide.i18n[code];
      if (!m) { errors.push(`${guide.id}: manca la lingua "${code}"`); continue; }
      for (const field of ["slug", "title", "desc", "keywords"]) if (!m[field]) errors.push(`${guide.id}.${code}: campo "${field}" mancante`);
    }
  }
  for (const code of SITE.languages) {
    const slugs = GUIDES.map((g) => g.i18n[code]?.slug);
    const dup = slugs.filter((s, i) => slugs.indexOf(s) !== i);
    if (dup.length) errors.push(`slug duplicati in ${code}: ${dup.join(", ")}`);
  }
  if (errors.length) throw new Error(`Registro guide non valido:\n  - ${errors.join("\n  - ")}`);
}

async function loadGuide(guide, code, t, lists) {
  const file = path.join(SRC, "guides", guide.id, `${code}.html`);
  if (!existsSync(file)) throw new Error(`Guida "${guide.id}": manca ${path.relative(ROOT, file)}`);
  const html = fill(stripComments(await fs.readFile(file, "utf8")), { ...templateVars(t), list: lists });
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
  return { html, faq: extractFaq(html), readMinutes: Math.max(1, Math.round(words / 220)) };
}

/* ELENCHI DI DOMANDE per le guide-elenco: generati dai dati dei giochi,
   così pagina e gioco restano sempre uguali. Nelle guide si scrivono
   {{list.dilemmi}}, {{list.most_likely}}, {{list.domande}} e, per il
   totale, {{list.count.dilemmi}} ecc. */
/* Elenchi generati dai dati dei giochi, per le guide (segnaposto {{list.<chiave>}}).
   packs(data, code) → [{ id, icon, label, items: [{ q, a?, w? }] }]: con "a" la risposta
   resta nascosta in un <details>, così chi legge può provare prima a rispondere. */
const simple = (get) => (d) => d.packs.map((p) => ({ ...p, items: get(p).map((q) => ({ q })) }));
const LISTS = {
  dilemmi: { packs: simple((p) => p.items.map((i) => i.q)), unit: { it: "dilemmi", en: "dilemmas" } },
  most_likely: { file: "most-likely", packs: simple((p) => p.questions), unit: { it: "domande", en: "questions" } },
  domande: { packs: simple((p) => p.items), unit: { it: "domande", en: "questions" } },
  indovinelli: {
    unit: { it: "indovinelli", en: "riddles" },
    packs: (d, code) => [
      { id: "facili", icon: "🟢", label: code === "it" ? "Indovinelli classici" : "Classic riddles", items: d.puzzles.filter((p) => p.lv === "easy").map((p) => ({ q: p.q, a: p.a, w: p.w })) },
      { id: "logica", icon: "🧠", label: code === "it" ? "Rompicapi di logica" : "Logic puzzles", items: d.puzzles.filter((p) => p.lv === "hard").map((p) => ({ t: `${p.t}`, q: p.q, a: p.a, w: p.w })) }
    ]
  },
  quiz: {
    unit: { it: "domande", en: "questions" },
    packs: (d) => d.categories.map((c) => ({ ...c, items: d.questions.filter((q) => q.c === c.id).slice(0, 40).map((q) => ({ q: q.q, a: q.o[0], w: q.f })) }))
  }
};
const ANSWER = { it: "Soluzione", en: "Answer" };
const br = (s) => esc(s).replace(/\n/g, "<br>");

async function questionLists(code) {
  const out = { count: {} };
  for (const [key, cfg] of Object.entries(LISTS)) {
    const dataPath = path.join(PUBLIC, "assets", "data", `${cfg.file || key}.${code}.mjs`);
    const packs = cfg.packs((await import(pathToFileURL(dataPath).href)).default, code);
    const anchor = (p) => `${key.replace(/_/g, "-")}-${p.id}`;
    const nav = `<nav class="qlist-nav" aria-label="${code === "it" ? "Categorie" : "Categories"}">${packs.map((p) =>
      `<a href="#${anchor(p)}"><span aria-hidden="true">${p.icon}</span> ${esc(p.label)}</a>`).join("")}</nav>`;
    const li = (i) => !i.a ? `  <li>${esc(i.q)}</li>` :
      `  <li>${i.t ? `<strong>${esc(i.t)}.</strong> ` : ""}${br(i.q)}<details class="qlist-ans"><summary>${ANSWER[code]}</summary><p><strong>${esc(i.a)}</strong></p>${i.w ? `<p>${br(i.w)}</p>` : ""}</details></li>`;
    const sections = packs.map((p) => `<h2 id="${anchor(p)}"><span aria-hidden="true">${p.icon}</span> ${esc(p.label)}: ${p.items.length} ${cfg.unit[code]}</h2>
<ol class="qlist">
${p.items.map(li).join("\n")}
</ol>`);
    out[key] = `${nav}\n${sections.join("\n")}`;
    out.count[key] = String(packs.reduce((n, p) => n + p.items.length, 0));
  }
  return out;
}

function stripComments(html) {
  return html.replace(/<!--(?![\s\S]*?GOOGLE ADSENSE)[\s\S]*?-->\s*/g, "");
}

/** File di un gioco "live" (contratto descritto in src/templates/pages.mjs → gamePage) */
async function loadGameFiles(game, code, t) {
  const stagePath = path.join(SRC, "games", game.id, "stage.html");
  const articlePath = path.join(SRC, "games", game.id, `${code}.content.html`);
  const dataRel = `/assets/data/${game.id}.${code}.mjs`;
  const dataPath = path.join(PUBLIC, dataRel);
  const logicPath = path.join(PUBLIC, `/assets/js/games/${game.id}.js`);
  for (const p of [stagePath, articlePath, dataPath, logicPath]) {
    if (!existsSync(p)) throw new Error(`Gioco "${game.id}" è live ma manca ${path.relative(ROOT, p)}`);
  }
  const data = (await import(pathToFileURL(dataPath).href)).default;
  if (!data.ui) throw new Error(`${path.relative(ROOT, dataPath)}: manca l'oggetto "ui"`);

  const vars = { ...templateVars(t), ui: data.ui };
  const articleHtml = fill(stripComments(await fs.readFile(articlePath, "utf8")), vars);
  return {
    stageHtml: fill(stripComments(await fs.readFile(stagePath, "utf8")), vars),
    articleHtml,
    dataSrc: href(dataRel),
    faq: extractFaq(articleHtml),
    usesTeams: !!game.teams
  };
}

/** FAQ dell'articolo → dati strutturati FAQPage.
    Formato: <details class="faq__item"><summary><h3>Domanda</h3></summary><p>Risposta</p></details> */
function extractFaq(html) {
  const text = (s) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  return [...html.matchAll(/<details class="faq__item">\s*<summary>\s*<h3>([\s\S]*?)<\/h3>\s*<\/summary>([\s\S]*?)<\/details>/g)]
    .map((m) => ({ q: text(m[1]), a: text(m[2]) }));
}

/* ---------------- file generati ---------------- */

async function writePage(route, html) {
  const rel = route.replace(/^\//, "") + "index.html";
  await writeFile(rel, html);
}

async function writeFile(rel, content) {
  const out = path.join(DIST, rel);
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(out, content, "utf8");
  written.push(rel);
}

function sitemap(dicts) {
  const today = new Date().toISOString().slice(0, 10);
  // Ogni voce = una pagina nelle varie lingue → una <url> per lingua con gli alternates
  const groups = [
    { paths: routeGroup(dicts, "home"), priority: "1.0", changefreq: "weekly" },
    ...GAMES.filter((g) => g.status === "live").map((g) => ({
      paths: Object.fromEntries(SITE.languages.map((c) => [c, gamePath(g, dicts[c])])),
      priority: "0.9",
      changefreq: "monthly"
    })),
    ...(GUIDES.length ? [{ paths: routeGroup(dicts, "guides"), priority: "0.7", changefreq: "weekly" }] : []),
    ...GUIDES.map((g) => ({
      paths: Object.fromEntries(SITE.languages.map((c) => [c, guidePath(g, dicts[c])])),
      priority: "0.8",
      changefreq: "monthly"
    })),
    { paths: routeGroup(dicts, "about"), priority: "0.4", changefreq: "yearly" },
    { paths: routeGroup(dicts, "contact"), priority: "0.3", changefreq: "yearly" },
    { paths: routeGroup(dicts, "privacy"), priority: "0.2", changefreq: "yearly" },
    { paths: routeGroup(dicts, "cookies"), priority: "0.2", changefreq: "yearly" }
  ];

  const urls = groups.flatMap((group) =>
    Object.entries(group.paths).map(([, p]) => {
      const alternates = Object.entries(group.paths)
        .map(([code, alt]) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${absUrl(alt)}"/>`)
        .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${absUrl(group.paths[SITE.defaultLanguage])}"/>`)
        .join("\n");
      return `  <url>
    <loc>${absUrl(p)}</loc>
${alternates}
    <lastmod>${today}</lastmod>
    <changefreq>${group.changefreq}</changefreq>
    <priority>${group.priority}</priority>
  </url>`;
    })
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
}

function routeGroup(dicts, key) {
  return Object.fromEntries(SITE.languages.map((c) => [c, dicts[c].routes[key]]));
}

function robots() {
  return `# robots.txt — ${SITE.name}
User-agent: *
Allow: /

# Il crawler di AdSense deve poter leggere tutte le pagine
User-agent: Mediapartners-Google
Allow: /

Sitemap: ${absUrl("/sitemap.xml")}
`;
}

function adsTxt() {
  const client = SITE.adsense.client;
  const configured = /^ca-pub-\d{16}$/.test(client);
  const line = `google.com, ${client.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0`;
  return configured
    ? `${line}\n`
    : `# ads.txt — impostare adsense.client in src/config.mjs e rilanciare la build.\n# ${line}\n`;
}

function manifest(dicts) {
  const t = dicts[SITE.defaultLanguage];
  return JSON.stringify({
    name: `${SITE.name} — ${t.home.ogTitle.split("—").pop().trim()}`,
    short_name: SITE.name,
    description: t.seo.siteDescription,
    lang: t.code,
    start_url: href("/"),
    scope: href("/"),
    display: "standalone",
    background_color: SITE.themeColor,
    theme_color: SITE.themeColor,
    icons: [
      { src: href("/assets/img/icons/icon-192.png"), sizes: "192x192", type: "image/png" },
      { src: href("/assets/img/icons/icon-512.png"), sizes: "512x512", type: "image/png" },
      { src: href("/assets/img/icons/icon-maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  }, null, 2);
}

main().catch((err) => {
  console.error(`✖ ${err.message}`);
  process.exit(1);
});
