import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Only Next.js knows what this is for.
      "server-only": fileURLToPath(new URL("./tests/nothing.ts", import.meta.url)),
    },
  },
  test: { include: ["tests/**/*.test.ts"] },
});
