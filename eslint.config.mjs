import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "legacy/**",
      "playwright-report/**",
      "test-results/**",
      "coverage/**",
    ],
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/**", "src/tests/**"],
    rules: {
      "no-alert": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXOpeningElement[name.name=/^(button|input|select|textarea|dialog)$/]",
          message:
            "Raw HTML form/dialog elements are forbidden outside src/components/ui/. Use shadcn/ui components instead.",
        },
        {
          selector:
            "CallExpression[callee.object.name='window'][callee.property.name=/^(alert|confirm|prompt)$/]",
          message:
            "window.alert/confirm/prompt are forbidden. Use shadcn Sonner/AlertDialog/Dialog via useNotice().",
        },
        {
          selector:
            "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message:
            "Direct dangerouslySetInnerHTML is forbidden; use the SafeHtml component backed by DOMPurify.",
        },
      ],
    },
  },
];

export default eslintConfig;
