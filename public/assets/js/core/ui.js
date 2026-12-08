/* =========================================================
   UTILITÀ DI INTERFACCIA CONDIVISE (window.PG.ui)
     t(key, vars)        testo tradotto con segnaposto {nome}
     toast(el, text)     messaggio temporaneo in un elemento
     storage             localStorage protetto da try/catch
   ========================================================= */
(function () {
  "use strict";

  var PG = (window.PG = window.PG || {});
  var strings = PG.strings || {};

  function t(key, vars) {
    var text = strings[key] != null ? String(strings[key]) : key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        text = text.split("{" + k + "}").join(vars[k]);
      });
    }
    return text;
  }

  var toastTimers = new WeakMap();
  function toast(el, text, ms) {
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimers.get(el));
    toastTimers.set(el, setTimeout(function () { el.hidden = true; }, ms || 3500));
  }

  /* Tutti i dati dei giochi vanno salvati con prefisso "pg_"
     (documentato nella Cookie Policy). */
  var storage = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem(key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
    },
    remove: function (key) {
      try { localStorage.removeItem(key); } catch (e) { /* ignorato */ }
    }
  };

  PG.ui = { t: t, toast: toast, storage: storage };

  /* Clip dei giochi (video[data-lazy-video]): il file si scarica solo
     quando il video si avvicina allo schermo, parte da solo mentre è
     visibile e si ferma quando esce. Con "riduci movimento" attivo
     resta lo screenshot (poster) e il video parte solo con un tocco. */
  function initLazyVideos() {
    var videos = document.querySelectorAll("video[data-lazy-video]");
    if (!videos.length) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function load(v) {
      if (!v.getAttribute("src")) { v.src = v.getAttribute("data-lazy-video"); v.preload = "auto"; }
    }
    function play(v) {
      load(v);
      var p = v.play();
      if (p && p.catch) p.catch(function () { /* autoplay bloccato: resta il poster */ });
    }

    if (reduce || !("IntersectionObserver" in window)) {
      videos.forEach(function (v) {
        v.controls = true;
        v.addEventListener("play", function () { load(v); }, { once: true });
        if (!reduce) play(v);
      });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) play(e.target);
        else if (!e.target.paused) e.target.pause();
      });
    }, { rootMargin: "200px 0px", threshold: 0.25 });
    videos.forEach(function (v) { io.observe(v); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initLazyVideos);
  else initLazyVideos();
})();
