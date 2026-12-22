import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Forge Custom UI is served from a relative path, so assets must use base "./".
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "build", emptyOutDir: true },
});
