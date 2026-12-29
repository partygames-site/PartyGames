/* =========================================================
   INDOVINELLI E ROMPICAPI / RIDDLES AND LOGIC PUZZLES
   Un indovinello (facile) o un rompicapo di logica (difficile)
   alla volta: timer facoltativo, indizi uno per volta, poi la
   soluzione spiegata e +1 a ogni squadra che ci è arrivata.
   Contenuti: assets/data/indovinelli.<lingua>.mjs
   ========================================================= */
import { loadGameData, createI18n, createDeck, createViews, mountScoreboard, beep } from "../core/game-kit.mjs";

const PG = window.PG;
const data = await loadGameData();
const t = createI18n(data.ui);
const root = document.getElementById("game-stage");
const views = createViews(root);
const $ = (sel) => root.querySelector(sel);

const SECONDS = data.seconds || { easy: 30, hard: 180 };
const els = {
  levels: $("[data-levels]"),
  counter: $("[data-counter]"),
  eyebrow: $("[data-eyebrow]"),
  question: $("[data-question]"),
  hints: $("[data-hints]"),
  fill: $("[data-timer-fill]"),
  timerText: $("[data-timer-text]"),
  timerBtn: $("[data-timer]"),
  hintBtn: $("[data-hint]"),
  solution: $("[data-solution]"),
  solutionWord: $("[data-solution-word]"),
  solutionWhy: $("[data-solution-why]"),
  who: $("[data-who]"),
  whoChips: $("[data-who-chips]"),
  reveal: $("[data-reveal]"),
  next: $("[data-next]"),
  ranking: $("[data-ranking]"),
  resultLine: $("[data-result-line]")
};

let level = "easy";
const pool = () => data.puzzles.filter((p) => level === "all" || p.lv === level);
const deck = createDeck(pool());
const state = { round: 0, p: null, hints: 0, revealed: false, marks: new Set(), total: 0, left: 0 };
let timer = null;

mountScoreboard($("[data-scoreboard]"));

/* ---------- Livello ---------- */
function renderLevels() {
  els.levels.innerHTML = "";
  ["easy", "hard", "all"].forEach((key) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (key === level ? " is-active" : "");
    btn.setAttribute("aria-pressed", String(key === level));
    btn.textContent = data.ui.levels[key];
    btn.addEventListener("click", () => {
      if (key === level) return;
      level = key;
      deck.reset(pool());
      renderLevels();
      loadPuzzle(deck.current);
    });
    els.levels.appendChild(btn);
  });
}

/* ---------- Indovinello ---------- */
function loadPuzzle(p) {
  stopTimer();
  state.p = p;
  state.round++;
  state.hints = 0;
  state.revealed = false;
  state.marks = new Set();

  els.counter.textContent = t("counter", { n: state.round });
  els.eyebrow.textContent = p.t ? `${p.k} · ${p.t}` : p.k;
  els.question.textContent = p.q;
  els.question.classList.toggle("is-long", p.q.length > 140);
  els.question.classList.remove("is-enter");
  void els.question.offsetWidth;
  els.question.classList.add("is-enter");

  els.hints.innerHTML = "";
  els.hints.hidden = true;
  els.solution.hidden = true;
  els.who.hidden = true;
  els.reveal.hidden = false;
  els.next.hidden = true;
  resetTimer();
  updateHintBtn();
}

function updateHintBtn() {
  const n = state.p.h ? state.p.h.length : 0;
  els.hintBtn.hidden = state.revealed || state.hints >= n;
  els.hintBtn.textContent = `💡 ${t("hint")} (${state.hints + 1}/${n})`;
}

els.hintBtn.addEventListener("click", () => {
  const h = state.p.h || [];
  if (state.revealed || state.hints >= h.length) return;
  const li = document.createElement("li");
  li.textContent = h[state.hints];
  els.hints.appendChild(li);
  els.hints.hidden = false;
  state.hints++;
  beep(740, 0.1);
  updateHintBtn();
});

/* ---------- Timer (orologio di sistema: preciso anche in background) ---------- */
const fmt = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s} s`);

function resetTimer() {
  state.total = SECONDS[state.p.lv] || 60;
  state.left = state.total;
  els.fill.style.transition = "none";
  els.fill.style.width = "100%";
  els.fill.classList.remove("is-low");
  void els.fill.offsetWidth;
  els.fill.style.transition = "";
  els.timerText.textContent = t("timerReady", { time: fmt(state.total) });
  els.timerBtn.hidden = false;
  els.timerBtn.textContent = `⏱ ${t("startTimer")}`;
}

function startTimer() {
  if (timer || state.revealed) return;
  els.timerBtn.hidden = true;
  const endAt = Date.now() + state.left * 1000;
  let last = state.left;
  els.timerText.textContent = `⏱ ${fmt(state.left)}`;
  timer = setInterval(() => {
    const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    if (left === last) return;
    last = left;
    state.left = left;
    els.fill.style.width = `${(left / state.total) * 100}%`;
    els.fill.classList.toggle("is-low", left <= 10);
    if (left > 0) {
      els.timerText.textContent = `⏱ ${fmt(left)}`;
      if (left <= 3) beep(660, 0.1);
    } else {
      stopTimer();
      beep(200, 0.5, "sawtooth");
      els.timerText.textContent = t("timerEnd");
    }
  }, 200);
}

function stopTimer() {
  clearInterval(timer);
  timer = null;
}

els.timerBtn.addEventListener("click", startTimer);

/* ---------- Soluzione ---------- */
els.reveal.addEventListener("click", () => {
  if (state.revealed) return;
  state.revealed = true;
  stopTimer();
  els.solutionWord.textContent = state.p.a;
  els.solutionWord.classList.toggle("lg-long", state.p.a.length > 28);
  els.solutionWhy.textContent = state.p.w || "";
  els.solution.hidden = false;
  els.timerBtn.hidden = true;
  if (state.left > 0) els.timerText.textContent = "";
  els.reveal.hidden = true;
  els.next.hidden = false;
  updateHintBtn();
  renderWho();
  beep(880, 0.2);
});

/* ---------- Chi l'ha risolto: +1 / annulla ---------- */
function renderWho() {
  els.whoChips.innerHTML = "";
  PG.teams.list().forEach((team, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gk-chip" + (state.marks.has(i) ? " is-on" : "");
    btn.style.setProperty("--team-color", team.color);
    btn.setAttribute("aria-pressed", String(state.marks.has(i)));
    btn.textContent = `${state.marks.has(i) ? "✅" : "➕"} ${team.name}`;
    btn.addEventListener("click", () => {
      if (state.marks.has(i)) { state.marks.delete(i); PG.teams.addScore(i, -1); }
      else { state.marks.add(i); PG.teams.addScore(i, 1); beep(990, 0.12); }
      renderWho();
    });
    els.whoChips.appendChild(btn);
  });
  els.who.hidden = false;
}

PG.teams.onChange(() => { if (state.revealed) renderWho(); });

els.next.addEventListener("click", () => loadPuzzle(deck.next()));

/* ---------- Fine partita ---------- */
$("[data-end]").addEventListener("click", () => {
  stopTimer();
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

$("[data-restart]").addEventListener("click", () => {
  state.round = 0;
  deck.reset(pool());
  views.show("play", { focus: false });
  loadPuzzle(deck.current);
});

renderLevels();
loadPuzzle(deck.current);
