/* =========================================================
   TROVA SULLA MAPPA / FIND IT ON THE MAP
   Compare un luogo (regione, Stato, città, monumento): ogni
   squadra a turno mette la sua puntina sulla mappa muta e
   conferma; le puntine restano nascoste fino alla risposta.
   La squadra più vicina prende +1 (0 km se tocca dentro l'area).
   Contenuti: assets/data/mappa.<lingua>.mjs + mappa-forme.mjs
   ========================================================= */
import { loadGameData, createI18n, createDeck, createViews, mountScoreboard, beep } from "../core/game-kit.mjs";

const PG = window.PG;
const [data, shapes] = await Promise.all([
  loadGameData(),
  import("/assets/data/mappa-forme.mjs").then((m) => m.default)
]);
const t = createI18n(data.ui);
const root = document.getElementById("game-stage");
const views = createViews(root);
const $ = (sel) => root.querySelector(sel);
const NS = "http://www.w3.org/2000/svg";

/* ---------- Proiezione (Miller, come in mappa-forme.mjs) ---------- */
const RAD = Math.PI / 180;
const px = (lon) => lon * 100;
const py = (lat) => (-125 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * RAD))) / RAD;
const toLat = (v) => (Math.atan(Math.exp((-v * RAD) / 125)) - Math.PI / 4) / 0.4 / RAD;
function km(a, b) {
  const p = toLat(a[1]) * RAD, q = toLat(b[1]) * RAD;
  const h = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin((((a[0] - b[0]) / 100) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
// Punti lungo il confine di una forma (con punti intermedi sui lati lunghi)
function border(d) {
  const out = [];
  let x = 0, y = 0;
  for (const m of d.matchAll(/([Ml])(-?\d+)[ ]?(-?\d+)/g)) {
    const rel = m[1] === "l";
    const nx = rel ? x + +m[2] : +m[2], ny = rel ? y + +m[3] : +m[3];
    if (rel) {
      const n = Math.min(12, Math.ceil(Math.hypot(nx - x, ny - y) / 25));
      for (let i = 1; i < n; i++) out.push([x + ((nx - x) * i) / n, y + ((ny - y) * i) / n]);
    }
    out.push([nx, ny]);
    x = nx; y = ny;
  }
  return out;
}

const els = {
  series: $("[data-series]"),
  counter: $("[data-counter]"),
  target: $("[data-target]"),
  turn: $("[data-turn]"),
  map: $("[data-map]"),
  svg: $("[data-map] svg"),
  land: $(".mp-land"),
  marks: $(".mp-marks"),
  results: $("[data-results]"),
  confirm: $("[data-confirm]"),
  reveal: $("[data-reveal]"),
  next: $("[data-next]"),
  ranking: $("[data-ranking]"),
  resultLine: $("[data-result-line]")
};

let series = data.series[0];
const items = () => series.areas || series.points;
const deck = createDeck(items());
const state = { round: 0, item: null, turn: 0, pins: [], current: null, revealed: false, view: null, home: null, max: 0, forms: {} };

/* ---------- Mappa ---------- */
function drawLand() {
  els.land.innerHTML = "";
  state.forms = {};
  for (const [name, d] of shapes[series.map]) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    els.land.appendChild(p);
    if (!state.forms[name]) state.forms[name] = { p, d };
  }
  const [w, s, e, n] = series.box;
  state.home = { x: px(w), y: py(n), w: px(e) - px(w), h: py(s) - py(n) };
  fitView();
}

function fitView() {
  const r = (els.svg.clientWidth || 4) / (els.svg.clientHeight || 3);
  const c = state.home;
  let w = c.w, h = c.h;
  if (w / h < r) w = h * r; else h = w / r;
  state.max = w;
  setView({ x: c.x + (c.w - w) / 2, y: c.y + (c.h - h) / 2, w, h });
}

function setView(v) {
  state.view = v;
  els.svg.setAttribute("viewBox", [v.x, v.y, v.w, v.h].join(" "));
  drawMarks();
}

function clampView(v) {
  const c = state.home, mx = c.x + c.w / 2, my = c.y + c.h / 2, H = (state.max * v.h) / v.w;
  const lim = (p, l, m, T) => (l >= T ? m - l / 2 : Math.min(m + T / 2 - l, Math.max(m - T / 2, p)));
  return { ...v, x: lim(v.x, v.w, mx, state.max), y: lim(v.y, v.h, my, H) };
}

function zoom(k, cx, cy) {
  const v = state.view;
  const w = Math.min(state.max, Math.max(state.max / 14, v.w * k));
  k = w / v.w;
  setView(clampView({ x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, w, h: v.h * k }));
}

function toMap(ev) {
  const r = els.svg.getBoundingClientRect(), v = state.view;
  return [v.x + ((ev.clientX - r.left) / r.width) * v.w, v.y + ((ev.clientY - r.top) / r.height) * v.h];
}

// Trascina per spostare, due dita o rotella per lo zoom, un tocco per la puntina
(function gestures() {
  const s = els.svg, fingers = new Map();
  let moved = false, dist = 0;
  s.addEventListener("pointerdown", (e) => {
    fingers.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY]);
    try { s.setPointerCapture(e.pointerId); } catch { /* ignora */ }
    if (fingers.size === 1) moved = false; else { moved = true; dist = 0; }
  });
  s.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f[0], dy = e.clientY - f[1];
    if (fingers.size === 1) {
      if (!moved && Math.hypot(e.clientX - f[2], e.clientY - f[3]) < 9) return;
      moved = true;
      const k = state.view.w / s.clientWidth;
      setView(clampView({ ...state.view, x: state.view.x - dx * k, y: state.view.y - dy * k }));
    }
    f[0] = e.clientX; f[1] = e.clientY;
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      const n = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (dist && n) { const c = toMap({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 }); zoom(dist / n, c[0], c[1]); }
      dist = n;
    }
  });
  const up = (e) => {
    const had = fingers.has(e.pointerId);
    fingers.delete(e.pointerId);
    dist = 0;
    if (had && !moved && !fingers.size && e.type === "pointerup") place(...toMap(e));
  };
  s.addEventListener("pointerup", up);
  s.addEventListener("pointercancel", up);
  s.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.25 : 0.8, ...toMap(e)); }, { passive: false });
  els.map.querySelector(".mp-zoom").addEventListener("click", (e) => {
    const k = +e.target.dataset.zoom;
    if (k) zoom(k, state.view.x + state.view.w / 2, state.view.y + state.view.h / 2);
  });
  if (window.ResizeObserver) new ResizeObserver(() => fitView()).observe(els.map);
})();

/* Segni sulla mappa: puntine delle squadre e stella del luogo giusto */
function drawMarks() {
  const k = state.view.w / (els.svg.clientWidth || 800);
  const marks = [];
  const teams = PG.teams.list();
  if (state.revealed) {
    state.pins.forEach((p) => p && marks.push({ x: p.x, y: p.y, color: teams[p.team]?.color || "#fff", label: teams[p.team]?.name }));
    if (state.item && series.points) marks.push({ x: px(state.item[2]), y: py(state.item[1]), color: "#2fe08a", star: true, label: state.item[0] });
  } else if (state.current) {
    marks.push({ x: state.current[0], y: state.current[1], color: teams[state.turn]?.color || "#ffc247" });
  }
  els.marks.replaceChildren(...marks.map((m) => {
    const g = document.createElementNS(NS, "g");
    g.setAttribute("transform", `translate(${m.x} ${m.y}) scale(${k})`);
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", m.star ? "M0-13l3.8 8.3l9 1l-6.7 6.1l1.8 8.9l-7.9-4.5l-7.9 4.5l1.8-8.9l-6.7-6.1l9-1z" : "M0 0c-3-8-10-11-10-19a10 10 0 0 1 20 0c0 8-7 11-10 19z");
    p.setAttribute("fill", m.color);
    p.setAttribute("stroke", "#fff");
    p.setAttribute("stroke-width", "2");
    g.appendChild(p);
    if (m.label) {
      const tx = document.createElementNS(NS, "text");
      tx.setAttribute("y", m.star ? 28 : -32);
      tx.setAttribute("text-anchor", "middle");
      tx.textContent = m.label;
      g.appendChild(tx);
    }
    return g;
  }));
}

/* ---------- Serie ---------- */
function renderSeries() {
  els.series.innerHTML = "";
  data.series.forEach((s) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (s === series ? " is-active" : "");
    btn.setAttribute("aria-pressed", String(s === series));
    btn.textContent = `${s.icon} ${s.label}`;
    btn.addEventListener("click", () => {
      if (s === series) return;
      series = s;
      deck.reset(items());
      renderSeries();
      drawLand();
      loadRound(deck.current);
    });
    els.series.appendChild(btn);
  });
}

/* ---------- Round ---------- */
const label = (item) => (series.areas ? item[1] || item[0] : item[0]);

function loadRound(item) {
  state.item = item;
  state.round++;
  state.turn = 0;
  state.pins = [];
  state.current = null;
  state.revealed = false;
  Object.values(state.forms).forEach((f) => f.p.classList.remove("is-target"));
  els.counter.textContent = t("counter", { n: state.round });
  els.target.textContent = label(item);
  els.results.hidden = true;
  els.results.innerHTML = "";
  els.reveal.hidden = false;
  els.next.hidden = true;
  els.confirm.hidden = false;
  fitView();
  updateTurn();
}

function updateTurn() {
  const teams = PG.teams.list();
  const solo = teams.length < 2;
  els.turn.textContent = solo ? t("turnSolo") : t("turn", { name: teams[state.turn]?.name || "" });
  els.confirm.disabled = !state.current;
  els.turn.style.color = teams[state.turn]?.color || "";
  mountScoreboardRefresh();
  drawMarks();
}

function place(x, y) {
  if (state.revealed) return;
  state.current = [x, y];
  beep(620, 0.06);
  updateTurn();
}

els.confirm.addEventListener("click", () => {
  if (!state.current || state.revealed) return;
  state.pins[state.turn] = { team: state.turn, x: state.current[0], y: state.current[1] };
  state.current = null;
  const n = PG.teams.count();
  if (state.turn + 1 >= n) return reveal();
  state.turn++;
  els.turn.textContent = t("placed");
  beep(880, 0.08);
  setTimeout(() => { if (!state.revealed) updateTurn(); }, 900);
  drawMarks();
});

function distance(item, x, y) {
  if (series.points) return km([x, y], [px(item[2]), py(item[1])]);
  const f = state.forms[item[0]];
  const q = els.svg.createSVGPoint();
  q.x = x; q.y = y;
  if (f.p.isPointInFill(q)) return 0;
  f.b = f.b || border(f.d);
  return Math.min(...f.b.map((b) => km([x, y], b)));
}

function reveal() {
  if (state.revealed) return;
  state.revealed = true;
  state.current = null;
  const teams = PG.teams.list();
  if (series.areas) state.forms[state.item[0]]?.p.classList.add("is-target");
  const res = state.pins.filter(Boolean).map((p) => ({ ...p, km: Math.round(distance(state.item, p.x, p.y)) })).sort((a, b) => a.km - b.km);
  els.results.innerHTML = "";
  if (res.length) {
    const best = res[0].km;
    const winners = res.filter((r) => r.km === best);
    if (teams.length > 1) winners.forEach((w) => PG.teams.addScore(w.team, 1));
    res.forEach((r) => {
      const li = document.createElement("li");
      li.style.setProperty("--team-color", teams[r.team]?.color || "#fff");
      li.classList.toggle("is-best", r.km === best);
      const name = document.createElement("span");
      name.textContent = `${r.km === best ? "🎯 " : ""}${teams[r.team]?.name || ""}`;
      const d = document.createElement("strong");
      d.textContent = r.km === 0 ? t("inside") : t("km", { km: r.km.toLocaleString(document.documentElement.lang) });
      li.append(name, d);
      els.results.appendChild(li);
    });
    els.results.hidden = false;
    els.turn.textContent = teams.length > 1 ? t("winner", { names: winners.map((w) => teams[w.team]?.name).join(t("joiner")) }) : "";
    els.turn.style.color = "";
    beep(best === 0 ? 1175 : 880, 0.25);
  } else {
    els.turn.textContent = "";
  }
  els.confirm.hidden = true;
  els.reveal.hidden = true;
  els.next.hidden = false;
  drawMarks();
  mountScoreboardRefresh();
}

els.reveal.addEventListener("click", reveal);
els.next.addEventListener("click", () => loadRound(deck.next()));

let board = null;
function mountScoreboardRefresh() { if (board) board.redraw(); }
board = mountScoreboard($("[data-scoreboard]"), { highlight: (i) => !state.revealed && PG.teams.count() > 1 && i === state.turn });

PG.teams.onChange(() => { if (!state.revealed && state.turn >= PG.teams.count()) state.turn = 0; if (!state.revealed) updateTurn(); });

/* ---------- Fine partita ---------- */
root.querySelector("[data-end]").addEventListener("click", () => {
  const teams = PG.teams.list().slice().sort((a, b) => b.score - a.score);
  els.ranking.innerHTML = "";
  teams.forEach((team) => {
    const li = document.createElement("li");
    li.style.setProperty("--team-color", team.color);
    const name = document.createElement("span");
    name.textContent = team.name;
    const pts = document.createElement("strong");
    pts.textContent = team.score;
    li.append(name, pts);
    els.ranking.appendChild(li);
  });
  els.resultLine.textContent = t("resultLine", { n: state.round });
  views.show("result");
  PG.ads.reveal("results");
});

root.querySelector("[data-restart]").addEventListener("click", () => {
  state.round = 0;
  deck.reset(items());
  views.show("play", { focus: false });
  loadRound(deck.current);
});

renderSeries();
drawLand();
loadRound(deck.current);
