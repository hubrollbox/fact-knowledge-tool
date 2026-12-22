import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// Isolated, non-secret Supabase configuration for tests only.
// Production/development builds continue to require real environment variables.
export default defineConfig({
  plugins: [react()],
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://fkt-vitest.invalid"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("fkt-vitest-public-test-key"),
    "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify("fkt-vitest-public-test-key"),
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: [
      "src/**/*.{test,spec}.{ts,tsx}",
      "spikes/cloudflare-scanner-gateway/**/*.test.ts",
    ],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});