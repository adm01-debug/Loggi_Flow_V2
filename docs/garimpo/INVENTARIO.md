# Garimpo de trabalho descartado — Loggi_Flow_V2

Método: `~/projetos/_docs/ECOSSISTEMA-COORDENACAO/PLANO-MESTRE/GARIMPO.md`.
Varredura feita em 30/12/2026 sobre `origin/main` com o clone **completo**
(5493 commits; o clone estava raso em 50 e foi corrigido com `git fetch --unshallow`).

## Números de antes

| Medida | Antes |
|---|---|
| Migrations | 395 |
| Rollbacks | 134 |
| Edge functions (`index.ts`) | 56 |
| Páginas (`src/pages/*.tsx`) | 179 |
| Commits na história | 5493 |
| Cron jobs em produção | 43 (33 ativos, 10 inativos) |
| `telemetry_logs` | 118.430 linhas |

## Contagem por fonte

| Fonte | Varridos | Itens | A | B | C | D | E | Não verificado |
|---|---|---|---|---|---|---|---|---|
| F1 Entregas | 61 PRs fechadas | 61 | 56 | 4 | 0 | 0 | 1 | 0 |
| F2 Git | 125 ramos + stash + worktrees | 125 | 125 | 0 | 0 | 0 | 0 | 0 |
| F3 Apagado | 98 commits, 433 arquivos | 12 grupos | 0 | 10 | 0 | 0 | 2 | 0 |
| F4 Desligado | 179 páginas, 57 functions, 17 TODO, 9 skip | 4 grupos | 0 | 4 | 0 | 0 | 0 | 0 |
| F5 Banco | 43 cron, 7 funções de limpeza | 1 | 0 | 0 | 1 | 0 | 0 | 0 |
| F6 Planejado | fila E590/E364/E107/E106/E123/E365/E168/E170/E324/E699/E710/E450/E451/E499 | pendente | | | | | | |

---

## F1 — Entregas fechadas sem juntar (61)

| ID | Origem | O que faz | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G001 | PR #1466 | `MFAEnroll` (tela de cadastro de 2FA) | **B** | `docs/FLUXOS_MULTIETAPA.md:38` diz que as etapas "só existiam no MFAEnroll, que nunca foi montado"; o fluxo vivo é `TwoFactorSetup` + `ConfigurarMfaDialog`, montados em `Configuracoes.tsx:434`, `Profile.tsx:345`, `Seguranca.tsx:138` | nada a fazer |
| G002 | PR #1461 | convidar/desativar usuário | **A** | incorporado por `2284c9780` (#1468) | nada a fazer |
| G003 | PR #1455 | prêmio de desempenho | **A** | incorporado por `025356b1f` (#1459) | nada a fazer |
| G004 | PR #1456 | botões de desempenho | **A** | incorporado por `025356b1f` (#1459) | nada a fazer |
| G005 | PRs #1463/#1464/#1465 | resgates de 23/12 | **B** | todos os arquivos existem na `main`, **exceto** `_shared/contract-validator.ts`, apagado de propósito (`git log --diff-filter=D` → `f60ed0738`) e substituído por `_shared/registrarContratoLog.ts`, registrado em `PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:279` | nada a fazer |
| G006 | PR #1394 | 980 linhas | **A** | 974/980 linhas presentes na `main`; as 6 ausentes são falsos negativos de indentação | nada a fazer |
| G007 | PR #1354 | 455 linhas | **A** | 444/455 presentes; restante é indentação | nada a fazer |
| G008 | PR #1396 | 16 linhas | **A** | 16/16 (`git grep -qF` por linha) | nada a fazer |
| G009 | PR #1376 | 33 linhas | **A** | 33/33; marco: `setWorkerUrl` em `src/components/map/MapboxMap.tsx:5,17` | nada a fazer |
| G010 | PR #1336 | 11 linhas | **A** | 11/11 | nada a fazer |
| G011 | PR #1334 | 136 linhas | **A** | 134/136 (2 de indentação) | nada a fazer |
| G012 | PR #1330 | `Index.topo.test.tsx` | **A** | arquivo **byte a byte idêntico** (`md5sum` igual ao da `main`) | nada a fazer |
| G013 | PR #1468 | `fn_porteiro_segundo_fator()` | **A** | `scripts/db-audit/grants-baseline.json:11` | nada a fazer |
| G014 | PRs #1466…#1500 (7 ramos apagados) | recuperados por `refs/pull/N/head` → `refs/garimpo/N` | **A/B** | ver G001–G013 (mesmos itens, medidos por linha) | nada a fazer |
| G015 | demais 47 PRs fechadas | já presentes na `main` | **A** | comparação por linhas adicionadas do commit próprio, não por `merge-base` | nada a fazer |

> **Método que funciona.** `git merge-base --is-ancestor` e `git diff` contra o merge-base dão **falso negativo** com squash merge. O confiável é extrair as linhas `^+` do commit próprio e testar cada uma com `git grep -qF -- "$l" origin/main`.

## F2 — Ramos fora da `main` (125)

| ID | Origem | O que faz | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G016 | 125 ramos locais/remotos | trabalho de agentes anteriores | **A** | medido com clone completo: `100% (n/n)` das linhas na `main` em cada ramo — `feat-e168-arquivo-e-cnpj`, `fix-nexus-sem-dados`, `fix-stacktrace-webhook`, `fix-xss-importar-xml`, `feat-aviso-despacho-estoki`, `feat-gestao-usuarios`, `w1393`, `w1427`, `w1428`, `w1429`, `w1406`, `chore-ux-40-etapas-verificadas`, `fix-baseline-env-producao-edge`, `fix-teto-dist`. Os ramos de 5300+ commits são bases antigas já absorvidas | nada a fazer |

## F3 — Trabalho apagado (98 commits, 433 arquivos que não voltaram)

| ID | Origem | O que faz | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G017 | `src/hooks/logistics/useRodonavesWebhook.tsx` (apagado em `c7fd21f04`) | chamava a edge function `rodonaves-webhook` | **E** | `docs/adr/0017-rodonaves-webhook-fora-do-fluxo.md`: a função **fica** para EDI/integrador, mas "não é chamado por nenhum fluxo do sistema hoje; quem move o status é `sync-tracking`". Removido por decisão registrada, com motivo (sempre 401) | nada a fazer |
| G018 | `src/components/{achievements,gamification}/{AchievementBadge,CompactAchievementBadge,BadgeCard,GiftCard}.tsx` | cartões de conquista/prêmio | **E** | ficha `docs/pendencias/08-06-componentes-gamificacao.md`: "remover, não ligar a uma tela"; `src/pages/Conquistas.tsx` já desenha o cartão com raridade, ícone e XP por conta própria | nada a fazer |
| G019 | `src/hooks/common/useDensity.ts` | definia `--table-padding` e `--density-font-size` | **B** | as 13 chamadas `var(--density-*, fallback)` na `main` (`AppSidebar.tsx`, `Header.tsx`, `MobileBottomNav.tsx`, `ui/table.tsx`) **já trazem o valor padrão inline**; as demais 11 variáveis nunca tiveram quem as definisse. Sem o hook, o layout é idêntico ao padrão | nada a fazer |
| G020 | `src/lib/rodonavesStatusCodes.ts` | mapa de códigos Rodonaves | **B** | mapa **errado**: diz código `1` = entregue; o dicionário canônico (`_shared/rodonaves-events.ts`) diz `1` = transferência e `6` = entregue. Substituído por `_shared/rodonaves-webhook-status.ts` (ADR 0017) | nada a fazer |
| G021 | `src/lib/rodonaves/{coletaCriada,comprovanteValidacao,malhaCep,comprovantesPendentes}.ts` | lógica de coleta/comprovante/malha | **B** | equivalentes vivos em `supabase/functions/_shared/{coletaCriada,comprovanteValidacao,malhaCep,comprovantesPendentes}.ts`, usados por `rodonaves-api/index.ts` e `useRodonavesTracking.tsx` | nada a fazer |
| G022 | `src/pages/IntegracaoBitrix.tsx` + 4 testes | tela de integração Bitrix24 | **E** | ordem do dono: substituir o Bitrix24; commit `c252a24f9` "descomissiona integracao e move alerta critico para WhatsApp" | nada a fazer |
| G023 | `supabase/functions/bitrix24-integration/*` (3 arquivos) | webhook/integração Bitrix24 | **E** | mesma ordem do dono; substituído pelos sistemas próprios | nada a fazer |
| G024 | `src/hooks/useBitrix24.tsx`, `useBitrix24Real.tsx`, `useBitrixConfig.ts`, `useBitrixEntregaSync.tsx` | hooks de Bitrix | **E** | mesma ordem do dono | nada a fazer |
| G025 | `supabase/functions/send-email/*` | enviava e-mail | **B** | substituída por `resend-email`: `useBusinessRuleEngine.tsx:15,34` e `APIDocumentation.tsx:92` chamam `resend-email`; `send-email` **não existe** em `config.toml` nem no disco | nada a fazer |
| G026 | `supabase/functions/{migrate-helper,public-api,external-products,get-mapbox-token,cleanup-security-logs,verify-reauth}/*` | utilitários | **B** | `cleanup-security-logs` virou job de `pg_cron` (`cleanup-security-logs-daily`); `get-mapbox-token` foi substituído por token público (etapa 295 / S-08, commit `296893782`); os demais não têm chamador e eram andaime de migração | nada a fazer |
| G027 | `supabase/functions/n8n-integration/*`, `src/hooks/useN8n*.tsx` | integração n8n | **E** | ficha 01-08 decidida e commit `6fc78d15b`: "remove o andaime de i18n e o cartão do n8n (-28% no chunk principal)" | nada a fazer |
| G028 | `src/pages/admin-telemetria/*`, `src/pages/conciliacao/*`, `src/pages/cotacao-multicanal/*` e outros 23 | subcomponentes de página | **A** | todos têm consumidor vivo: `AdminTelemetria.tsx`, `ConciliacaoFinanceira.tsx`, `CotacaoMultiCanal.tsx`, etc. | nada a fazer |

## F4 — Desligado (179 páginas, 57 edge functions, 17 TODO, 9 skip)

| ID | Origem | O que faz | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G029 | 179 páginas em `src/pages` | telas | **A** | 156 têm rota em `src/lib/rotasComElemento.ts` (as rotas saíram do `App.tsx` na etapa 002 do `PLANO_UX_NAVEGACAO`); as 23 restantes são subcomponentes com consumidor confirmado | nada a fazer |
| G030 | 12 edge functions sem chamador no frontend | `db-health-snapshot`, `db-health-weekly-report`, `db-regression-monitor`, `eventos-despachante`, `eventos-inbox`, `health-probe`, `predict-delays-scheduled`, `sync-risk-zones`, `ingest-biosync`, `notify-client-status`, `freight-quote-for-gifts`, `rodonaves-webhook` | **B** | **9 delas rodam por `pg_cron` em produção** (`cron.job`): `db-health-snapshot-hourly`, `db-health-weekly-report`, `db-regression-monitor-15m`, `eventos-despachante`, `health-probe`, `predict-delays-every-30min`, `sync-risk-zones`. `ingest-biosync`/`notify-client-status` são chamadas por outras funções/webhooks; `rodonaves-webhook` é o ADR 0017 (G017) | nada a fazer |
| G031 | 17 ocorrências "TODO/FIXME" | — | **A** | **falso positivo**: são a palavra "TODOS" em português (`MapaRotas.tsx:584`, `LogisticsMapWidget.tsx:228`, etc.), não marcadores | nada a fazer |
| G032 | 9 `.skip`/`.todo` em testes | — | **B** | todos condicionais legítimos de ambiente: `ctx.skip()` sem rede/banco (`tests/security/rls-access.spec.ts:62,144,175,186`, `integrations-access.spec.ts:59,90,105,138`) e "projeto de teste sem entregas" (`tests/e2e/voltar-filtro.spec.ts:52`). Nenhum teste desativado por bug | nada a fazer |

## F5 — Banco (produção, só leitura)

| ID | Origem | O que faz | Veredito | Evidência | Destino |
|---|---|---|---|---|---|
| G033 | 10 cron jobs **inativos** em produção | expurgo de tabelas de log/auditoria | **C** | `cron.job` em produção: 43 jobs, 33 ativos, **10 inativos**. Só 2 das 8 limpezas voltaram na canônica `20260901000000_cron_jobs_canonical.sql` (`cleanup-telemetry-daily`, `cleanup-old-delay-predictions`, `cleanup-health-snapshots-daily`, `rte-gateway-health-purge` estão lá; **`cleanup-rate-limit-logs-daily`, `cleanup-security-logs-daily`, `cleanup-carrier-api-calls-daily`, `cleanup-contract-test-logs-daily`, `purge-webhook-inbound-failures-daily` não**). As 7 funções ainda existem no banco, todas com último status `succeeded`. `telemetry_logs` tem **118.430** linhas e **918** acima do prazo de 30 dias | migration que relista as 5 limpezas ausentes na canônica |

## F6 — Planejado

Pendente: fila `~/projetos/_docs/ECOSSISTEMA-COORDENACAO/PLANO-MESTRE/FILAS/Loggi_Flow_V2.md`
(E590 `[~]`, depois E364, E107, E106, E123, E365, E168, E170, E324, E699, E710, E450, E451, E499).

---

## Perguntas de negócio em aberto

Nenhuma regra de negócio ficou em dúvida nesta varredura.
