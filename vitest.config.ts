import { defineConfig } from "vitest/config";

// `yarn test` runs the fast offline suite; `yarn test:contract` hits the real Open-Meteo API.
const CONTRACT = process.env.CONTRACT === "1";

export default defineConfig({
  test: {
    include: CONTRACT ? ["test/contract/**/*.test.ts"] : ["test/**/*.test.ts"],
    exclude: CONTRACT ? [] : ["test/contract/**"],
    env: { OPENMETEO_API_URL: "https://api.open-meteo.com/v1/forecast" },
    testTimeout: CONTRACT ? 30_000 : 5_000,
    restoreMocks: true,
    unstubGlobals: true,
  },
});
