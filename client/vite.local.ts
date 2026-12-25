import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  mode: "library",
  plugins: [react()],
  define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify("/v1") },
  build: { outDir: "dist-local", rollupOptions: { input: "local.html" } },
});
