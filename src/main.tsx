import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import * as Sentry from "@sentry/react";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import "./index.css";
import {
  assinaturaDoEvento,
  criarTetoPorSessao,
  limparEvento,
  limparSpan,
  limparTrilha,
} from "./lib/sentryPrivacidade";

// Sentry só inicializa quando o DSN está configurado (opt-in por ambiente).
const sentryDsn = import.meta.env.VITE_SENTRY_DSN;
if (sentryDsn) {
  const cabeNoTeto = criarTetoPorSessao();
  Sentry.init({
    dsn: sentryDsn,
    environment: import.meta.env.MODE,
    // `tracesSampleRate` sozinho nao produz trace nenhum: sem a integracao de
    // browser tracing nao ha transacao de pageload/navegacao para amostrar — a
    // configuracao prometia performance e so mandava erro (ficha
    // docs/pendencias/10-02-sentry-webvitals.md). Com ela, o Sentry tambem passa
    // a enviar os Web Vitals (LCP, CLS, INP) como medidas da transacao de
    // pageload, sem dependencia nova.
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 0.1,
    // Decisão do dono (25/12/2026): nenhuma informação de pessoa sai do
    // sistema. Sem gravação de tela.
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    // GUARD: a partir do SDK 11 a coleta vem LIGADA por padrão (IP, cookies,
    // cabeçalhos, corpo e query string). Cada categoria é desligada às claras.
    dataCollection: {
      userInfo: false,
      cookies: false,
      // Só o navegador e o sistema de quem teve o erro (ajuda a reproduzir).
      httpHeaders: { allow: ["user-agent"] },
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    },
    beforeBreadcrumb: limparTrilha,
    beforeSend(event) {
      const limpo = limparEvento(event);
      // Teto por aba: a cota de erros do plano é de todos os sistemas somados.
      return cabeNoTeto(assinaturaDoEvento(limpo)) ? limpo : null;
    },
    beforeSendSpan: limparSpan,
    denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari(-web)?-extension:\/\//],
  });
}

// Unregister stale service workers in Lovable preview/sandbox to avoid
// the app being stuck on an old cached splash screen.
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  const host = window.location.hostname;
  // Comparação por igualdade/sufixo exato com ponto: `includes()` casaria
  // "evil-lovable.app.atacante.com" e apagaria os caches do PWA em domínio
  // alheio.
  const isPreview =
    host === "localhost" ||
    ["lovableproject.com", "lovable.app", "lovable.dev"].some(
      (d) => host === d || host.endsWith(`.${d}`),
    );
  if (isPreview) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((r) => r.unregister()))
      .catch(() => {});
    if (window.caches) {
      caches
        .keys()
        .then((keys) => keys.forEach((k) => caches.delete(k)))
        .catch(() => {});
    }
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element not found");

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

// Remove branded splash screen once React has mounted.
// Uses rAF to wait for the first paint of the React tree, then fades it out.
const hideSplash = () => {
  const splash = document.getElementById("splash-screen");
  if (!splash) return;
  splash.classList.add("splash-hidden");
  window.setTimeout(() => splash.remove(), 400);
};
requestAnimationFrame(() => requestAnimationFrame(hideSplash));
// Safety net: ensure it never stays stuck even if rAF doesn't fire.
window.setTimeout(hideSplash, 5000);
