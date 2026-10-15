import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  esbuild: { jsx: "automatic", jsxImportSource: "react" },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // Modules that reach a Supabase client validate their env when they load,
    // so a test that only imports one for its pure parts still needs these to
    // exist. They are placeholders: nothing in the suite makes a request.
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
      // Signs agent proposals in tests; the real one is derived at runtime.
      AGENT_ACTIONS_SECRET: "test-only-agent-actions-secret",
    },
  },
  resolve: {
    alias: {
      "server-only": path.resolve(__dirname, "test/server-only-stub.ts"),
      "@": path.resolve(__dirname, "src"),
    },
  },
});
