/* =========================================================
   QUIZ DI CULTURA GENERALE / GENERAL KNOWLEDGE QUIZ
   Domanda a 4 opzioni con timer: le squadre rispondono a voce
   o su un foglio, il conduttore tocca la risposta (o "Rivela"),
   poi segna chi ha indovinato: +1 punto a ogni squadra.
   Contenuti: assets/data/quiz.<lingua>.mjs
   ========================================================= */
import { loadGameData, createI18n, shuffle, createDeck, createViews, mountScoreboard, beep } from "../core/game-kit.mjs";

const PG = window.PG;
const data = await loadGameData();
const t = createI18n(data.ui);
const root = document.getElementById("game-stage");
const views = createViews(root);
const $ = (sel) => root.querySelector(sel);

const SECONDS = data.seconds || 20;
const LETTERS = ["A", "B", "C", "D"];
const els = {
  cats: $("[data-cats]"),
  counter: $("[data-counter]"),
  eyebrow: $("[data-eyebrow]"),
  question: $("[data-question]"),
  options: $("[data-options]"),
  hint: $("[data-hint]"),
  fill: $("[data-timer-fill]"),
  timerText: $("[data-timer-text]"),
  timerBtn: $("[data-timer]"),
  solution: $("[data-solution]"),
  solutionWord: $("[data-solution-word]"),
  solutionFact: $("[data-solution-fact]"),
  who: $("[data-who]"),
  whoChips: $("[data-who-chips]"),
  reveal: $("[data-reveal]"),
  next: $("[data-next]"),
  ranking: $("[data-ranking]"),
  resultLine: $("[data-result-line]")
};

const catById = Object.fromEntries(data.categories.map((c) => [c.id, c]));
let cat = "all";
const pool = () => data.questions.filter((q) => cat === "all" || q.c === cat);
const deck = createDeck(pool());
const state = { round: 0, q: null, options: [], revealed: false, marks: new Set() };
let timer = null;
let left = SECONDS;

mountScoreboard($("[data-scoreboard]"));

/* ---------- Categorie ---------- */
function renderCats() {
  els.cats.innerHTML = "";
  [{ id: "all", icon: "🎲", label: t("all") }, ...data.categories].forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (c.id === cat ? " is-active" : "");
    btn.setAttribute("aria-pressed", String(c.id === cat));
    btn.textContent = `${c.icon} ${c.label}`;
    btn.addEventListener("click", () => {
      if (c.id === cat) return;
      cat = c.id;
      deck.reset(pool());
      renderCats();
      loadQuestion(deck.current);
    });
    els.cats.appendChild(btn);
  });
}

/* Risposte numeriche (anni, quantità) in ordine crescente, le altre mescolate */
function orderOptions(opts) {
  const numeric = opts.every((o) => /^-?\d/.test(o));
  if (!numeric) return shuffle(opts.slice());
  return opts.slice().sort((a, b) => parseFloat(a.replace(/[^\d.,-]/g, "").replace(",", ".")) - parseFloat(b.replace(/[^\d.,-]/g, "").replace(",", ".")));
}

/* ---------- Domanda ---------- */
function loadQuestion(q) {
  stopTimer();
  state.q = q;
  state.round++;
  state.revealed = false;
  state.marks = new Set();
  state.options = orderOptions(q.o);

  const c = catById[q.c];
  els.counter.textContent = t("counter", { n: state.round });
  els.eyebrow.textContent = c ? `${c.icon} ${c.label}` : "";
  els.question.textContent = q.q;
  els.question.classList.remove("is-enter");
  void els.question.offsetWidth;
  els.question.classList.add("is-enter");

  els.options.innerHTML = "";
  state.options.forEach((text, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "qz-option";
    const b = document.createElement("b");
    b.textContent = LETTERS[i];
    const span = document.createElement("span");
    span.textContent = text;
    btn.append(b, span);
    btn.addEventListener("click", () => reveal(btn, text));
    els.options.appendChild(btn);
  });

  els.hint.hidden = false;
  els.solution.hidden = true;
  els.who.hidden = true;
  els.reveal.hidden = false;
  els.next.hidden = true;
  resetTimer();
}

/* ---------- Timer ---------- */
function resetTimer() {
  left = SECONDS;
  els.fill.style.transition = "none";
  els.fill.style.width = "100%";
  els.fill.classList.remove("is-low");
  void els.fill.offsetWidth;
  els.fill.style.transition = "";
  els.timerText.textContent = t("timerReady", { s: SECONDS });
  els.timerBtn.hidden = false;
  els.timerBtn.textContent = `⏱ ${t("startTimer")}`;
}

function startTimer() {
  if (timer || state.revealed) return;
  els.timerBtn.hidden = true;
  els.timerText.textContent = t("timerRunning", { s: left });
  timer = setInterval(() => {
    left--;
    els.fill.style.width = `${(left / SECONDS) * 100}%`;
    els.fill.classList.toggle("is-low", left <= 5);
    if (left > 0) {
      els.timerText.textContent = t("timerRunning", { s: left });
      if (left <= 3) beep(660, 0.1);
    } else {
      stopTimer();
      beep(200, 0.5, "sawtooth");
      els.timerText.textContent = t("timerEnd");
    }
  }, 1000);
}

function stopTimer() {
  clearInterval(timer);
  timer = null;
}

els.timerBtn.addEventListener("click", startTimer);

/* ---------- Rivela ---------- */
function reveal(picked, pickedText) {
  if (state.revealed) return;
  state.revealed = true;
  stopTimer();
  const correct = state.q.o[0];
  [...els.options.children].forEach((btn, i) => {
    const isRight = state.options[i] === correct;
    btn.disabled = true;
    btn.classList.toggle("is-right", isRight);
    btn.classList.toggle("is-dim", !isRight && btn !== picked);
  });
  if (picked) {
    picked.classList.add("is-picked");
    if (pickedText === correct) { beep(880, 0.2); setTimeout(() => beep(1175, 0.3), 160); }
    else beep(170, 0.45, "sawtooth");
  }
  els.solutionWord.textContent = `${LETTERS[state.options.indexOf(correct)]} · ${correct}`;
  els.solutionFact.textContent = state.q.f ? `💡 ${state.q.f}` : "";
  els.solution.hidden = false;
  els.hint.hidden = true;
  els.timerBtn.hidden = true;
  if (left > 0) els.timerText.textContent = "";
  renderWho();
  els.reveal.hidden = true;
  els.next.hidden = false;
}

els.reveal.addEventListener("click", () => reveal(null, null));

/* ---------- Chi ha indovinato: +1 / annulla ---------- */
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

els.next.addEventListener("click", () => loadQuestion(deck.next()));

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
  loadQuestion(deck.current);
});

renderCats();
loadQuestion(deck.current);
