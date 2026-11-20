// Finds a Chromium-based browser to drive with Playwright (rendering and
// website capture). In order:
//   1. CHROME_PATH, if set
//   2. Google Chrome, Microsoft Edge or Chromium installed on this computer
//   3. a Chromium downloaded by `npx playwright-core install chromium`
//
// Chrome and Edge can encode H.264, so videos come out as MP4. Open-source
// Chromium builds usually can't, and videos come out as WebM (VP9 + Opus).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const exists = (p) => p && fs.existsSync(p);

function installed() {
  const env = process.env;
  if (process.platform === "win32") {
    const roots = [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter(Boolean);
    return roots.flatMap((r) => [
      path.join(r, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(r, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(r, "Chromium", "Application", "chrome.exe"),
    ]);
  }
  if (process.platform === "darwin") {
    return [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ];
  }
  return ["google-chrome", "google-chrome-stable", "microsoft-edge", "chromium", "chromium-browser"].map((name) => {
    try {
      return execFileSync("which", [name], { encoding: "utf8" }).trim();
    } catch {
      return undefined;
    }
  });
}

function playwrightChromium() {
  const cache =
    process.env.PLAYWRIGHT_BROWSERS_PATH ||
    (process.platform === "win32"
      ? path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright")
      : process.platform === "darwin"
        ? path.join(os.homedir(), "Library", "Caches", "ms-playwright")
        : path.join(os.homedir(), ".cache", "ms-playwright"));
  if (!exists(cache)) return undefined;
  const dirs = fs
    .readdirSync(cache)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  const names = process.platform === "win32" ? ["chrome.exe"] : process.platform === "darwin" ? ["Chromium", "Google Chrome for Testing"] : ["chrome"];
  for (const d of dirs) {
    const stack = [path.join(cache, d)];
    while (stack.length) {
      const dir = stack.pop();
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) stack.push(p);
        else if (names.includes(e.name)) return p;
      }
    }
  }
}

export function findChrome() {
  if (process.env.CHROME_PATH) {
    if (!exists(process.env.CHROME_PATH)) throw new Error(`CHROME_PATH does not exist: ${process.env.CHROME_PATH}`);
    return process.env.CHROME_PATH;
  }
  const found = installed().find(exists) ?? playwrightChromium();
  if (!found) {
    throw new Error(
      "No Chrome, Edge or Chromium found. Install one, or run `npx playwright-core install chromium`, or set CHROME_PATH.",
    );
  }
  return found;
}
