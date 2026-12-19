// Vite serves the studio (index.html), the dashboard (/app, see
// scripts/lib/dashboard.mjs) and the renderer's pages; public/ is served at /
// (so staticFile("vo/x/hook.wav") is /vo/x/hook.wav), and so are your own
// videos' screenshots: videos/<id>/screens/x.png at /screens/<id>/x.png, the
// same URL as an example's public/screens/<id>/x.png.
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import { dashboard } from "./scripts/lib/dashboard.mjs";
import { VIDEOS_DIR } from "./scripts/lib/paths.mjs";

const TYPES = { ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".gif": "image/gif", ".webp": "image/webp" };

function ownScreens() {
  return {
    name: "own-screens",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = decodeURIComponent((req.url ?? "").split("?")[0]).match(/^\/screens\/([a-z0-9][a-z0-9-]*)\/([\w.-]+)$/);
        const file = m && path.join(VIDEOS_DIR, m[1], "screens", m[2]);
        if (!file || !TYPES[path.extname(file)] || !fs.existsSync(file)) return next();
        res.writeHead(200, { "Content-Type": TYPES[path.extname(file)], "Cache-Control": "no-cache" });
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}

export default defineConfig({
  publicDir: "public",
  plugins: [ownScreens(), dashboard()],
  esbuild: { jsx: "automatic" },
  optimizeDeps: {
    entries: ["index.html", "encoder.html", "src/app/main.tsx"],
    include: ["react", "react-dom", "react-dom/client", "react/jsx-dev-runtime", "mediabunny"],
  },
  // Only this computer can reach it (the default); the dashboard also refuses other hosts.
  server: { host: "localhost", watch: { ignored: ["**/out/**", "**/dist/**"] } },
});
