import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "apps/web/.next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated/dist files:
    "packages/api-client/dist/**",
    "apps/api/dist/**",
    "apps/zalo/dist/**",
    ".claude/worktrees/**",
    // Coverage output:
    "coverage/**",
    // E2E tests (Playwright, not Jest):
    "e2e/**",
  ]),
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      // Disabled — codebase has 200+ `any` usages in API routes and utils, impractical to enforce
      "@typescript-eslint/no-explicit-any": "off",
      // React Compiler advice; the compiler is not enabled. Loading data in an
      // effect is how most client components here work (see docs/ROADMAP.md).
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/preserve-manual-memoization": "off",
      // Signing in and out reloads the page on purpose, to drop all state.
      "@next/next/no-location-assign-relative-destination": "off",
    },
  },
  // Test files — relaxed rules for mock/setup code
  {
    files: ["**/__tests__/**/*.ts", "**/__tests__/**/*.tsx", "**/*.test.ts", "**/*.test.tsx", "**/tests/**/*.ts"],
    rules: {
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
]);

export default eslintConfig;
