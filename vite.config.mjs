// Vite serves the studio (index.html) and the renderer's pages; public/ is served at /
// (so staticFile("vo/x/hook.wav") is /vo/x/hook.wav).
import { defineConfig } from "vite";

export default defineConfig({
  publicDir: "public",
  esbuild: { jsx: "automatic" },
  optimizeDeps: {
    entries: ["index.html", "encoder.html"],
    include: ["react", "react-dom", "react-dom/client", "react/jsx-dev-runtime", "mediabunny"],
  },
  // Only this computer can reach it (the default).
  server: { host: "localhost", watch: { ignored: ["**/out/**", "**/dist/**"] } },
});
