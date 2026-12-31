import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// Data-driven vendor chunk mapping keeps `manualChunks` cognitive complexity low.
// Order matters: first match wins.
const VENDOR_CHUNKS: ReadonlyArray<readonly [string, readonly string[]]> = [
  // O ajudante `__vitePreload` e injetado no primeiro modulo com import dinamico e,
  // sem isto, o Rollup o cola no chunk `vendor-pdf` (jspdf tem imports opcionais
  // dinamicos) — o que faz o entry importar `vendor-pdf` inteiro no primeiro paint.
  ["vendor-preload", ["vite/preload-helper"]],
  ["vendor-router", ["react-router"]],
  // `vendor-ui` vem antes de `vendor-react`: `@radix-ui/utils/dist/react/*`
  // casa com "/react/" e, no chunk do React, fecha um ciclo entre os dois
  // (tela branca: "Cannot access 'Pe' before initialization", so no build).
  ["vendor-ui", ["@radix-ui"]],
  ["vendor-react", ["react-dom", "/react/"]],
  ["vendor-query", ["@tanstack/react-query"]],
  ["vendor-supabase", ["@supabase"]],
  // `clsx` e usado pelo `cn()` do entry e tambem por `recharts`; sem chunk proprio,
  // o Rollup o cola em `vendor-charts` e o entry passa a importar 454 KB de graficos.
  ["vendor-clsx", ["clsx"]],
  ["vendor-charts", ["recharts", "d3-"]],
  // Etapa 162: NAO crie chunk para `framer-motion` aqui. O motor de animacao
  // carrega sob demanda (`LazyMotion` em `MotionRoot`, src/App.tsx); com a entrada
  // de manualChunk o chunk fica pendurado em TODA rota (inclusive a home publica)
  // e a home passou a ficar em tela branca em 2026-12-22, enquanto sem a entrada
  // o framer sai em chunks proprios e o `index.html` nao o pre-carrega.
  ["vendor-maplibre", ["maplibre-gl"]],
  ["vendor-pdf", ["jspdf", "jspdf-autotable"]],
  ["vendor-html2canvas", ["html2canvas"]],
  ["vendor-xlsx", ["xlsx"]],
  ["vendor-dates", ["date-fns"]],
  ["vendor-carousel", ["embla-carousel"]],
  ["vendor-dnd", ["@dnd-kit"]],
  [
    "vendor-markdown",
    [
      "react-markdown",
      "remark",
      "rehype",
      "unified",
      "mdast",
      "hast",
      "micromark",
    ],
  ],
  ["vendor-cmdk", ["cmdk"]],
  // NAO volte a criar um chunk para `zod` + `react-hook-form` + `@hookform`.
  // Media de 2026-12-02, no build de producao: com a entrada
  // `["vendor-forms", ["zod", "react-hook-form", "@hookform"]]` aqui, o chunk
  // `vendor-forms` executava ANTES de `vendor-react` terminar de inicializar.
  // `react-hook-form` chama `React.createContext(null)` no topo do modulo, e a
  // referencia a React ainda estava na zona morta temporal:
  //     ReferenceError: Cannot access 'M' before initialization
  //       at assets/vendor-forms-*.js
  // Resultado: o React nunca montava e o site servia TELA BRANCA (`#root` com 0
  // filhos). Isso nao aparece em `npm run dev` — o dev server entrega ESM sem
  // chunk nenhum —, so no build. Sem a entrada, o Rollup decide onde essas
  // bibliotecas ficam e a ordem sai certa: medido com Chromium real,
  // `#root` com 6 filhos e a home renderizada.
];

function resolveVendorChunk(id: string): string | undefined {
  for (const [chunk, needles] of VENDOR_CHUNKS) {
    for (const needle of needles) {
      if (id.includes(needle)) return chunk;
    }
  }
  return undefined;
}

export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [
        "favicon.ico",
        "apple-touch-icon.png",
        "og-image.png",
        "icons/*.png",
      ],
      workbox: {
        // O service worker gerado passa a importar os handlers de Web Push.
        // Sem isto, dist/sw.js (workbox) sobrescrevia o public/sw.js de push e a
        // notificacao push nao chegava: uma pagina so tem UM service worker por
        // escopo, e quem ficava publicado era o do workbox, sem handler 'push'.
        importScripts: ["/push-sw.js"],
      },
      // O manifest publicado vem de `public/manifest.json` (que o index.html
      // referencia); o plugin so injeta o service worker. Antes ele gerava um
      // `manifest.webmanifest` com icones `pwa-192x192.png`/`pwa-512x512.png`
      // inexistentes e marca `theme_color` #ffffff, diferente do resto do app.
      manifest: false,
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Etapa 081: tipos compartilhados front<->edge.
      "@contracts": path.resolve(
        __dirname,
        "./supabase/functions/_shared/contracts",
      ),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          return resolveVendorChunk(id);
        },
      },
    },
    target: "esnext",
    minify: "esbuild",
    cssMinify: true,
    reportCompressedSize: true,
    // Vendor chunks like maplibre are large but lazy-loaded; suppress warnings
    chunkSizeWarningLimit: 700,
  },

  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-router-dom",
      "@tanstack/react-query",
    ],
  },
}));
