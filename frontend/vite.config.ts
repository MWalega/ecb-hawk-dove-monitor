import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
// vitest/config is Vite's defineConfig plus types for the "test" block below.
import { defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // "@/x" means "src/x". Same as "paths" in tsconfig.app.json.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    // Fail if the port is taken instead of silently using 5174, which CORS would block.
    strictPort: true,
  },
  test: {
    // Tests cover pure functions only, so no browser emulation (jsdom) is needed.
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
