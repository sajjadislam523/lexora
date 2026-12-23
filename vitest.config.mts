import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // `server-only` throws outside React Server Components; tests run server code directly in Node.
      "server-only": fileURLToPath(new URL("./test/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    setupFiles: ["test/setup.ts"],
    // Drops temporary databases left by earlier runs, once per run (P14.2).
    globalSetup: ["test/global-setup.ts"],
    // Integration tests share one database; run files sequentially.
    fileParallelism: false,
    testTimeout: 20_000,
    // Setup hooks create a database, run every migration and import content; teardown drops it.
    // On a slow local machine that takes more than the 10 s default, and a hook that times out
    // can leave its database behind (P14.3).
    hookTimeout: 60_000,
  },
});
