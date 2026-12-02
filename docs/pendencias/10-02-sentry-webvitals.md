# 10.2 — Sentry / Web Vitals / tracing

- **Origem**: seção 10 (OBSERVABILIDADE) da auditoria 2026-11-20.
- **Detalhe**:
- **Estado real**: verificar na execução.
- **Status**: PARCIAL — tracing e Web Vitals ligados (2026-12-02); DSN no Vercel e x-request-id seguem pendentes
- **Evidência (2026-11-29)**: Confirmado por leitura direta: src/main.tsx:9-17 segue exatamente igual — Sentry.init só roda `if (sentryDsn)`, sem browserTracingIntegration, só tracesSampleRate:0.1. package.json:87 só tem '@sentry/react': '^10.70.0', nenhuma dependência 'web-vitals'. supabase/functions/_shared/logger.ts:11 ainda só declara o campo `requestId?: string` no tipo, sem gerá-lo; cors.ts:11 só expõe o header x-request-id na allowlist CORS, sem lógica de propagação; o único outro uso de 'requestId' no repo é supabase/functions/send-password-reset/index.ts, que é id de registro do banco, não de tracing. git log 99ca866..HEAD -- src/main.tsx não retorna nenhum commit. Achado adicional (não muda o veredito): docs/qa/03-ACHADOS.md:381-382 e :5447-5451 mostram que VITE_SENTRY_DSN NÃO está configurado no Vercel (confirmado pelo dono) e que a PR #550 criou uma rota paralela via telemetry_logs (ErrorBoundary grava captureException e também telemetry_logs, visível em /admin/telemetria) — isso cobre captura de erro de UI, mas não implementa tracing/web-vitals/requestId, que é o que o item 10.2 pede.
- **Falta (2026-11-29)**: As mesmas três lacunas apontadas: (1) browserTracingIntegration() em src/main.tsx; (2) coletar Web Vitals (LCP/CLS/INP); (3) gerar/propagar x-request-id nas edge functions até o logger. Pré-requisito: dono confirmar DSN do Sentry no Vercel (hoje confirmadamente ausente, por docs/qa/03-ACHADOS.md:381).
- **Resolução parcial (2026-12-02)** — itens (1) e (2) da ficha, sem dependência nova:
  `src/main.tsx` tinha `tracesSampleRate: 0.1` **sem** `browserTracingIntegration()`. Sem a integração
  não existe transação de pageload/navegação para amostrar: o Sentry recebia só erro, e a configuração
  parecia medir performance sem medir nada. Com a integração ligada, o Sentry passa a criar as
  transações **e** a enviar os Web Vitals (LCP, CLS, INP) como medidas da transação de pageload — não
  precisa do pacote `web-vitals`.
  Segue **opt-in**: tudo dentro do `if (sentryDsn)`, então sem `VITE_SENTRY_DSN` nada é inicializado.
  Teste: `tests/contracts/sentry-tracing.spec.ts` (3 casos, incluindo o opt-in).
- **Falta**: item (3) — gerar e propagar `x-request-id` nas edge functions até o logger. E o
  pré-requisito que não é código: **o DSN do Sentry não está configurado no Vercel**
  (`docs/qa/03-ACHADOS.md:381`), então nada disso sai do navegador até o dono configurar.
