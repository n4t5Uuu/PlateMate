// Logic, readability and security rules shared by every workspace. Formatting belongs to Prettier.
const camelOrPascal = ["camelCase", "PascalCase"];

export default [
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      // Silent bugs
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "no-unreachable": "error",
      eqeqeq: ["error", "always"],
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "no-empty": "error",

      // Readability
      "prefer-const": "error",
      complexity: ["warn", 10],
      "max-depth": ["warn", 3],
      "@typescript-eslint/naming-convention": [
        "error",
        {
          selector: "default",
          format: ["camelCase"],
          leadingUnderscore: "allow",
        },
        {
          selector: "variable",
          format: [...camelOrPascal, "UPPER_CASE"],
          leadingUnderscore: "allow",
        },
        { selector: "variable", modifiers: ["destructured"], format: null },
        { selector: ["function", "import"], format: camelOrPascal },
        { selector: "typeLike", format: ["PascalCase"] },
        // Names set by outside APIs (HTTP headers, Clerk fields, env vars).
        {
          selector: [
            "objectLiteralProperty",
            "objectLiteralMethod",
            "typeProperty",
          ],
          format: null,
        },
      ],

      // Security and production
      "no-console": ["error", { allow: ["info", "warn", "error"] }],
      "no-eval": "error",
      "no-new-func": "error",
      "@typescript-eslint/no-implied-eval": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.property.name='unsafe'], CallExpression[callee.object.name='sql'][callee.property.name='raw']",
          message: "Raw SQL strings allow injection. Use the sql`` template.",
        },
      ],
    },
  },
];
