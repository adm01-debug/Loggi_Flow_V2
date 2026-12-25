import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import sonarjs from "eslint-plugin-sonarjs";
import unusedImports from "eslint-plugin-unused-imports";
import jsxA11y from "eslint-plugin-jsx-a11y";

export default tseslint.config(
  // `coverage` entra aqui pelo mesmo motivo de `dist`: e saida gerada, nao codigo nosso.
  // Sem isto, quem roda `npm run test:coverage` ganha 3 avisos de
  // coverage/{block-navigation,prettify,sorter}.js (bibliotecas do relatorio do v8) e o check
  // obrigatorio `Warning Budget Gate` reprova sem a pessoa ter escrito uma linha — medido em
  // 2026-12-02: 78 avisos com o diretorio presente, 75 sem ele.
  {
    ignores: [
      "dist",
      "coverage",
      "supabase",
      "src/integrations/supabase/types.ts",
    ],
  },
  {
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      sonarjs.configs.recommended,
    ],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
      "unused-imports": unusedImports,
      "jsx-a11y": jsxA11y,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,

      // eslint-plugin-react-hooks 7 passou a incluir o ruleset do React Compiler no
      // preset `recommended`, como error. Isso expôs 97 violações pré-existentes de uma
      // vez: o código não quebrou um gate, o gate mudou embaixo dele. `rules-of-hooks` e
      // `exhaustive-deps` seguem como error (o rigor que o repo sempre teve); estas sete
      // pedem reescrever componentes (mover setState de effects, extrair componentes
      // aninhados) e entram no orçamento de avisos, mesma política do bloco sonarjs
      // abaixo. As demais regras novas do Compiler continuam error: não há dívida nelas,
      // então uma violação nova barra o CI.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/static-components": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/globals": "warn",

      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      "@typescript-eslint/no-unused-vars": "off",

      // Unused imports are auto-removed; this stays an error so the tree stays clean.
      "sonarjs/unused-import": "off",
      "unused-imports/no-unused-imports": "error",

      // Unused locals / dead stores have no runtime impact: surface as warnings.
      "sonarjs/no-unused-vars": "warn",
      "sonarjs/no-dead-store": "warn",
      "sonarjs/no-redundant-assignments": "warn",

      // Stylistic / complexity rules from the sonarjs recommended preset: keep them
      // visible as warnings instead of hard CI blockers. They flag refactors, not bugs,
      // and rewriting hundreds of call sites mechanically would risk regressions.
      "@typescript-eslint/no-explicit-any": "warn",
      "sonarjs/no-nested-conditional": "warn",
      "sonarjs/cognitive-complexity": ["warn", 15],
      "max-lines": ["warn", 400],
      "sonarjs/no-nested-functions": "warn",
      "sonarjs/no-nested-template-literals": "warn",
      "sonarjs/no-identical-functions": "warn",
      // Disabled: project uses Math.random exclusively for non-cryptographic purposes
      // (UI keys, animation seeds, sample data, test fixtures). Real crypto uses crypto.randomUUID.
      "sonarjs/pseudo-random": "off",
      "sonarjs/constructor-for-side-effects": "warn",
      "sonarjs/prefer-single-boolean-return": "warn",
      "sonarjs/super-linear-regex": "warn",
      "sonarjs/no-ignored-exceptions": "warn",
      "sonarjs/no-useless-catch": "warn",
      "no-useless-catch": "warn",
      "no-empty": "warn",
      "no-useless-escape": "warn",
      "@typescript-eslint/ban-ts-comment": "warn",
      "@typescript-eslint/no-require-imports": "warn",
      "@typescript-eslint/no-empty-object-type": "warn",
      "sonarjs/class-name": "warn",

      // Etapa 147: acessibilidade nao tinha lint. O preset recomendado do
      // jsx-a11y entra como aviso (mesma politica das regras de refactor
      // acima): a divida existente fica visivel no orcamento de avisos e o
      // ponto novo nao passa calado. As regras de correcao barata seguem como
      // error porque nao ha codigo legitimo que as viole.
      ...Object.fromEntries(
        Object.entries(jsxA11y.configs.recommended.rules).filter(
          // `label-has-associated-control` depende de `minimatch`, e o
          // minimatch 11 (overrides do repo) virou ESM puro: o `require` CJS
          // do plugin estoura com `(0, _minimatch.default) is not a function`
          // e aborta o lint inteiro. Medido em 2026-12-24. A checagem
          // equivalente fica no axe do E2E (etapa 160).
          ([nome]) => nome !== "jsx-a11y/label-has-associated-control",
        ),
      ),

      // Etapa 160: area com rolagem precisa de `tabIndex=0` para o teclado
      // alcancar o conteudo escondido (o axe reprova
      // `scrollable-region-focusable` sem isso). O `region` e o papel padrao
      // para isso — o preset so libera `tabpanel`.
      "jsx-a11y/no-noninteractive-tabindex": [
        "error",
        {
          tags: [],
          roles: ["tabpanel", "region"],
          allowExpressionValues: true,
        },
      ],

      // Kept as errors: these flag genuine correctness / security problems.
      // sonarjs/no-unenclosed-multiline-block, sonarjs/no-hardcoded-secrets and
      // sonarjs/link-with-target-blank remain at their recommended "error" severity.

      // O sonarjs instalado nao tem regra para innerHTML. Os dois pontos legitimos
      // (icones SVG estaticos de MapboxMap) sao literais sem interpolacao: a regra
      // barra so o caso que e XSS, atribuir ao DOM HTML montado com dado dinamico.
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/] > TemplateLiteral > :not(TemplateElement)",
          message:
            "Nao interpole dado em innerHTML/outerHTML: monte o no com createElement/textContent ou escape antes (etapa 291).",
        },
        {
          selector:
            "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/][right.type='BinaryExpression']",
          message:
            "Nao concatene dado em innerHTML/outerHTML: monte o no com createElement/textContent ou escape antes (etapa 291).",
        },
        {
          selector:
            "CallExpression[callee.property.name='insertAdjacentHTML'] > TemplateLiteral > :not(TemplateElement)",
          message:
            "Nao interpole dado em insertAdjacentHTML: monte o no com createElement/textContent ou escape antes (etapa 291).",
        },
      ],
    },
  },
  {
    // Etapa 084: toda chamada de edge function passa pelo cliente tipado, que
    // valida contrato e devolve a mensagem real do backend. Chamar o
    // `functions.invoke` cru esconde a recusa do contrato.
    files: ["src/**/*.{ts,tsx}", "tests/**/*.{ts,tsx}"],
    ignores: [
      "src/lib/edgeClient.ts",
      "src/lib/**/*.test.{ts,tsx}",
      "src/lib/**/*.spec.{ts,tsx}",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "MemberExpression[property.name='invoke'][object.property.name='functions']",
          message:
            "Use `invokeEdge` de @/lib/edgeClient em vez de supabase.functions.invoke (etapa 084).",
        },
      ],
    },
  },
  {
    // `TSaida = any` do `invokeEdge` é o default de compatibilidade do cliente
    // (a alternativa expôs 60+ erros em 30 pontos não migrados e viraria outra
    // tarefa). Fica desligado só aqui, documentado; a dívida está visível.
    files: ["src/lib/edgeClient.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    // Padrão shadcn/ui: os arquivos exportam variants/hooks junto dos componentes.
    // A regra só protege o fast-refresh do dev server; não se aplica a esta pasta.
    files: ["src/components/ui/**"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  {
    // Arquivos de teste: comparar float exato e passar protocolo inseguro sao o
    // proprio objeto do teste (parsing deterministico e entrada rejeitada).
    files: ["**/*.test.{ts,tsx}", "**/*.spec.{ts,tsx}"],
    rules: {
      "sonarjs/no-floating-point-equality": "off",
      "sonarjs/no-clear-text-protocols": "off",
    },
  },
  {
    // Etapa 186: `console.*` direto no front nao tem destino nem nivel, e o
    // console do usuario e o unico lugar onde esses logs morrem. Os 51 pontos
    // que existiam foram eliminados (orcamento zerado), entao a regra virou
    // error: ponto novo barra o CI em vez de virar divida. `src/lib/telemetria.ts`
    // e a saida legitima — o console e a ultima rede quando o insert falha.
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/**/*.test.{ts,tsx}",
      "src/**/*.spec.{ts,tsx}",
      "src/lib/telemetria.ts",
      "src/utils/logSeguro.ts",
    ],
    rules: {
      "no-console": "error",
    },
  },
);
