import { defineConfig } from "eslint/config";
import next from "eslint-config-next";

export default defineConfig([
  {
    ignores: [
      ".next/**",
      ".next-tenants/**",
      "dist/**",
      "node_modules/**",
      "public/sw.js",
      "firestore.rules.test.ts",
    ],
  },
  {
    extends: [...next],
  },
]);
