/* =========================================================
   DOMANDE PER CONOSCERSI / GET TO KNOW YOU QUESTIONS
   Domande per occasione (rompighiaccio, amici, colleghi, coppia,
   profonde): si risponde a turno. "Tutte" mescola ogni pacchetto.
   Contenuti: assets/data/domande.<lingua>.mjs
   ========================================================= */
import { loadGameData, createI18n, createDeck, createViews } from "../core/game-kit.mjs";

const data = await loadGameData();
const t = createI18n(data.ui);
const root = document.getElementById("game-stage");
const views = createViews(root);
const $ = (sel) => root.querySelector(sel);

const els = {
  packs: $("[data-packs]"),
  counter: $("[data-counter]"),
  card: $("[data-card]"),
  eyebrow: $("[data-eyebrow]"),
  question: $("[data-question]"),
  resultLine: $("[data-result-line]")
};

// "Tutte": ogni domanda ricorda il pacchetto da cui arriva (per l'etichetta)
const tag = (p) => p.items.map((q) => ({ q, pack: p }));
const ALL = { id: "all", label: t("all"), items: data.packs.flatMap(tag) };
let pack = data.packs[0];
const deck = createDeck(tag(pack));
let answered = 0;
let shown = 1;

function renderPacks() {
  els.packs.innerHTML = "";
  [...data.packs, ALL].forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (p === pack ? " is-active" : "");
    btn.setAttribute("aria-pressed", String(p === pack));
    btn.textContent = p === ALL ? p.label : `${p.icon} ${p.label}`;
    btn.addEventListener("click", () => {
      if (p === pack) return;
      pack = p;
      deck.reset(p === ALL ? ALL.items : tag(p));
      renderPacks();
      show();
    });
    els.packs.appendChild(btn);
  });
}

function show() {
  const item = deck.current;
  els.question.textContent = item.q;
  els.eyebrow.textContent = `${item.pack.icon} ${item.pack.label}`;
  els.counter.textContent = t("counter", { n: shown });
  els.card.classList.remove("is-enter");
  void els.card.offsetWidth;
  els.card.classList.add("is-enter");
}

$("[data-next]").addEventListener("click", () => {
  answered++;
  shown++;
  deck.next();
  show();
});

$("[data-skip]").addEventListener("click", () => {
  shown++;
  deck.next();
  show();
});

$("[data-end]").addEventListener("click", () => {
  els.resultLine.textContent = t("resultLine", { n: answered });
  views.show("result");
  window.PG.ads.reveal("results");
});

$("[data-restart]").addEventListener("click", () => {
  answered = 0;
  shown = 1;
  deck.reset(pack === ALL ? ALL.items : tag(pack));
  views.show("play");
  show();
});

renderPacks();
show();
