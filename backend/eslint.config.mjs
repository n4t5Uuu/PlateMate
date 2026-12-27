import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

import sharedRules from "../eslint.rules.mjs";

export default defineConfig([
  globalIgnores(["node_modules/**", "db/drizzle/**"]),
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  ...sharedRules,
  {
    // Command-line scripts: printing is their output.
    files: ["db/src/{apply,seed,verify-rls}.ts"],
    rules: { "no-console": "off" },
  },
  {
    files: ["**/*.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
]);
