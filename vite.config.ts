import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Same base in dev and production so the manifest's absolute paths work in both.
  // Must match the paths in public/manifest.json.
  base: "/hyp3e-status/",
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, "index.html"),
        background: resolve(import.meta.dirname, "background.html"),
      },
    },
  },
  // Owlbear loads the extension from its own origin.
  server: { cors: { origin: "https://www.owlbear.rodeo" } },
});
