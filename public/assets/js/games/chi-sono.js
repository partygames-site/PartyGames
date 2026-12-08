/* =========================================================
   CHI SONO? / WHO AM I?
   Un giocatore non vede la parola (si gira di spalle alla TV o
   tiene il telefono in fronte), la sua squadra gliela fa
   indovinare con gli indizi. Ogni parola indovinata entro il
   tempo vale +1 per la squadra di turno (PG.teams).
   Contenuti: assets/data/chi-sono.<lingua>.mjs
   ========================================================= */
import { loadGameData, createI18n, createDeck, createViews, mountScoreboard, countdown, celebrate, beep } from "../core/game-kit.mjs";

const PG = window.PG;
const data = await loadGameData();
const t = createI18n(data.ui);
const root = document.getElementById("game-stage");
const views = createViews(root);
const $ = (sel) => root.querySelector(sel);

const els = {
  packs: $("[data-packs]"),
  durations: $("[data-durations]"),
  turnCard: $("[data-turn-card]"),
  turnName: $("[data-turn-name]"),
  teamPill: $("[data-team-pill]"),
  scorePill: $("[data-score-pill]"),
  ring: $("[data-ring]"),
  ringValue: $("[data-ring-value]"),
  wordCard: $("[data-word-card]"),
  word: $("[data-word]"),
  fullscreen: $("[data-fullscreen]"),
  summaryTitle: $("[data-summary-title]"),
  listOk: $("[data-list-ok]"),
  listPass: $("[data-list-pass]"),
  resultLine: $("[data-result-line]")
};

const ALL = { id: "all", label: t("all"), words: data.packs.flatMap((p) => p.words) };
let pack = ALL;
let duration = data.defaultDuration || 60;
const deck = createDeck(pack.words);

let turn = 0;
let turnsPlayed = 0;
let running = false;
let interval = null;
let endsAt = 0;
let lastSecond = null;
let word = "";
let guessed = [];
let passed = [];

const board = mountScoreboard($("[data-scoreboard]"), { highlight: (i) => i === turn });
mountScoreboard($("[data-scoreboard-final]"));

const teams = () => PG.teams.list().slice(0, PG.teams.count());
function currentTeam() {
  const list = teams();
  if (turn >= list.length) turn = 0;
  return list[turn];
}

function chip(label, active, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "chip" + (active ? " is-active" : "");
  btn.setAttribute("aria-pressed", String(active));
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

function renderPacks() {
  els.packs.innerHTML = "";
  [ALL, ...data.packs].forEach((p) => {
    const label = p === ALL ? p.label : `${p.icon} ${p.label}`;
    els.packs.appendChild(chip(label, p === pack, () => {
      if (p === pack) return;
      pack = p;
      deck.reset(p.words);
      renderPacks();
    }));
  });
}

function renderDurations() {
  els.durations.innerHTML = "";
  data.durations.forEach((s) => {
    els.durations.appendChild(chip(t("seconds", { s }), s === duration, () => {
      duration = s;
      renderDurations();
    }));
  });
}

function renderSetup() {
  const team = currentTeam();
  els.turnName.textContent = team.name;
  els.turnCard.style.setProperty("--team-color", team.color);
  board.redraw();
}

function setRing(left) {
  els.ringValue.textContent = left;
  els.ring.style.setProperty("--p", Math.max(0, (left / duration) * 100));
  els.ring.classList.toggle("is-warn", left <= 10 && left > 5);
  els.ring.classList.toggle("is-danger", left <= 5);
}

function showWord() {
  word = deck.next();
  els.word.textContent = word;
  els.wordCard.classList.remove("is-enter");
  void els.wordCard.offsetWidth;
  els.wordCard.classList.add("is-enter");
  els.scorePill.textContent = t("scorePill", { n: guessed.length });
}

function tick() {
  const left = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000));
  if (left !== lastSecond) {
    lastSecond = left;
    setRing(left);
    if (left > 0 && left <= 3) beep(520, 0.1);
  }
  if (left <= 0) endTurn();
}

async function startTurn() {
  const team = currentTeam();
  await countdown({ from: 3, label: t("get"), goText: t("go"), goLabel: team.name });
  guessed = [];
  passed = [];
  els.teamPill.textContent = team.name;
  els.teamPill.style.setProperty("--card", team.color);
  views.show("play", { focus: false });
  root.scrollIntoView({ behavior: "smooth", block: "start" });
  running = true;
  endsAt = performance.now() + duration * 1000;
  lastSecond = null;
  showWord();
  tick();
  interval = setInterval(tick, 200);
}

function answer(ok) {
  if (!running) return;
  (ok ? guessed : passed).push(word);
  beep(ok ? 880 : 300, 0.08);
  els.wordCard.classList.toggle("is-ok", ok);
  els.wordCard.classList.toggle("is-pass", !ok);
  setTimeout(() => els.wordCard.classList.remove("is-ok", "is-pass"), 250);
  showWord();
}

function fillList(ul, words) {
  ul.innerHTML = "";
  if (!words.length) {
    const li = document.createElement("li");
    li.className = "is-empty";
    li.textContent = t("none");
    ul.appendChild(li);
    return;
  }
  words.forEach((w) => {
    const li = document.createElement("li");
    li.textContent = w;
    ul.appendChild(li);
  });
}

function stopTimer() {
  running = false;
  clearInterval(interval);
  interval = null;
}

function endTurn() {
  stopTimer();
  beep(880, 0.4);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  const team = currentTeam();
  if (guessed.length) PG.teams.addScore(turn, guessed.length);
  turnsPlayed++;
  els.summaryTitle.textContent = `${t("timeUp")} ${t("turnScore", { name: team.name, n: guessed.length })}`;
  fillList(els.listOk, guessed);
  fillList(els.listPass, passed);
  views.show("summary");
}

$("[data-start]").addEventListener("click", startTurn);
$("[data-correct]").addEventListener("click", () => answer(true));
$("[data-pass]").addEventListener("click", () => answer(false));

document.addEventListener("keydown", (e) => {
  if (!running || e.target.closest("input, textarea, select")) return;
  if (e.key === "ArrowRight") { e.preventDefault(); answer(true); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); answer(false); }
});

$("[data-next-team]").addEventListener("click", () => {
  turn = (turn + 1) % teams().length;
  views.show("setup");
  renderSetup();
});

$("[data-end]").addEventListener("click", () => {
  stopTimer();
  els.resultLine.textContent = t("resultLine", { n: turnsPlayed });
  views.show("result");
  celebrate();
  window.PG.ads.reveal("results");
});

$("[data-restart]").addEventListener("click", () => {
  turn = 0;
  turnsPlayed = 0;
  deck.reset(pack.words);
  views.show("setup");
  renderSetup();
});

if (document.fullscreenEnabled && root.requestFullscreen) {
  els.fullscreen.hidden = false;
  els.fullscreen.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else root.requestFullscreen().catch(() => {});
  });
}

PG.teams.onChange(() => { if (!running) renderSetup(); });

renderPacks();
renderDurations();
renderSetup();
