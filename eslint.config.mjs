import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals, ...nextTs,
  globalIgnores([".next/**", "node_modules/**", ".tools/**", ".agents/**", "_bmad/**", "docs/**", "tools/**", "test-results/**", "playwright-report/**", "next-env.d.ts"]),
]);
