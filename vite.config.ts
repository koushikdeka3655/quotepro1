import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

const rootStaticAssets: Plugin = {
  name: "quotepro-root-static-assets",
  apply: "build",
  generateBundle() {
    this.emitFile({
      type: "asset",
      fileName: "robots.txt",
      source: readFileSync(resolve(projectRoot, "robots.txt")),
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), rootStaticAssets],
  build: {
    target: "es2022",
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        app: resolve(projectRoot, "index.html"),
        legacy: resolve(projectRoot, "legacy-app.html"),
      },
    },
  },
});
