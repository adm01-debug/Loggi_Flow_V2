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
  ["vendor-react", ["react-dom", "/react/"]],
  ["vendor-query", ["@tanstack/react-query"]],
  ["vendor-supabase", ["@supabase"]],
  ["vendor-ui", ["@radix-ui"]],
  ["vendor-charts", ["recharts", "d3-"]],
  ["vendor-motion", ["framer-motion"]],
  ["vendor-maplibre", ["maplibre-gl"]],
  ["vendor-pdf", ["jspdf", "jspdf-autotable"]],
  ["vendor-html2canvas", ["html2canvas"]],
  ["vendor-xlsx", ["xlsx"]],
  ["vendor-purify", ["dompurify", "purify"]],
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
      includeAssets: ["favicon.ico", "apple-touch-icon.png", "masked-icon.svg"],
      workbox: {
        // O service worker gerado passa a importar os handlers de Web Push.
        // Sem isto, dist/sw.js (workbox) sobrescrevia o public/sw.js de push e a
        // notificacao push nao chegava: uma pagina so tem UM service worker por
        // escopo, e quem ficava publicado era o do workbox, sem handler 'push'.
        importScripts: ["/push-sw.js"],
      },
      manifest: {
        name: "LogiFlow - Gestão Logística",
        short_name: "LogiFlow",
        description: "Sistema avançado de gestão logística e rastreamento",
        theme_color: "#ffffff",
        icons: [
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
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
