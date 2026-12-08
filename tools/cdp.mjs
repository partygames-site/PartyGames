/* Client minimo per il Chrome DevTools Protocol, senza dipendenze.
   Avvia Chrome/Edge headless, apre una pagina e permette di inviare
   comandi (send) e attendere eventi (waitFor). Usato dagli strumenti
   che registrano video e screenshot. Richiede Node 22+ (WebSocket). */

import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

import { BROWSER } from "./brand.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ width, height, mobile = false, scale = 1 } = {}) {
  if (!BROWSER) throw new Error("Nessun browser Chrome/Edge trovato: impostare la variabile BROWSER.");
  const port = 9300 + Math.floor(Math.random() * 600);
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), "pg-cdp-"));
  const proc = spawn(BROWSER, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
    "--no-default-browser-check", "--mute-audio", "--autoplay-policy=no-user-gesture-required",
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"
  ], { stdio: "ignore" });

  let target;
  for (let i = 0; i < 150 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === "page");
    } catch { /* Chrome non ancora pronto */ }
    if (!target) await sleep(100);
  }
  if (!target) { proc.kill(); throw new Error("Chrome non risponde sulla porta di debug."); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error("WebSocket CDP non raggiungibile")); });

  let seq = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(`${msg.error.message} (${msg.error.data || ""})`));
      else res(msg.result);
    } else if (msg.method) {
      for (const fn of listeners) fn(msg);
    }
  };

  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });

  const waitFor = (method, timeout = 15000) => new Promise((res, rej) => {
    const timer = setTimeout(() => { listeners.delete(fn); rej(new Error(`Timeout in attesa di ${method}`)); }, timeout);
    const fn = (msg) => {
      if (msg.method === method) { clearTimeout(timer); listeners.delete(fn); res(msg.params); }
    };
    listeners.add(fn);
  });

  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`Errore nella pagina: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
    return r.result.value;
  };

  await send("Page.enable");
  await send("Runtime.enable");
  if (width && height) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile });
  }

  const on = (method, fn) => {
    const wrap = (msg) => { if (msg.method === method) fn(msg.params); };
    listeners.add(wrap);
    return () => listeners.delete(wrap);
  };

  return {
    send,
    waitFor,
    evaluate,
    on,
    async goto(url) {
      const loaded = this.waitFor("Page.loadEventFired", 30000);
      await send("Page.navigate", { url });
      await loaded;
      await evaluate("document.fonts.ready.then(() => true)");
    },
    async screenshot({ format = "jpeg", quality = 90, clip } = {}) {
      const r = await send("Page.captureScreenshot", { format, quality: format === "png" ? undefined : quality, clip, optimizeForSpeed: true });
      return Buffer.from(r.data, "base64");
    },
    async close() {
      try { ws.close(); } catch { /* già chiuso */ }
      proc.kill();
      await sleep(400);
      await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
    }
  };
}
