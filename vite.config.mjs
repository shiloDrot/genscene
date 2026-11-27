// Vite serves the studio (index.html), the dashboard (/app, see
// scripts/lib/dashboard.mjs) and the renderer's pages; public/ is served at /
// (so staticFile("vo/x/hook.wav") is /vo/x/hook.wav).
import { defineConfig } from "vite";
import { dashboard } from "./scripts/lib/dashboard.mjs";

export default defineConfig({
  publicDir: "public",
  plugins: [dashboard()],
  esbuild: { jsx: "automatic" },
  optimizeDeps: {
    entries: ["index.html", "encoder.html", "src/app/main.tsx"],
    include: ["react", "react-dom", "react-dom/client", "react/jsx-dev-runtime", "mediabunny"],
  },
  // Only this computer can reach it (the default); the dashboard also refuses other hosts.
  server: { host: "localhost", watch: { ignored: ["**/out/**", "**/dist/**"] } },
});
