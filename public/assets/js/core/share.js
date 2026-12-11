/* =========================================================
   CONDIVISIONE E CONTEGGIO PARTITE (pagine di gioco)
   - Il riquadro [data-share] è già nell'HTML, sotto il gioco; a fine
     partita ne compare una copia nella schermata dei risultati.
   - Eventi statistici (solo con consenso, vedi PG.track):
       game_start  alla seconda azione nell'area di gioco
       game_end    quando compare la schermata finale
       share       con method: whatsapp | native | copy
   Vale per tutti i giochi: la schermata finale è la [data-view]
   chiamata result, win o final.
   ========================================================= */
(function () {
  "use strict";

  var PG = (window.PG = window.PG || {});
  var END_VIEWS = '[data-view="result"], [data-view="win"], [data-view="final"]';

  function track(name, params) { if (PG.track) PG.track(name, params); }

  function init() {
    var page = document.querySelector("[data-game]");
    var stage = document.getElementById("game-stage");
    var box = document.querySelector("[data-share]");
    if (!page || !stage) return;
    var gameId = page.getAttribute("data-game");

    /* ----- Condivisione ----- */
    function copy(text, btn) {
      var old = btn.textContent;
      function done() {
        btn.textContent = btn.getAttribute("data-copied");
        setTimeout(function () { btn.textContent = old; }, 2500);
        track("share", { method: "copy", game_id: gameId });
      }
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () { window.prompt("", text); });
      else window.prompt("", text);
    }

    function wire(el) {
      var wa = el.querySelector("[data-share-wa]");
      var btn = el.querySelector("[data-share-native]");
      var data = { title: document.title, text: el.getAttribute("data-text"), url: el.getAttribute("data-url") };
      // Il menu di condivisione solo sui dispositivi touch: sul PC è più comodo copiare il link
      var native = !!navigator.share && window.matchMedia("(pointer: coarse)").matches;
      wa.addEventListener("click", function () { track("share", { method: "whatsapp", game_id: gameId }); });
      if (!native) btn.textContent = btn.getAttribute("data-copy");
      btn.hidden = false;
      btn.addEventListener("click", function () {
        if (!native) return copy(data.url, btn);
        navigator.share(data).then(function () {
          track("share", { method: "native", game_id: gameId });
        }, function () { /* annullata */ });
      });
    }

    if (box) {
      var endView = stage.querySelector(END_VIEWS);
      var clone = box.cloneNode(true);
      wire(box);
      if (endView) { endView.appendChild(clone); wire(clone); }
    }

    /* ----- Partite ----- */
    var actions = 0, started = false;
    function onAction(e) {
      if (e.target.closest(END_VIEWS) || (e.type === "click" && !e.target.closest("button, [role=button]"))) return;
      actions++;
      if (actions === 2 && !started) { started = true; track("game_start", { game_id: gameId }); }
    }
    stage.addEventListener("click", onAction, true);
    stage.addEventListener("submit", onAction, true);

    stage.querySelectorAll(END_VIEWS).forEach(function (view) {
      var visible = !view.hidden;
      new MutationObserver(function () {
        if (visible === !view.hidden) return;
        visible = !view.hidden;
        if (!visible) return;
        if (started) track("game_end", { game_id: gameId });
        started = false;
        actions = 0;
      }).observe(view, { attributes: true, attributeFilter: ["hidden"] });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
