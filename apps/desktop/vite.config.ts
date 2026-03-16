import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const port = Number(process.env.ELECTRON_RENDERER_PORT ?? 5733);

export default defineConfig({
  base: "./",
  plugins: [react()],
  server: {
    port,
    strictPort: true,
    hmr: {
      protocol: "ws",
      host: "localhost",
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
  },
});
