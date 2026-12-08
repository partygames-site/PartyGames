/* Elementi grafici comuni agli strumenti che generano immagini e video
   (render-images.mjs, render-videos.mjs, render-media.mjs). */

import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FONTS = pathToFileURL(path.join(ROOT, "public/assets/fonts")).href;

export const BROWSER = process.env.BROWSER || [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser"
].find((p) => existsSync(p));

export const LOGO = (size, id = "g") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4dd9ff"/><stop offset=".55" stop-color="#b06aff"/><stop offset="1" stop-color="#ff2d55"/></linearGradient></defs>
  <rect x="4" y="4" width="56" height="56" rx="17" fill="url(#${id})"/>
  <g transform="rotate(-12 32 33)"><rect x="17" y="18" width="30" height="30" rx="8.5" fill="#0a0e1a"/><circle cx="25" cy="26" r="3.3" fill="#fff"/><circle cx="32" cy="33" r="3.3" fill="#ffd600"/><circle cx="39" cy="40" r="3.3" fill="#fff"/></g>
  <circle cx="52.5" cy="11.5" r="2.6" fill="#ffd600"/><rect x="8" y="49" width="6" height="2.6" rx="1.3" fill="#fff" transform="rotate(-35 11 50)"/>
</svg>`;

export const FONT_CSS = `
@font-face{font-family:Poppins;font-weight:800;src:url("${FONTS}/poppins-latin-800.woff2")}
@font-face{font-family:Poppins;font-weight:900;src:url("${FONTS}/poppins-latin-900.woff2")}
@font-face{font-family:Inter;font-weight:500;src:url("${FONTS}/inter-latin-500.woff2")}
@font-face{font-family:Inter;font-weight:700;src:url("${FONTS}/inter-latin-700.woff2")}`;

export function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
