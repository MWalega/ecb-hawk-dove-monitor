import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Fail if the port is taken instead of silently using 5174, which CORS would block.
    strictPort: true,
  },
});
