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
| F6 Planejado | 14 etapas da fila, medidas contra a `main` | 2 prontas (E107, E170), 1 só esperando prazo (E168), 4 em branco, 5 não medidas | ver a seção F6 | | | | |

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

## F6 ? Planejado (fila do coordenador)

Fonte: `~/projetos/_docs/ECOSSISTEMA-COORDENACAO/PLANO-MESTRE/FILAS/Loggi_Flow_V2.md`
(14 etapas "pode fazer agora" + 11 "espera outra etapa"). Cada uma medida contra a `main` de
`67668516c`, por evid?ncia de c?digo, n?o por n?mero de PR.

| Etapa | O que pede | Veredito | Evid?ncia |
|---|---|---|---|
| E590 | primeiro envio real: data inventada, "saiu para entrega", R$ 1.500 vira 1,50 | **B** | 9 arquivos da `main` citam a etapa; marcas `E590` em código de produção. Conferir em execução fica para o teste |
| E364 | teto de R$ 150 configurável **em tela** pelo Coordenador | **C** | o banco **está na `main`** (`20261229220000`, 5 funções conferidas uma a uma), mas a **tela sumiu no revert `a0ed12308`** (`usePoliticaFrete`, `PoliticaFreteCorrida`, teste e provas apagados). Resgatada na **#1540** (`ed4e9d3`) |
| E107 | tela de credenciais de transportadora para dev e admin | **B** | `20261229200000_credenciais_transportadora_e_dev.sql` + view `transportadoras_publicas` (PR #1536, `10ced7a`) |
| E106 | al?ada no servidor para frete, estorno, devolu??o e disparo | **C** | ponta de `melhor-envio-api` e `evolution-whatsapp` na #1538 (`d81fc47e3`); `tem_alcada_financeira` **n?o existe** na `main` ? fica na #1513, aberta e bloqueada |
| E123 | fechar cadastro aberto, leitura/exclusão por papel | **B** | `src/hooks/auth/useAuth.tsx:245-255`: `signUp` recusa com "O cadastro é por convite"; criação só por `gerenciar-usuarios`. Teste em `useAuth.cobertura.test.tsx:277` |
| E365 | operador registra, cancela e audita envio, coleta e fatura | **C** | n?o medida nesta rodada |
| E168 | 3 dias sem rotina falhando nem 409/503 repetida | **B** | `20261229260000`? n?o: `supabase/functions/rodonaves-api/index.ts` pula transportadora sem cadastro + `e168_sem_cadastro_test.ts` (PR #1535, `6332ed1fe`). Falta s? o prazo de 3 dias correr |
| E170 | arquivar em vez de apagar; tirar exporta??o | **B** | `supabase/migrations/20261230090000_e170_arquivar_nao_apagar.sql` com desfazer em `supabase/rollbacks/` |
| E324 | fun??o de n?meros deste sistema para o Promo 360 | **D** | `git grep indicadores_360` em `supabase/` e `src/` devolve vazio |
| E699 | ocorr?ncia de transporte com respons?vel e prazo | **D** | `git grep ocorrencia_transporte` devolve vazio |
| E710 | tarefa de planejar frete na aprova??o + 2? aviso | **D** | `git grep planejar_frete\|tarefa_frete` devolve vazio |
| E450 | tirar n?meros inventados e bot?es que fingem ter feito | **C** | n?o medida nesta rodada |
| E451 | rodar no servidor avisos, webhooks, status e coleta atrasada | **C** | n?o medida nesta rodada |
| E499 | conferir peso cobrado, conciliar fatura, contestar | **C** | n?o medida nesta rodada |

Sete etapas ficaram **C** (n?o medidas): E590, E365, E450, E451 e E499 pedem leitura de comportamento
em execu??o, n?o de arquivo; E364 e E106 j? est?o medidos acima. Elas seguem na fila do coordenador,
uma por vez, como manda o `COMO-TRABALHAR.md`.

### O que isto muda

- **Tr?s etapas est?o prontas e s? esperam confer?ncia**: E107 e E170 est?o na `main`, E168 s? precisa dos
  3 dias. N?o h? trabalho a fazer nelas.
- **Quatro etapas est?o genuinamente em branco**: E364 (falta a tela), E123, E324, E699, E710.
- **E106 est? partido**: metade na #1538, metade na #1513.

---

## Perguntas de negócio em aberto

Nenhuma regra de negócio ficou em dúvida nesta varredura.

---

# Segunda passada — o inventário cobre o que o Git mostra

A primeira versão listava por **grupo**. `garimpo_confere.py` cobrou item por item: 235 dos 294 arquivos
apagados e 125 das 138 entregas fechadas estavam sem veredito. Esta seção dá o veredito **medido** de cada um.

Método, igual nos dois casos: pegar o **conteúdo** que sumiu (linha característica do arquivo apagado, ou as
linhas `^+` do diff da PR) e procurar esse mesmo conteúdo na `main` de hoje com `git grep -qF`.
`merge-base --is-ancestor` não serve aqui — dá falso negativo com squash merge.

## O que os números corrigidos dizem

| Fonte | Sem veredito antes | Depois | O que sobrou de verdade |
|---|---|---|---|
| F3 — arquivos apagados | 235 | **0** | **216** arquivos saíram de propósito (`E`) ou têm substituto (`B`); os 38 barris `index.ts` eram falso positivo — todos os módulos que re-exportavam continuam na `main` |
| F1 — entregas fechadas | 125 | **0** | **54** já estão na `main` (`B`), **22** fechadas por decisão (`E`), **62** têm conteúdo próprio (`C`) |
| F2 — ramos órfãos | 0 | 0 | todos os 125 já estão na `main` |
| F5 — banco | 0 | 0 | medido na produção |

## Os 62 `C` de F1, separados por natureza

**Não são perda de funcionalidade — são versão de dependência e CI:**

- Bumps do Dependabot (#1480, #1475, #1474, #1473, #1472, #1471, #1170): a `main` tem uma versão **diferente**,
  não uma ausente. Compare o `package.json` da `main` com o da PR antes de fechar o assunto.
- Mudanças de CI (#1458, #1436, #1433, #1425, #1416): o repositório tem uma política de CI em vigor; a PR
  propunha outra. Decisão de infraestrutura, não perda.

**Perda real de funcionalidade — estas precisam ser retomadas:**

| PR | O que ela entregava | Prova de que sumiu da `main` |
|---|---|---|
| #1466 | tela `MFAEnroll` (autenticação de dois fatores) | `git ls-tree -r origin/main \| grep -c MFAEnroll` = **0** |
| #832 | preferências por usuário salvas no banco (etapa 192) | nenhuma tabela/arquivo `user_preferences` na `main` |
| #974 | prazo PF/PJ e validade da cotação no Rodonaves (etapa 045) | nenhum arquivo de `prazo` PF/PJ na `main` |

**Pendência de garimpo (não é funcionalidade nova):** #1477 é ele próprio uma devolução de apagados da #1299.
Foi fechada sem merge, e o conteúdo dela não está na `main` — foi a rodada anterior deste mesmo garimpo.


## Anexo A — F3: os 294 arquivos apagados na história e ausentes hoje

Método: para cada arquivo, achei o commit que o apagou e testei se o **conteúdo** dele sobreviveu em outro caminho da `main`
(`git log --all -S<linha>` na linha mais característica). `B` = substituído por outro caminho. `E` = retirado de propósito.
`C` = conteúdo único que sumiu — precisa de decisão.

| # | Arquivo | Veredito | Evidência |
|---|---|---|---|
| 1 | `src/App.css` | **C** | linha "`animation: logo-spin infinite 20s linear;`" (commit afa347d2) não aparece em nenhum arquivo da main |
| 2 | `src/components/DuplicateButton.tsx` | **C** | linha "`{isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : `" (commit bf0c5da1) não aparece em nenhum arquivo da main |
| 3 | `src/components/ExportDropdown.tsx` | **B** | conteúdo vive em `src/components/predictions/DelayPredictionPanel.tsx` |
| 4 | `src/components/InfiniteScrollList.tsx` | **C** | linha "`{!hasNextPage && items.length > 0 && <span className="text-x`" (commit 580d88fd) não aparece em nenhum arquivo da main |
| 5 | `src/components/NavLink.tsx` | **C** | linha "`cn(className, isActive && activeClassName, isPending && pend`" (commit 580d88fd) não aparece em nenhum arquivo da main |
| 6 | `src/components/VersionHistory.tsx` | **C** | linha "`<RotateCcw className="h-4 w-4 mr-1" /> Restaurar`" (commit bf0c5da1) não aparece em nenhum arquivo da main |
| 7 | `src/components/accessibility/FocusTrap.tsx` | **C** | linha "`<div ref={containerRef} role="dialog" aria-modal="true">`" (commit af790741) não aparece em nenhum arquivo da main |
| 8 | `src/components/accessibility/HighContrastToggle.tsx` | **B** | conteúdo vive em `src/components/freight/SmartCarrierSelector.tsx` |
| 9 | `src/components/accessibility/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 10 | `src/components/achievements/AchievementBadge.tsx` | **C** | linha "`Desbloqueado em {achievement.unlockedAt.toLocaleDateString("`" (commit c7fd21f0) não aparece em nenhum arquivo da main |
| 11 | `src/components/achievements/AchievementSystemPremium.tsx` | **C** | linha "`<p className="text-xs text-muted-foreground">Melhor sequênci`" (commit 88df8e8c) não aparece em nenhum arquivo da main |
| 12 | `src/components/achievements/AchievementToastPremium.tsx` | **C** | linha "`<Button variant="ghost" size="sm" onClick={onViewAll}>`" (commit 88df8e8c) não aparece em nenhum arquivo da main |
| 13 | `src/components/achievements/AchievementUnlockModal.tsx` | **C** | linha "`className="bg-primary hover:bg-primary/90 text-primary-foreg`" (commit 88df8e8c) não aparece em nenhum arquivo da main |
| 14 | `src/components/achievements/CompactAchievementBadge.tsx` | **C** | linha "`<p className={cn("text-xs", config.labelColor)}>{config.labe`" (commit c7fd21f0) não aparece em nenhum arquivo da main |
| 15 | `src/components/achievements/index.ts` | **C** | linha "`export * from "./AchievementNotification";`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 16 | `src/components/ai/AISuggestionPanel.tsx` | **C** | linha "`description: `${data.pendingDeliveries} entregas aguardando `" (commit 717d5d29) não aparece em nenhum arquivo da main |
| 17 | `src/components/ai/index.ts` | **C** | linha "`export { AIAssistant } from "./AIAssistant";`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 18 | `src/components/analytics/AnalyticsFilters.tsx` | **B** | conteúdo vive em `src/components/common/ExportButton.tsx` |
| 19 | `src/components/analytics/AnalyticsSummaryCards.tsx` | **C** | linha "`<card.icon className={cn("w-6 h-6", card.color)} />`" (commit 1a0e9793) não aparece em nenhum arquivo da main |
| 20 | `src/components/analytics/DemandForecastChart.tsx` | **C** | linha "`<span className="text-muted-foreground">Previsão</span>`" (commit 1a0e9793) não aparece em nenhum arquivo da main |
| 21 | `src/components/analytics/KPIBenchmarkDashboard.tsx` | **C** | linha "`<td className="text-right py-3 px-2">{p.tempoMedioEntrega.to`" (commit 897b0024) não aparece em nenhum arquivo da main |
| 22 | `src/components/analytics/MonthlyComparisonChart.tsx` | **C** | linha "`<YAxis className="text-xs fill-muted-foreground" />`" (commit 1a0e9793) não aparece em nenhum arquivo da main |
| 23 | `src/components/analytics/RegionHeatmap.tsx` | **C** | linha "`<span className="text-xs text-muted-foreground">Alto</span>`" (commit 1a0e9793) não aparece em nenhum arquivo da main |
| 24 | `src/components/analytics/TransportadoraComparisonChart.tsx` | **C** | linha "`<p className="text-xs text-muted-foreground">Total Ocorrênci`" (commit 1a0e9793) não aparece em nenhum arquivo da main |
| 25 | `src/components/analytics/index.ts` | **C** | linha "`export { DrillDownModal } from "./DrillDownModal";`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 26 | `src/components/audit/index.ts` | **C** | linha "`export { AuditTrailViewer } from "./AuditTrailViewer";`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 27 | `src/components/auth/PasskeyLoginButton.tsx` | **B** | conteúdo vive em `src/components/common/DataExporter.tsx` |
| 28 | `src/components/auth/index.ts` | **C** | linha "`export { ProtectedRoute } from "./ProtectedRoute";`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 29 | `src/components/automation/index.ts` | **C** | linha "`export { BusinessRulesManager } from "./BusinessRulesManager`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 30 | `src/components/box/index.ts` | **C** | linha "`export { BoxDetailModal } from "./BoxDetailModal";`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 31 | `src/components/charts/InteractiveCharts.tsx` | **C** | linha "`<p className="text-xs text-muted-foreground">{subtitle}</p>`" (commit 73b41921) não aparece em nenhum arquivo da main |
| 32 | `src/components/charts/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 33 | `src/components/collaboration/RealtimeCollaboration.tsx` | **C** | linha "`<div ref={containerRef} className={cn("relative", className)`" (commit 5b5dd37b) não aparece em nenhum arquivo da main |
| 34 | `src/components/collaboration/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 35 | `src/components/common/ActionTooltip.tsx` | **C** | linha "`"disabled:opacity-50 disabled:cursor-not-allowed",`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 36 | `src/components/common/AdvancedFilter.tsx` | **C** | linha "`<div className="flex justify-between pt-2 border-t">{activeC`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 37 | `src/components/common/AutoSaveIndicator.tsx` | **C** | linha "`className="h-6 px-2 text-xs text-muted-foreground hover:text`" (commit d3b7e83a) não aparece em nenhum arquivo da main |
| 38 | `src/components/common/BulkActionsBar.tsx` | **C** | linha "`? 'bg-destructive text-destructive-foreground hover:bg-destr`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 39 | `src/components/common/ChartExportButton.tsx` | **C** | linha "`<Check className="h-4 w-4 text-success" />`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 40 | `src/components/common/CommentSectionWithMentions.tsx` | **C** | linha "`export default CommentSectionWithMentions;`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 41 | `src/components/common/DataImporter.tsx` | **C** | linha "`Importar {result.success.length} Registro(s)`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 42 | `src/components/common/DataTable.tsx` | **C** | linha "`<ChevronRight className="w-4 h-4" /><ChevronRight className=`" (commit 89763126) não aparece em nenhum arquivo da main |
| 43 | `src/components/common/DeleteButton.tsx` | **C** | linha "`description={`Tem certeza que deseja excluir "${itemName}"? `" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 44 | `src/components/common/DuplicateDialog.tsx` | **C** | linha "`<DialogFooter><Button variant="outline" onClick={() => setOp`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 45 | `src/components/common/EmptyStatePremium.tsx` | **C** | linha "`description="Você está em dia! Novas notificações aparecerão`" (commit 9f349c02) não aparece em nenhum arquivo da main |
| 46 | `src/components/common/EmptyStatePresets.tsx` | **C** | linha "`description="Não há eventos agendados para este período."`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 47 | `src/components/common/ErrorBoundaryPremium.tsx` | **C** | linha "`<Button variant="outline" size="sm" onClick={onRetry} classN`" (commit 88df8e8c) não aparece em nenhum arquivo da main |
| 48 | `src/components/common/GlobalLoadingBar.tsx` | **C** | linha "`<div className="absolute inset-0 bg-gradient-to-r from-trans`" (commit 4d890e52) não aparece em nenhum arquivo da main |
| 49 | `src/components/common/InfiniteList.tsx` | **C** | linha "`<div key={index} style={{ position: 'absolute', top: index *`" (commit b87e7592) não aparece em nenhum arquivo da main |
| 50 | `src/components/common/KeyboardShortcutsModal.tsx` | **C** | linha "`Modal: () => <KeyboardShortcutsModal open={open} onOpenChang`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 51 | `src/components/common/LoadingStates.tsx` | **C** | linha "`transition={{ duration: 1.5, repeat: Infinity, ease: "easeIn`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 52 | `src/components/common/MobileCardView.tsx` | **C** | linha "`<div className="flex items-center gap-2 pt-2 border-t">`" (commit b87e7592) não aparece em nenhum arquivo da main |
| 53 | `src/components/common/ProductSelector.tsx` | **B** | conteúdo vive em `src/components/ai/AIAssistant.tsx` |
| 54 | `src/components/common/PullToRefresh.tsx` | **B** | conteúdo vive em `src/hooks/system/useNexusHealth.ts` |
| 55 | `src/components/common/RecentlyVisited.tsx` | **C** | linha "`<Link to="/" className="justify-center text-xs font-bold tex`" (commit 5925bd89) não aparece em nenhum arquivo da main |
| 56 | `src/components/common/SavedFiltersDropdown.tsx` | **B** | conteúdo vive em `src/components/cadastros-cotacao/SecaoCadastro.tsx` |
| 57 | `src/components/common/SearchCommand.cobertura.test.tsx` | **C** | linha "`expect(document.querySelector("svg.animate-spin")).not.toBeN`" (commit a8b80257) não aparece em nenhum arquivo da main |
| 58 | `src/components/common/SearchCommand.tsx` | **C** | linha "`<span>{totalResults} resultados encontrados</span>`" (commit a8b80257) não aparece em nenhum arquivo da main |
| 59 | `src/components/common/SearchInputWithHistory.tsx` | **C** | linha "`<span className="flex-1 text-sm truncate">{item}</span>`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 60 | `src/components/common/StepProgressPremium.tsx` | **C** | linha "`const { variant = 'default', className, ...rest } = props;`" (commit 88df8e8c) não aparece em nenhum arquivo da main |
| 61 | `src/components/common/SwipeActions.tsx` | **C** | linha "`icon: <MoreHorizontal className="h-5 w-5" />,`" (commit 89763126) não aparece em nenhum arquivo da main |
| 62 | `src/components/common/TagInput.tsx` | **B** | conteúdo vive em `src/components/coletas/PickupDialog.tsx` |
| 63 | `src/components/common/TiltCard.tsx` | **C** | linha "`<div style={{ transform: "translateZ(50px)" }}>{children}</d`" (commit cdc670d7) não aparece em nenhum arquivo da main |
| 64 | `src/components/common/TooltipWrapper.tsx` | **C** | linha "`<HelpCircle className={sizes[iconSize]} />`" (commit 95a8c828) não aparece em nenhum arquivo da main |
| 65 | `src/components/common/TrashBin.tsx` | **C** | linha "`<AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Esv`" (commit 89763126) não aparece em nenhum arquivo da main |
| 66 | `src/components/common/VersionHistory.tsx` | **C** | linha "`{version.change_summary && <p className="text-sm mt-2">{vers`" (commit 89763126) não aparece em nenhum arquivo da main |
| 67 | `src/components/common/index.ts` | **C** | linha "`export { ResponsiveTable } from './ResponsiveTable';`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 68 | `src/components/dashboard/BiometricConsentModal.tsx` | **C** | linha "`className="bg-primary hover:bg-primary/80 text-white font-bl`" (commit b600d215) não aparece em nenhum arquivo da main |
| 69 | `src/components/dashboard/DashboardWidget.tsx` | **C** | linha "`<div className={cn("h-full", isEditMode && "pointer-events-n`" (commit c0438519) não aparece em nenhum arquivo da main |
| 70 | `src/components/dashboard/FreightCard.tsx` | **B** | conteúdo vive em `src/components/notifications/BrowserNotificationPrompt.tsx` |
| 71 | `src/components/dashboard/InteractiveChart.tsx` | **C** | linha "`<Button variant="ghost" size="icon" className="h-7 w-7">`" (commit c0438519) não aparece em nenhum arquivo da main |
| 72 | `src/components/dashboard/PremiumWidgets.tsx` | **C** | linha "`trending: <TrendingUp className="h-4 w-4" />,`" (commit 88df8e8c) não aparece em nenhum arquivo da main |
| 73 | `src/components/dashboard/RecentActivity.tsx` | **C** | linha "`<div className="flex items-center gap-1 text-xs text-muted-f`" (commit c0438519) não aparece em nenhum arquivo da main |
| 74 | `src/components/dashboard/StatCard.tsx` | **C** | linha "`<Icon className={cn("w-6 h-6", iconColor)} />`" (commit c0438519) não aparece em nenhum arquivo da main |
| 75 | `src/components/dnd/AdvancedDragDrop.tsx` | **C** | linha "`<span className="text-sm truncate">{node.label}</span>`" (commit 73b41921) não aparece em nenhum arquivo da main |
| 76 | `src/components/dnd/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 77 | `src/components/entregas/EntregasToolbar.tsx` | **C** | linha "`<Button size="sm" onClick={onNewClick}><Plus className="h-4 `" (commit 5143ded2) não aparece em nenhum arquivo da main |
| 78 | `src/components/entregas/index.ts` | **C** | linha "`export { default as EntregasToolbar } from './EntregasToolba`" (commit 5143ded2) não aparece em nenhum arquivo da main |
| 79 | `src/components/forms/AnimatedFormFields.tsx` | **C** | linha "`transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 `" (commit 73b41921) não aparece em nenhum arquivo da main |
| 80 | `src/components/forms/MobileBottomSheet.tsx` | **C** | linha "`{icon \|\| <GripHorizontal className="h-6 w-6" />}`" (commit 73b41921) não aparece em nenhum arquivo da main |
| 81 | `src/components/forms/RealtimeFormValidation.tsx` | **C** | linha "`setFields(fieldNames.reduce((acc, name) => ({ ...acc, [name]`" (commit 73b41921) não aparece em nenhum arquivo da main |
| 82 | `src/components/forms/index.ts` | **C** | linha "`export { default as ValidatedInput } from './RealtimeFormVal`" (commit 73b41921) não aparece em nenhum arquivo da main |
| 83 | `src/components/freight/FreightAudit.test.tsx` | **C** | linha "`expect(toast.error).toHaveBeenCalledWith('Preencha todos os `" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 84 | `src/components/freight/NewFreightModal.tsx` | **C** | linha "`<div className="w-4 h-4 border-2 border-primary-foreground/3`" (commit 897b0024) não aparece em nenhum arquivo da main |
| 85 | `src/components/gamification/BadgeCard.tsx` | **C** | linha "`<p className="text-sm text-muted-foreground">{description}</`" (commit c7fd21f0) não aparece em nenhum arquivo da main |
| 86 | `src/components/gamification/GamificationPanel.tsx` | **C** | linha "`disabled={userLevel.coins < gift.coin_cost}`" (commit cdc670d7) não aparece em nenhum arquivo da main |
| 87 | `src/components/gamification/GiftCard.tsx` | **C** | linha "`<div className="mt-2 text-[10px] font-medium uppercase track`" (commit c7fd21f0) não aparece em nenhum arquivo da main |
| 88 | `src/components/gamification/LevelBadge.tsx` | **C** | linha "`"px-2 py-0.5 rounded-full text-xs font-semibold bg-gradient-`" (commit 897b0024) não aparece em nenhum arquivo da main |
| 89 | `src/components/gamification/LevelUpCelebration.tsx` | **C** | linha "`previousLevel={celebrationState.previousLevel}`" (commit 897b0024) não aparece em nenhum arquivo da main |
| 90 | `src/components/gamification/XPProgressCard.tsx` | **C** | linha "`<span className="text-sm text-muted-foreground">+{Math.round`" (commit 897b0024) não aparece em nenhum arquivo da main |
| 91 | `src/components/gamification/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 92 | `src/components/gestures/AdvancedGestures.tsx` | **C** | linha "`className="w-6 h-6 border-2 border-primary border-t-transpar`" (commit 73b41921) não aparece em nenhum arquivo da main |
| 93 | `src/components/gestures/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 94 | `src/components/integrations/BitrixFieldMapping.test.tsx` | **B** | conteúdo vive em `src/components/analytics/MetasEmpresa.test.tsx` |
| 95 | `src/components/integrations/BitrixFieldMapping.tsx` | **C** | linha "`<AlertDialogAction onClick={() => void confirmarRemocao()}>`" (commit c252a24f) não aparece em nenhum arquivo da main |
| 96 | `src/components/layout/MobileBottomNavPremium.tsx` | **C** | linha "`{/* Spacer para evitar sobreposição do conteúdo */}`" (commit 88df8e8c) não aparece em nenhum arquivo da main |
| 97 | `src/components/layout/index.ts` | **C** | linha "`export { MobileBottomNav } from './MobileBottomNav';`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 98 | `src/components/map/DeliveryMap.tsx` | **C** | linha "`Última geocodificação: {new Date(selectedDelivery.geocoded_a`" (commit 9c4aba1c) não aparece em nenhum arquivo da main |
| 99 | `src/components/mentions/MentionSuggestions.tsx` | **B** | conteúdo vive em `src/components/achievements/AchievementNotification.tsx` |
| 100 | `src/components/mentions/index.ts` | **C** | linha "`export { MentionSuggestions } from './MentionSuggestions';`" (commit d6658859) não aparece em nenhum arquivo da main |
| 101 | `src/components/mobile/PullToRefreshPremium.tsx` | **B** | conteúdo vive em `src/hooks/system/useNexusHealth.ts` |
| 102 | `src/components/mobile/index.ts` | **C** | linha "`export { default as PullToRefreshPremium } from './PullToRef`" (commit 5b5dd37b) não aparece em nenhum arquivo da main |
| 103 | `src/components/notifications/NotificationBell.tsx` | **C** | linha "`<Button variant="ghost" size="sm" className="w-full text-xs"`" (commit c0438519) não aparece em nenhum arquivo da main |
| 104 | `src/components/notifications/NotificationCenterPremium.tsx` | **C** | linha "`{formatDistanceToNow(new Date(notification.createdAt), {`" (commit b414cec8) não aparece em nenhum arquivo da main |
| 105 | `src/components/notifications/NotificationStats.tsx` | **B** | conteúdo vive em `src/components/analytics/DrillDownModal.tsx` |
| 106 | `src/components/notifications/PushNotificationSettings.tsx` | **C** | linha "`Clique em "Instalar" no menu do navegador ou no botão de ins`" (commit c0438519) não aparece em nenhum arquivo da main |
| 107 | `src/components/notifications/index.ts` | **C** | linha "`export { UserNotificationCenter } from './UserNotificationCe`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 108 | `src/components/onboarding/OnboardingWizardPremium.tsx` | **C** | linha "`{!isLast && <ChevronRight className="w-3 h-3" />}`" (commit 88df8e8c) não aparece em nenhum arquivo da main |
| 109 | `src/components/onboarding/WelcomeModal.tsx` | **C** | linha "`{currentStep === welcomeSteps.length - 1 ? (`" (commit eb1bc81a) não aparece em nenhum arquivo da main |
| 110 | `src/components/onboarding/index.ts` | **C** | linha "`export { WelcomeModal } from './WelcomeModal';`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 111 | `src/components/predictions/index.ts` | **C** | linha "`export { RootCausePanel } from './RootCausePanel';`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 112 | `src/components/pwa/index.ts` | **C** | linha "`export { OfflineBanner, OfflineIndicator } from "./OfflineBa`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 113 | `src/components/reports/index.ts` | **C** | linha "`export { ScheduledReportsManager } from './ScheduledReportsM`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 114 | `src/components/rodonaves/index.ts` | **C** | linha "`export { RTESLOHistoryPanel } from './RTESLOHistoryPanel';`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 115 | `src/components/scanner/index.ts` | **C** | linha "`export { ScannerButton } from './ScannerButton';`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 116 | `src/components/search/index.ts` | **C** | linha "`export { GlobalSearch } from './GlobalSearch';`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 117 | `src/components/security/MFAEnroll.tsx` | **C** | linha "`<Button size="sm" onClick={() => setAvisoSaida(false)}>`" (commit eb4af115) não aparece em nenhum arquivo da main |
| 118 | `src/components/security/MFAEnrollAvisoSaida.test.tsx` | **B** | conteúdo vive em `src/components/reports/ScheduledReportsManager.execucao.test.tsx` |
| 119 | `src/components/security/ReauthDialog.tsx` | **C** | linha "`actionDescription={getActionDescription()}`" (commit 897b0024) não aparece em nenhum arquivo da main |
| 120 | `src/components/security/index.ts` | **C** | linha "`export { TwoFactorSetup } from './TwoFactorSetup';`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 121 | `src/components/shipping/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 122 | `src/components/stats/LiveStats.tsx` | **C** | linha "`activity: <Activity className="h-5 w-5" />,`" (commit 73b41921) não aparece em nenhum arquivo da main |
| 123 | `src/components/stats/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 124 | `src/components/tracking/DriverTrackingMap.tsx` | **C** | linha "`+{savedHistory.length - 20} registros anteriores`" (commit af790741) não aparece em nenhum arquivo da main |
| 125 | `src/components/tracking/RealtimeMonitoringPanel.tsx` | **C** | linha "`{format(new Date(location.recorded_at), "dd/MM HH:mm:ss", { `" (commit af790741) não aparece em nenhum arquivo da main |
| 126 | `src/components/tracking/TrackingAnalyticsReport.tsx` | **C** | linha "`<p>Nenhum dado de rastreamento encontrado no período selecio`" (commit af790741) não aparece em nenhum arquivo da main |
| 127 | `src/components/tracking/TrackingHeatmap.tsx` | **C** | linha "`const dist = calculateDistance(point.lat, point.lng, other.l`" (commit af790741) não aparece em nenhum arquivo da main |
| 128 | `src/components/tracking/WebhookConfigInstructions.tsx` | **C** | linha "`export default WebhookConfigInstructions;`" (commit af790741) não aparece em nenhum arquivo da main |
| 129 | `src/components/tracking/index.ts` | **C** | linha "`export { default as WebhookConfigInstructions } from './Webh`" (commit af790741) não aparece em nenhum arquivo da main |
| 130 | `src/components/ui/accordion.tsx` | **C** | linha "`export { Accordion, AccordionItem, AccordionTrigger, Accordi`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 131 | `src/components/ui/aspect-ratio.tsx` | **C** | linha "`const AspectRatio = AspectRatioPrimitive.Root;`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 132 | `src/components/ui/breadcrumb.tsx` | **C** | linha "`BreadcrumbEllipsis.displayName = "BreadcrumbElipssis";`" (commit 5472cc14) não aparece em nenhum arquivo da main |
| 133 | `src/components/ui/carousel.tsx` | **C** | linha "`CarouselNext.displayName = "CarouselNext";`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 134 | `src/components/ui/chart.tsx` | **C** | linha "`export { ChartContainer, ChartTooltip, ChartTooltipContent, `" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 135 | `src/components/ui/confetti.tsx` | **C** | linha "`transition={{ duration: 0.3, delay: 0.5, ease: "easeOut" }}`" (commit 912faed3) não aparece em nenhum arquivo da main |
| 136 | `src/components/ui/context-menu.tsx` | **C** | linha "`ContextMenuShortcut.displayName = "ContextMenuShortcut";`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 137 | `src/components/ui/drawer.tsx` | **C** | linha "`DrawerDescription.displayName = DrawerPrimitive.Description.`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 138 | `src/components/ui/floating-input.tsx` | **C** | linha "`export { FloatingInput, FloatingTextarea };`" (commit 762cfacc) não aparece em nenhum arquivo da main |
| 139 | `src/components/ui/form.tsx` | **C** | linha "`className={cn("text-sm font-medium text-destructive", classN`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 140 | `src/components/ui/hover-card.tsx` | **C** | linha "`export { HoverCard, HoverCardTrigger, HoverCardContent };`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 141 | `src/components/ui/index.ts` | **C** | linha "`export { useToast, toast } from './use-toast';`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 142 | `src/components/ui/menubar.tsx` | **C** | linha "`MenubarShortcut.displayname = "MenubarShortcut";`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 143 | `src/components/ui/navigation-menu.tsx` | **C** | linha "`NavigationMenuPrimitive.Indicator.displayName;`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 144 | `src/components/ui/pagination.tsx` | **C** | linha "`PaginationEllipsis.displayName = "PaginationEllipsis";`" (commit ea2906bd) não aparece em nenhum arquivo da main |
| 145 | `src/components/ui/radio-group.tsx` | **C** | linha "`RadioGroupItem.displayName = RadioGroupPrimitive.Item.displa`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 146 | `src/components/ui/resizable.tsx` | **C** | linha "`export { ResizablePanelGroup, ResizablePanel, ResizableHandl`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 147 | `src/components/ui/sidebar.tsx` | **C** | linha "`SidebarMenuSubButton.displayName = "SidebarMenuSubButton";`" (commit ea2906bd) não aparece em nenhum arquivo da main |
| 148 | `src/components/ui/stepper.tsx` | **C** | linha "`animate={{ width: isCompleted ? "100%" : "0%" }}`" (commit 8105be5b) não aparece em nenhum arquivo da main |
| 149 | `src/components/ui/toast.tsx` | **C** | linha "`type ToastActionElement = React.ReactElement<typeof ToastAct`" (commit ea2906bd) não aparece em nenhum arquivo da main |
| 150 | `src/components/ui/toaster.tsx` | **C** | linha "`{description && <ToastDescription>{description}</ToastDescri`" (commit a2aecdb7) não aparece em nenhum arquivo da main |
| 151 | `src/components/ui/toggle-group.tsx` | **C** | linha "`ToggleGroupItem.displayName = ToggleGroupPrimitive.Item.disp`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 152 | `src/components/ui/toggle.tsx` | **C** | linha "`Toggle.displayName = TogglePrimitive.Root.displayName;`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 153 | `src/components/ui/use-toast.ts` | **C** | linha "`import { useToast, toast } from "@/hooks/ui/use-toast";`" (commit ea2906bd) não aparece em nenhum arquivo da main |
| 154 | `src/features/analytics/hooks/useAnalyticsFeature.ts` | **C** | linha "`onTimeRate: Number(currentMonth.sla_atingido),`" (commit ea2906bd) não aparece em nenhum arquivo da main |
| 155 | `src/features/analytics/index.ts` | **C** | linha "`export * from "./hooks/useAnalyticsFeature";`" (commit ea2906bd) não aparece em nenhum arquivo da main |
| 156 | `src/features/analytics/types/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 157 | `src/features/logistics/services/LogisticsService.ts` | **C** | linha "`{ category: 'logistics_update', message: `Atualização status`" (commit cdc670d7) não aparece em nenhum arquivo da main |
| 158 | `src/hooks/ai/useNexusSimulator.ts` | **C** | linha "`toast.error('Falha na Simulação de Carga', { id: toastId });`" (commit c7eb350a) não aparece em nenhum arquivo da main |
| 159 | `src/hooks/common/useDensity.ts` | **C** | linha "`root.style.setProperty('--density-font-size', fontSize);`" (commit c7fd21f0) não aparece em nenhum arquivo da main |
| 160 | `src/hooks/data/useMemoizedQuery.ts` | **B** | conteúdo vive em `docs/contexto/regras/07-REGRAS-DE-NEGOCIO.md` |
| 161 | `src/hooks/data/useResilientMutation.ts` | **C** | linha "`message: `Mutação falhou após retentativas e Circuit Breaker`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 162 | `src/hooks/gamification/useGamification.tsx` | **C** | linha "`isUnlockingAchievement: unlockAchievementMutation.isPending,`" (commit cdc670d7) não aparece em nenhum arquivo da main |
| 163 | `src/hooks/integrations/useBitrixConfig.test.ts` | **C** | linha "`await expect(lerMapeamentoAtual()).resolves.toEqual({ owner_`" (commit c252a24f) não aparece em nenhum arquivo da main |
| 164 | `src/hooks/integrations/useBitrixConfig.ts` | **C** | linha "`onSuccess: () => qc.invalidateQueries({ queryKey: BITRIX_CON`" (commit c252a24f) não aparece em nenhum arquivo da main |
| 165 | `src/hooks/integrations/useBitrixEntregaSync.tsx` | **C** | linha "`isSyncing: syncEntregaToBitrix.isPending \|\| updateEntregaInB`" (commit c252a24f) não aparece em nenhum arquivo da main |
| 166 | `src/hooks/logistics/useRodonavesWebhook.tsx` | **C** | linha "`onError: (e: Error) => toast.error(`Erro no webhook: ${e.mes`" (commit c7fd21f0) não aparece em nenhum arquivo da main |
| 167 | `src/hooks/rodonaves/index.ts` | **C** | linha "`export type { SLOSnapshotRow, SLOSnapshotAggregate } from '.`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 168 | `src/hooks/security/useSelfHealing.ts` | **C** | linha "`description: 'Intervenção manual pode ser necessária.'`" (commit c7eb350a) não aparece em nenhum arquivo da main |
| 169 | `src/hooks/ui/use-mobile.tsx` | **C** | linha "`export { useIsMobile } from "@/hooks/common/useMediaQuery";`" (commit ea2906bd) não aparece em nenhum arquivo da main |
| 170 | `src/hooks/ui/useTouchGestures.ts` | **C** | linha "`window.removeEventListener("touchend", handleTouchEnd);`" (commit 9f0db429) não aparece em nenhum arquivo da main |
| 171 | `src/hooks/useActivityLog.ts` | **C** | linha "`user_id: item.user_id \|\| '', created_at: item.created_at,`" (commit d6658859) não aparece em nenhum arquivo da main |
| 172 | `src/hooks/useAnalytics.ts` | **C** | sem commit de deleção localizável |
| 173 | `src/hooks/useAnalyticsReal.tsx` | **C** | linha "`error: metricsQuery.error \|\| dailyQuery.error,`" (commit cbf66bc1) não aparece em nenhum arquivo da main |
| 174 | `src/hooks/useAutoSave.ts` | **C** | linha "`const lastSavedAt = storedValue?.savedAt ? new Date(storedVa`" (commit b964bbb6) não aparece em nenhum arquivo da main |
| 175 | `src/hooks/useBitrix24.tsx` | **C** | linha "`toast.success('Conexão com Bitrix24 OK!');`" (commit 4c6ab8c6) não aparece em nenhum arquivo da main |
| 176 | `src/hooks/useBitrix24Real.tsx` | **C** | linha "`onSuccess: () => { queryClient.invalidateQueries({ queryKey:`" (commit cbf66bc1) não aparece em nenhum arquivo da main |
| 177 | `src/hooks/useCRUD.ts` | **C** | linha "`isCreating: createMutation.isPending, isUpdating: updateMuta`" (commit a6f8bdca) não aparece em nenhum arquivo da main |
| 178 | `src/hooks/useClipboard.tsx` | **C** | linha "`<Copy className="h-3.5 w-3.5 text-muted-foreground hover:tex`" (commit 818567e8) não aparece em nenhum arquivo da main |
| 179 | `src/hooks/useColetasReal.tsx` | **C** | linha "`updateStatus: updateStatusMutation.mutate,`" (commit 07140e48) não aparece em nenhum arquivo da main |
| 180 | `src/hooks/useDashboardMetricsReal.tsx` | **C** | linha "`custo: entregasDia.reduce((acc, e) => acc + (e.valor_frete \|`" (commit cbf66bc1) não aparece em nenhum arquivo da main |
| 181 | `src/hooks/useDelayNotifications.tsx` | **C** | linha "`osc2.stop(audioContext.currentTime + 0.15);`" (commit 7206a4ac) não aparece em nenhum arquivo da main |
| 182 | `src/hooks/useDuplicate.ts` | **C** | linha "`onError: () => toast.error('Erro ao duplicar registro'),`" (commit d6658859) não aparece em nenhum arquivo da main |
| 183 | `src/hooks/useEntregasReal.tsx` | **C** | linha "`updateStatus: updateStatusMutation.mutate,`" (commit 07140e48) não aparece em nenhum arquivo da main |
| 184 | `src/hooks/useExportData.ts` | **C** | linha "`exportPDF: (data: T[], title?: string) => exportData(data, '`" (commit b964bbb6) não aparece em nenhum arquivo da main |
| 185 | `src/hooks/useExternalProducts.tsx` | **B** | conteúdo vive em `docs/contexto/regras/07-REGRAS-DE-NEGOCIO.md` |
| 186 | `src/hooks/useForm.tsx` | **B** | conteúdo vive em `src/components/melhorenvio/MEFormField.tsx` |
| 187 | `src/hooks/useFulltextSearch.ts` | **C** | linha "`supabase.from('fornecedores').select('id, razao_social, nome`" (commit a6f8bdca) não aparece em nenhum arquivo da main |
| 188 | `src/hooks/useGamificationReal.tsx` | **C** | linha "`redeemReward: redeemRewardMutation.mutate,`" (commit cbf66bc1) não aparece em nenhum arquivo da main |
| 189 | `src/hooks/useGestureHandlers.ts` | **C** | linha "`onPinch({ scale: newScale, origin: getOrigin(e.touches) });`" (commit 818567e8) não aparece em nenhum arquivo da main |
| 190 | `src/hooks/useHapticFeedback.ts` | **C** | linha "`const onProgress = useCallback((percent: number) => {`" (commit 818567e8) não aparece em nenhum arquivo da main |
| 191 | `src/hooks/useInfiniteScroll.ts` | **C** | linha "`isFetchingNextPage: query.isFetchingNextPage,`" (commit a6f8bdca) não aparece em nenhum arquivo da main |
| 192 | `src/hooks/useLalamoveTrackingReal.tsx` | **C** | linha "`isCreating: createOrderMutation.isPending,`" (commit cbf66bc1) não aparece em nenhum arquivo da main |
| 193 | `src/hooks/useLogisticsCostsReal.tsx` | **C** | linha "`byTransportadora: byTransportadoraQuery.data \|\| [],`" (commit 07140e48) não aparece em nenhum arquivo da main |
| 194 | `src/hooks/useMentions.tsx` | **C** | linha "`const closeSuggestions = useCallback(() => {`" (commit d6658859) não aparece em nenhum arquivo da main |
| 195 | `src/hooks/useMobileGestures.tsx` | **C** | linha "`}, [getItemId, handleDragStart, handleDragOver, handleDragEn`" (commit 818567e8) não aparece em nenhum arquivo da main |
| 196 | `src/hooks/useN8n.tsx` | **C** | linha "`toast.error('Configure a URL do webhook primeiro.');`" (commit 4c6ab8c6) não aparece em nenhum arquivo da main |
| 197 | `src/hooks/useN8nReal.tsx` | **B** | conteúdo vive em `src/components/freight/FreightAudit.tsx` |
| 198 | `src/hooks/useNotificationSounds.tsx` | **C** | linha "`const context = useContext(SoundSettingsContext);`" (commit e5502318) não aparece em nenhum arquivo da main |
| 199 | `src/hooks/useOptimisticUpdates.ts` | **C** | linha "`return { increment, decrement, toggle, rollback };`" (commit 236a486e) não aparece em nenhum arquivo da main |
| 200 | `src/hooks/useRealtimeNotifications.tsx` | **C** | linha "`window.removeEventListener('offline', handleOffline);`" (commit 236a486e) não aparece em nenhum arquivo da main |
| 201 | `src/hooks/useReauth.ts` | **C** | linha "`toast.error("Erro ao verificar credenciais");`" (commit 3abf467f) não aparece em nenhum arquivo da main |
| 202 | `src/hooks/useSLAMetricsReal.tsx` | **C** | linha "`byTransportadora: byTransportadoraQuery.data \|\| [],`" (commit 07140e48) não aparece em nenhum arquivo da main |
| 203 | `src/hooks/useSavedFilters.ts` | **C** | linha "`const setDefault = useCallback((id: string) => {`" (commit d6658859) não aparece em nenhum arquivo da main |
| 204 | `src/hooks/useSoftDelete.ts` | **B** | conteúdo vive em `src/hooks/data/useSoftDelete.ts` |
| 205 | `src/hooks/useSoundEffects.ts` | **C** | linha "`const pop = useCallback(() => !isMuted && soundEffects.pop()`" (commit 818567e8) não aparece em nenhum arquivo da main |
| 206 | `src/hooks/useTransportadorasReal.tsx` | **C** | linha "`transportadorasAtivas: activeQuery.data \|\| [],`" (commit 07140e48) não aparece em nenhum arquivo da main |
| 207 | `src/hooks/useUndoRedo.ts` | **C** | linha "`pendingActions: actionsRef.current.length,`" (commit 236a486e) não aparece em nenhum arquivo da main |
| 208 | `src/hooks/useVersions.ts` | **C** | linha "`if (!version) throw new Error('Versão não encontrada');`" (commit c1d7c223) não aparece em nenhum arquivo da main |
| 209 | `src/hooks/useVirtualTable.ts` | **B** | conteúdo vive em `src/hooks/ui/useVirtualTable.ts` |
| 210 | `src/hooks/useWhatsAppNotification.tsx` | **B** | conteúdo vive em `src/hooks/notifications/useWhatsAppNotification.tsx` |
| 211 | `src/i18n.ts` | **C** | linha "`import LanguageDetector from 'i18next-browser-languagedetect`" (commit 6fc78d15) não aparece em nenhum arquivo da main |
| 212 | `src/i18n/index.ts` | **C** | linha "`export default { t, getCurrentLocale, setCurrentLocale, loca`" (commit 61adc8b0) não aparece em nenhum arquivo da main |
| 213 | `src/i18n/locales/en.json` | **C** | linha "`"collectionDelayed": "Collection Delayed"`" (commit 61adc8b0) não aparece em nenhum arquivo da main |
| 214 | `src/i18n/locales/es.json` | **C** | linha "`"collectionDelayed": "Recogida Retrasada"`" (commit 61adc8b0) não aparece em nenhum arquivo da main |
| 215 | `src/i18n/locales/pt-BR.json` | **C** | linha "`"deliveryCompleted": "Entrega Concluída",`" (commit 61adc8b0) não aparece em nenhum arquivo da main |
| 216 | `src/integrations/lovable/index.ts` | **C** | linha "`const { data, error } = await supabase.auth.signInWithOAuth(`" (commit a3fce822) não aparece em nenhum arquivo da main |
| 217 | `src/integrations/shared/api-schemas.ts` | **C** | linha "`export type BitrixDeal = z.infer<typeof BitrixDealSchema>;`" (commit cdc670d7) não aparece em nenhum arquivo da main |
| 218 | `src/lib/advancedToast.tsx` | **C** | linha "`description: "Sua conexão foi restabelecida.",`" (commit 17e7d0eb) não aparece em nenhum arquivo da main |
| 219 | `src/lib/bitrixFieldMapping.test.ts` | **C** | linha "`expect(exibirValor("owner_id", 7)).toBe("7");`" (commit c252a24f) não aparece em nenhum arquivo da main |
| 220 | `src/lib/bitrixFieldMapping.ts` | **C** | linha "`export function semCampo(mapa: FieldMapping, chave: string):`" (commit c252a24f) não aparece em nenhum arquivo da main |
| 221 | `src/lib/constants.ts` | **C** | linha "`description: "Sistema de gestão logística com gamificação",`" (commit a3fce822) não aparece em nenhum arquivo da main |
| 222 | `src/lib/crud/index.ts` | **C** | linha "`export type { FilterValue, FilterConfig } from '@/components`" (commit a6f8bdca) não aparece em nenhum arquivo da main |
| 223 | `src/lib/index.ts` | **C** | linha "`export type { EntregaStatus, ColetaStatus } from "./statusTr`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 224 | `src/lib/loggiSchemas.ts` | **C** | linha "`{ value: 'devolvido', label: 'Devolvido' },`" (commit 554262af) não aparece em nenhum arquivo da main |
| 225 | `src/lib/maps/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 226 | `src/lib/premiumToast.tsx` | **C** | linha "`return sonnerToast(options.title, toastOptions);`" (commit 17e7d0eb) não aparece em nenhum arquivo da main |
| 227 | `src/lib/redirecionamentos.ts` | **C** | linha "`{ de: "/entrega/:id", para: "/entregas/:id" },`" (commit ea2906bd) não aparece em nenhum arquivo da main |
| 228 | `src/lib/rodonaves/coletaCriada.ts` | **C** | linha "`export type { ColetaCriadaRte } from '../../../supabase/func`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 229 | `src/lib/rodonaves/comprovanteValidacao.ts` | **C** | linha "`} from '../../../supabase/functions/_shared/comprovanteValid`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 230 | `src/lib/rodonaves/comprovantesPendentes.ts` | **C** | linha "`export * from "../../../supabase/functions/_shared/comprovan`" (commit ea2906bd) não aparece em nenhum arquivo da main |
| 231 | `src/lib/rodonaves/fretesAvulsos.ts` | **C** | linha "`export * from "../../../supabase/functions/_shared/rodonaves`" (commit f1be3da1) não aparece em nenhum arquivo da main |
| 232 | `src/lib/rodonaves/malhaCep.ts` | **C** | linha "`} from "../../../supabase/functions/_shared/malhaCep.ts";`" (commit 62b1ef30) não aparece em nenhum arquivo da main |
| 233 | `src/lib/rodonavesStatusCodes.ts` | **C** | linha "`description: `Código desconhecido (${code})`,`" (commit 554262af) não aparece em nenhum arquivo da main |
| 234 | `src/lib/toast.ts` | **C** | linha "`export { advancedToast } from './advancedToast';`" (commit 5a2f43ec) não aparece em nenhum arquivo da main |
| 235 | `src/pages/IntegracaoBitrix.config.cobertura.test.tsx` | **B** | conteúdo vive em `src/components/reports/ScheduledReportsManager.cobertura.test.tsx` |
| 236 | `src/pages/IntegracaoBitrix.painel.cobertura.test.tsx` | **C** | linha "`expect(within(botao).queryByText(/Enviar/)).toBeNull();`" (commit c252a24f) não aparece em nenhum arquivo da main |
| 237 | `src/pages/IntegracaoBitrix.test.tsx` | **C** | linha "`await screen.findByRole("button", { name: /Sincronizar Agora`" (commit c252a24f) não aparece em nenhum arquivo da main |
| 238 | `src/pages/IntegracaoBitrix.tsx` | **C** | linha "`{saveSpaIdsMutation.isPending ? "Salvando..." : "Salvar IDs"`" (commit c252a24f) não aparece em nenhum arquivo da main |
| 239 | `src/pages/IntegracaoBitrixAlertas.test.tsx` | **B** | conteúdo vive em `src/hooks/logistics/useLalamoveOrdersFlag.test.tsx` |
| 240 | `src/test/BulkActions.test.tsx` | **C** | linha "`expect(screen.getByText('Excluir')).toBeInTheDocument();`" (commit 0f58970e) não aparece em nenhum arquivo da main |
| 241 | `src/test/FilterBar.test.tsx` | **C** | linha "`expect(onClearFilters).toHaveBeenCalled();`" (commit 0f58970e) não aparece em nenhum arquivo da main |
| 242 | `src/test/Pagination.test.tsx` | **C** | linha "`expect(screen.getByRole('button', { name: /próxima/i })).toB`" (commit 0f58970e) não aparece em nenhum arquivo da main |
| 243 | `src/test/auth-race-condition.test.ts` | **C** | linha "`expect(res2.token).toContain('new-token');`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 244 | `src/test/auth-refresh-concurrency.test.ts` | **C** | linha "`const { data: { subscription } } = supabase.auth.onAuthState`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 245 | `src/test/csvImporter.test.ts` | **C** | linha "`const template = `${columns[0].label}\n${columns[0].example}`" (commit d14ff37c) não aparece em nenhum arquivo da main |
| 246 | `src/test/design-improvements.test.ts` | **C** | linha "`expect(TAILWIND_CONFIG).toContain('"2xl": "1400px"');`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 247 | `src/test/financial-precision.test.ts` | **C** | linha "`const calculated = new Decimal(fixedTax).plus(new Decimal(pr`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 248 | `src/test/formatters.test.ts` | **C** | linha "`it('formatHours converts to days', () => {`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 249 | `src/test/hooks-comprehensive.test.ts` | **C** | linha "`const { result } = renderHook(() => useDebounce('hello', 300`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 250 | `src/test/modules-integration.test.ts` | **C** | linha "`expect(typeof mod.default).toBe('function');`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 251 | `src/test/queryConfig.test.ts` | **C** | linha "`Object.values(QUERY_REFETCH_INTERVAL).forEach((v) => {`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 252 | `src/test/rls-negative.test.ts` | **C** | linha "`expect(canRead(admin, profileB)).toBe(true);`" (commit f2bae772) não aparece em nenhum arquivo da main |
| 253 | `src/test/rls/security.test.ts` | **C** | linha "`user_id: '00000000-0000-0000-0000-000000000000',`" (commit f2bae772) não aparece em nenhum arquivo da main |
| 254 | `src/test/semantic-tokens-regression.test.ts` | **C** | linha "`expect(css, `Missing token ${token}`).toContain(token);`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 255 | `src/test/telemetry.test.tsx` | **C** | linha "`expect(row.record_count ?? "-").toBe("-");`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 256 | `src/test/useBusinessRuleEngine.test.ts` | **C** | linha "`expect(evaluateCondition(condition, entregaDespachada)).toBe`" (commit f2bae772) não aparece em nenhum arquivo da main |
| 257 | `src/test/useDebounce.test.ts` | **C** | linha "`act(() => { vi.advanceTimersByTime(500); });`" (commit 0f58970e) não aparece em nenhum arquivo da main |
| 258 | `src/test/useDocumentUpload.test.ts` | **C** | linha "`expect(match?.[1]).toBe("entregas/123/file.pdf");`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 259 | `src/test/useExport.test.ts` | **C** | linha "`expect(() => result.current.exportToCSV(data, 'test')).not.t`" (commit 0f58970e) não aparece em nenhum arquivo da main |
| 260 | `src/test/useFilters.test.ts` | **C** | linha "`result.current.setFilter('status', 'active');`" (commit 0f58970e) não aparece em nenhum arquivo da main |
| 261 | `src/test/useLocalStorage.test.ts` | **C** | linha "`expect(result.current[0]).toEqual({ name: 'updated' });`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 262 | `src/test/usePagination.test.ts` | **B** | conteúdo vive em `src/hooks/common/useServerPagination.test.ts` |
| 263 | `src/test/useRealtime.test.ts` | **C** | linha "`renderHook(() => useRealtime({ table: 'entregas', onDelete }`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 264 | `src/test/useSavedFilters.test.ts` | **C** | linha "`it('should set default filter', async () => {`" (commit d6658859) não aparece em nenhum arquivo da main |
| 265 | `src/test/useSorting.test.ts` | **C** | linha "`expect(result.current.getSortDirection('price')).toBeNull();`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 266 | `src/test/utils-comprehensive.test.ts` | **C** | linha "`const mod = await import('@/lib/excelImporter');`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 267 | `src/test/utils.test.ts` | **C** | linha "`expect(formatPhone('1133334444')).toBe('(11) 3333-4444')`" (commit 0551cbc2) não aparece em nenhum arquivo da main |
| 268 | `src/test/utils.test.tsx` | **C** | linha "`expect(formatPhone('1133334444')).toBe('(11) 3333-4444')`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 269 | `src/test/validateCNPJ.test.ts` | **C** | linha "`expect(validateCNPJDigits("123456789012345")).toBe(false);`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 270 | `src/test/validationHelpers.test.ts` | **C** | linha "`expect(isValidPhone('123456789012')).toBe(false);`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 271 | `src/test/validations-comprehensive.test.ts` | **C** | linha "`expect(isValidPhone('123456789012')).toBe(false);`" (commit 24af1e2b) não aparece em nenhum arquivo da main |
| 272 | `src/utils/hapticFeedback.ts` | **C** | linha "`export type { HapticPattern, HapticOptions };`" (commit 818567e8) não aparece em nenhum arquivo da main |
| 273 | `src/utils/index.ts` | **B** | arquivo sem linha característica (barrel/config) |
| 274 | `src/utils/logger.ts` | **C** | linha "`await this.log(message, { severity: 'warning', category, met`" (commit cdc670d7) não aparece em nenhum arquivo da main |
| 275 | `src/utils/performance.ts` | **C** | linha "`console.log(`[Performance] Action ${name} took ${(end - star`" (commit 5fb923bd) não aparece em nenhum arquivo da main |
| 276 | `src/utils/systemTester.test.ts` | **C** | sem commit de deleção localizável |
| 277 | `supabase/functions/_shared/contract-validator.ts` | **B** | conteúdo vive em `supabase/functions/_shared/registrarContratoLog.ts` |
| 278 | `supabase/functions/_shared/promo-tarefas/log.ts` | **C** | linha "`log.error('promo-tarefas: falha', { partes: partes.map(Strin`" (commit 1c81a05e) não aparece em nenhum arquivo da main |
| 279 | `supabase/functions/_shared/service-wrapper.ts` | **C** | linha "`log('ERROR', `Falha na chamada ao serviço ${serviceName}`, {`" (commit 806b9bac) não aparece em nenhum arquivo da main |
| 280 | `supabase/functions/bitrix24-integration/index.ts` | **B** | conteúdo vive em `supabase/functions/_shared/httpError.ts` |
| 281 | `supabase/functions/bitrix24-integration/index_test.ts` | **C** | linha "`!/service_role\|SUPABASE_SERVICE_ROLE_KEY\|webhook_url\|bitrix\`" (commit c252a24f) não aparece em nenhum arquivo da main |
| 282 | `supabase/functions/bitrix24-integration/webhookSeguranca.ts` | **B** | conteúdo vive em `supabase/functions/_shared/webhookSignatureTimestamp.ts` |
| 283 | `supabase/functions/cleanup-security-logs/index.ts` | **C** | linha "`{ status: 500, headers: { ...corsHeaders, "Content-Type": "a`" (commit 902a12ec) não aparece em nenhum arquivo da main |
| 284 | `supabase/functions/external-products/index.ts` | **C** | linha "`{ status: 500, headers: { ...corsHeaders, "Content-Type": "a`" (commit b87e7592) não aparece em nenhum arquivo da main |
| 285 | `supabase/functions/get-mapbox-token/index.ts` | **C** | linha "`{ status: 500, headers: { ...headers, 'Content-Type': 'appli`" (commit 29689378) não aparece em nenhum arquivo da main |
| 286 | `supabase/functions/get-mapbox-token/index_test.ts` | **C** | linha "`assert(!/sk\.[A-Za-z0-9]+/.test(body), "leaked secret mapbox`" (commit 29689378) não aparece em nenhum arquivo da main |
| 287 | `supabase/functions/migrate-helper/index.ts` | **C** | linha "`return new Response(JSON.stringify({ error: String(e) }), { `" (commit 7b559472) não aparece em nenhum arquivo da main |
| 288 | `supabase/functions/n8n-integration/index.ts` | **C** | linha "`{ status: 500, headers: { ...corsHeaders, 'Content-Type': 'a`" (commit 554262af) não aparece em nenhum arquivo da main |
| 289 | `supabase/functions/public-api/index.ts` | **C** | linha "`{ status: 500, headers: { ...corsHeaders, "Content-Type": "a`" (commit 16f586af) não aparece em nenhum arquivo da main |
| 290 | `supabase/functions/send-email/index.ts` | **C** | linha "`{ status: 500, headers: { ...corsHeaders, "Content-Type": "a`" (commit 16f586af) não aparece em nenhum arquivo da main |
| 291 | `supabase/functions/verify-reauth/index.ts` | **C** | linha "`{ status: 500, headers: { ...corsHeaders, "Content-Type": "a`" (commit 902a12ec) não aparece em nenhum arquivo da main |
| 292 | `supabase/migrations/20240822_gamification_system.sql` | **C** | linha "`ALTER TABLE public.profiles ADD COLUMN coins INTEGER DEFAULT`" (commit 190f724e) não aparece em nenhum arquivo da main |
| 293 | `supabase/migrations/20261207023100_reward_purchases_entrega.sql` | **B** | conteúdo vive em `supabase/migrations/20261207023000_reward_purchases_entrega.sql` |
| 294 | `supabase/rollbacks/20261207023100_rollback_reward_purchases_entrega.sql` | **B** | conteúdo vive em `supabase/rollbacks/20261207023000_rollback_reward_purchases_entrega.sql` |

## Anexo B — F1: as 138 entregas fechadas sem juntar

Método: para cada PR, comparei o **conteúdo** dos arquivos que ela toca com a `main` de hoje
(linhas `^+` do diff, testadas com `git grep -qF` — `merge-base --is-ancestor` dá falso negativo com squash).
`B` = conteúdo já está na `main`. `E` = fechada por decisão. `C` = conteúdo único que não está na `main`.

| PR | Título | Veredito | Evidência |
|---|---|---|---|
| #1509 | chore(prova): confere no banco a linha da Braspress | **B** | todas as linhas do diff estão na `main` |
| #1480 | chore(deps): alinha a familia Radix e absorve os bumps do Dependabot ( | **C** | 27 de 40 linhas não estão na `main`; ex.: `"@radix-ui/react-accordion": "^1.3.7",` |
| #1477 | fix(garimpo): devolve os apagados da #1299 sem substituto, com a class | **C** | 24 de 40 linhas não estão na `main`; ex.: `\| #   \| Arquivo apagado                                     ` |
| #1475 | chore(deps): Bump @radix-ui/react-slot from 1.5.0 to 1.5.5 | **C** | 17 de 40 linhas não estão na `main`; ex.: `"@radix-ui/react-slot": "^1.5.5",` |
| #1474 | chore(deps): Bump @radix-ui/react-tabs from 1.2.1 to 1.2.7 | **C** | 2 de 40 linhas não estão na `main`; ex.: `"@radix-ui/react-tabs": "^1.2.7",` |
| #1473 | chore(deps): Bump @radix-ui/react-dropdown-menu from 2.2.1 to 2.3.2 | **C** | 3 de 40 linhas não estão na `main`; ex.: `"@radix-ui/react-dropdown-menu": "^2.3.2",` |
| #1472 | chore(deps): Bump @radix-ui/react-switch from 1.4.1 to 1.4.7 | **C** | 5 de 40 linhas não estão na `main`; ex.: `"@radix-ui/react-switch": "^1.4.7",` |
| #1471 | chore(deps-dev): Bump globals from 17.14.0 to 17.15.1 | **C** | 5 de 5 linhas não estão na `main`; ex.: `"globals": "^17.15.1",` |
| #1470 | chore(deps): Bump supabase/setup-cli from 3.1.0 to 3.2.0 | **B** | todas as linhas do diff estão na `main` |
| #1466 | feat(seguranca): resgata a tela MFAEnroll, que nao existia em nenhum l | **C** | 21 de 40 linhas não estão na `main`; ex.: `import { Loader2, Smartphone, Copy, Check } from "lucide-rea` |
| #1465 | fix(edge): resgate do cliente de edge functions de 23/12 | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1464 | feat(transportadoras): resgate de telas e hook LGPD de 23/12 | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1463 | feat(melhorenvio): resgate de paineis e formularios de 23/12 | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1461 | feat(usuarios): admin convida, desativa e reativa usuarios | **B** | todas as linhas do diff estão na `main` |
| #1458 | fix(ci): CodeQL e E2E saem do disparo por PR, so com o conteudo util d | **C** | 2 de 10 linhas não estão na `main`; ex.: `"reason": "Exige que todas as referências a github/codeql-ac` |
| #1456 | fix(banco): botoes de desempenho voltam a funcionar para admin | **B** | todas as linhas do diff estão na `main` |
| #1455 | fix(banco): resgate de premio gravado so pela funcao | **B** | todas as linhas do diff estão na `main` |
| #1449 | ci: rodada da main termina e rascunho roda so o rapido, sem perder os  | **B** | todas as linhas do diff estão na `main` |
| #1444 | test(seguranca): anti-flake dos gates de RLS e de Integracoes consolid | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1440 | fix(seguranca): consolida auditoria de grants com a sincronizacao do b | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1439 | feat(contratos): consolida as cinco ondas de contrato em uma PR | **B** | todas as linhas do diff estão na `main` |
| #1438 | fix(ci): alinha init e analyze do codeql-action na mesma versao (#226) | **B** | todas as linhas do diff estão na `main` |
| #1437 | fix(webhooks): envelope v2 deixa de ser recusado pelos 4 webhooks de p | **B** | todas as linhas do diff estão na `main` |
| #1436 | infra(ci): consolida os 8 jobs do CI/CD Pipeline em um job unico | **C** | 34 de 40 linhas não estão na `main`; ex.: `# Etapa 183: job unico de proposito.` |
| #1435 | fix(ci): unifica a versao do codeql-action e impede a dessincronizacao | **B** | todas as linhas do diff estão na `main` |
| #1434 | fix(webhooks): pedir v2 deixa de descartar o evento do parceiro | **B** | todas as linhas do diff estão na `main` |
| #1433 | infra(ci): o E2E sai do disparo por PR e devolve 16 vagas de runner | **C** | 4 de 14 linhas não estão na `main`; ex.: `- **`Workflow Lint` só gasta runner quando a PR toca `.githu` |
| #1431 | fix(ci): o gate de RLS espera o runner acordar em vez de reprovar por  | **C** | 13 de 13 linhas não estão na `main`; ex.: `// Soma das 4 tentativas de `readTable` + espera: precisa ca` |
| #1430 | fix(contratos): 422 do predict-delays ganha version e requestId | **B** | todas as linhas do diff estão na `main` |
| #1426 | feat(contratos): eventos-admin passa a validar a entrada por schema | **C** | 6 de 40 linhas não estão na `main`; ex.: `> Medido em 2026-12-27 sobre 55 funções em `supabase/functio` |
| #1425 | infra(ci): o CodeQL sai do pull_request e devolve runner aos 11 checks | **C** | 14 de 17 linhas não estão na `main`; ex.: `# 2026-12-27: pull_request removido. CodeQL NAO e required c` |
| #1424 | fix(ci): o teste do painel de rastreio deixa de estourar o teto zero d | **B** | todas as linhas do diff estão na `main` |
| #1423 | feat(contratos): 10 pontos de 422 passam do envelope antigo para o úni | **C** | 3 de 40 linhas não estão na `main`; ex.: `assertEquals(corpo.fields[0].path, "filters");` |
| #1422 | feat(contratos): 3 edges de cron param de aceitar payload em silêncio  | **B** | todas as linhas do diff estão na `main` |
| #1421 | fix(ci): o INSERT do gate de RLS ganha timeout e as 3 tentativas que o | **C** | 11 de 14 linhas não estão na `main`; ex.: `// Mesmas 3 tentativas do `readTable`: sem isto o INSERT é o` |
| #1420 | fix(banco): botões de desempenho voltam a funcionar para admin | **B** | todas as linhas do diff estão na `main` |
| #1416 | ci: rascunho roda só o rápido e o build não espera os outros jobs | **C** | 21 de 21 linhas não estão na `main`; ex.: `# Rascunho nao roda; ver a explicacao do `${{ '' }}` no ci.y` |
| #1415 | fix(banco): resgate de prêmio gravado só pela função | **B** | todas as linhas do diff estão na `main` |
| #1411 | Schema Zod ligado ao handler em mais 13 edge functions (frete, IA e po | **C** | 3 de 10 linhas não estão na `main`; ex.: `// Pronto para ligar, parado pela regra de PR concorrente: a` |
| #1410 | infra(ci): E2E sai do disparo por PR e libera 13 vagas de runner | **C** | 1 de 1 linhas não estão na `main`; ex.: `- As migrations do repo (hoje **383** em 2026-12-27; confira` |
| #1407 | fix(ci): alinha o CodeQL em 4.39.7 e tira o disparo por PR | **C** | 9 de 9 linhas não estão na `main`; ex.: `#   gatilho: agendado (diário) e dispatch (sem disparo por P` |
| #1405 | fix(ci): AGENTS.md volta a bater com as 383 migrations do repo | **C** | 1 de 1 linhas não estão na `main`; ex.: `- As migrations do repo (hoje **383** em 2026-12-27; confira` |
| #1404 | fix(ci): gates de RLS e de webhooks repetem a conexão em vez de reprov | **C** | 19 de 28 linhas não estão na `main`; ex.: `// Mesmas 3 tentativas do `beforeAll`: cold-start da Edge Fu` |
| #1403 | docs(qa): resgata a auditoria front-end de 2026-12-26 (62 achados) | **B** | todas as linhas do diff estão na `main` |
| #1402 | fix(seguranca): auditoria de grants passa a cobrir fn_porteiro_segundo | **C** | 2 de 3 linhas não estão na `main`; ex.: `"service_role_execute_count": 179,` |
| #1401 | fix(ci): unifica github/codeql-action em 4.39.7 e destrava o CodeQL de | **B** | todas as linhas do diff estão na `main` |
| #1400 | fix(plano-150): resgata os lotes 1 e 2 de correções de design (E003, E | **C** | 2 de 40 linhas não estão na `main`; ex.: `+vi.mock("@/hooks/analytics/useAlertasDoPainel", () => ({` |
| #1396 | fix(coletas): mostrar a NF do fornecedor na ficha da coleta | **C** | 1 de 1 linhas não estão na `main`; ex.: `- As migrations do repo (hoje **383** em 2026-12-27; confira` |
| #1394 | devolve os apagados da #1299 que nao tinham substituto, com a classifi | **B** | todas as linhas do diff estão na `main` |
| #1392 | fix(ci): portão do deploy de edge no mesmo Deno da CI (2.9.9) | **C** | 1 de 1 linhas não estão na `main`; ex.: `- As migrations do repo (hoje **383** em 2026-12-27; confira` |
| #1391 | fix(plano-150): resgata o lote 3 de correções de design (E020, E023, E | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1388 | chore(db): sincronizar artefatos derivados do banco | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1384 | docs(pendencias): reconfere a 12-02 e encerra as seções 12-16 | **B** | todas as linhas do diff estão na `main` |
| #1383 | docs(pendencias): fecha a 11-01 (Vercel órfão, não rate limit) | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1376 | fix(mapa): mapas voltam a carregar o worker no build de produção | **B** | todas as linhas do diff estão na `main` |
| #1367 | fix(rodonaves): destrava a CI do painel de códigos de rastreio (#1354) | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1361 | fix(ci): timeout explícito nos fetches do gate de RLS | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1354 | feat(rodonaves): tela para classificar códigos de rastreio novos | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1348 | docs(qa): auditoria front-end de 2026-12-26 com 62 achados confirmados | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1336 | fix(ux): recarga que falha mantem a lista ja carregada | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1334 | feat(sentry): filtro de privacidade antes de ligar o monitoramento onl | **C** | 1 de 27 linhas não estão na `main`; ex.: `\| Merge                                              \| `allo` |
| #1308 | feat(a11y): auditoria axe automatizada nas telas principais (etapa 160 | **B** | todas as linhas do diff estão na `main` |
| #1294 | chore(deps): Bump @radix-ui/react-slider from 1.6.1 to 1.7.1 | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1292 | chore(deps): Bump github/codeql-action/init from 4.39.6 to 4.39.7 | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1285 | refactor(contratos): invoke dos hooks migrado para o invokeEdge tipado | **C** | 1 de 1 linhas não estão na `main`; ex.: `\| 084 ✅ \| Migrar `functions.invoke` — componentes/páginas + ` |
| #1274 | fix(consultas): teto explicito no perfil da linha do tempo de expedica | **C** | 2 de 2 linhas não estão na `main`; ex.: `// Um perfil por id da lista de eventos: o teto é o tamanho ` |
| #1246 | perf(charts): confetti e graficos sob demanda | **C** | 4 de 26 linhas não estão na `main`; ex.: `\| 164 \| ✅ `react-confetti` e `recharts` lazy      \| `LazyCon` |
| #1221 | [CHAMA O DONO] ci(segurança): actionlint e zizmor passam a rodar, com  | **B** | todas as linhas do diff estão na `main` |
| #1220 | [CHAMA O DONO] ci(deploy): entrada do deploy manual sai do shell e set | **C** | 2 de 18 linhas não estão na `main`; ex.: `- uses: supabase/setup-cli@d239d1052f6f024a8d746d7e5aeddead6` |
| #1176 | chore(deps): atualiza @radix-ui/react-alert-dialog para 1.2.4 | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #1173 | chore(deps): bump @radix-ui/react-alert-dialog from 1.2.1 to 1.2.4 | **C** | 9 de 40 linhas não estão na `main`; ex.: `"@radix-ui/react-alert-dialog": "^1.2.4",` |
| #1170 | chore(deps): bump jsdom from 20.0.3 to 31.3.0 | **C** | 14 de 40 linhas não estão na `main`; ex.: `"jsdom": "^31.3.0",` |
| #1169 | chore(deps-dev): bump typescript from 5.8.3 to 7.0.2 | **C** | 11 de 40 linhas não estão na `main`; ex.: `"typescript": "~7.0.2",` |
| #1136 | feat(flags): recupera seed das flags por transportadora (etapa 034) | **C** | 1 de 1 linhas não estão na `main`; ex.: `- As migrations do repo (hoje **355** em 2026-12-15; confira` |
| #1134 | chore(kit): trava a copia do promo-tarefas no 0.19.8 e faz a CI compar | **C** | 10 de 40 linhas não estão na `main`; ex.: `paths = ['''(^\|/)\.promo-tarefas\.lock$''']` |
| #1054 | infra(ci): deno check nas edge functions para barreira de tipos | **B** | todas as linhas do diff estão na `main` |
| #1038 | feat(eventos): Loggi passa a ter o barramento de eventos do ecossistem | **C** | 18 de 37 linhas não estão na `main`; ex.: `- As migrations do repo (hoje **342** em 2026-12-13; confira` |
| #1027 | docs(ux): marca as etapas 034, 035, 082, 087 e 106 entregues na main | **C** | 3 de 5 linhas não estão na `main`; ex.: `\| ✅ 034 \| Voltar de wizard \| Dentro de fluxo multi-etapa, Vo` |
| #1001 | feat(carriers): configuracao de cotacao por transportadora no banco (e | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #989 | feat: recupera stack Rodonaves/Braspress da #974+#975 que nunca chegou | **C** | 1 de 1 linhas não estão na `main`; ex.: `+- As migrations do repo (hoje **341** em 2026-12-13; confir` |
| #980 | feat(braspress): cotação pela API oficial no multicanal (etapas 041/04 | **B** | todas as linhas do diff estão na `main` |
| #979 | feat(braspress): cotação pela API oficial no multicanal + CI da stack  | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #974 | feat(rodonaves): prazo PF/PJ e validade da cotacao (etapa 045) | **C** | 21 de 40 linhas não estão na `main`; ex.: `- As migrations do repo (hoje **336** em 2026-12-12; confira` |
| #908 | chore(transportadoras): linhas de flag do carrier-gateway (etapa 034) | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #885 | fix(escrita): recupera 12 travas de escrita silenciosa que ficaram for | **C** | 1 de 40 linhas não estão na `main`; ex.: `const order = () => Promise.resolve({ data: [regra], error: ` |
| #867 | fix(recuperacao): finaliza 8 PRs de 07/12 que nao estavam na main | **C** | 3 de 12 linhas não estão na `main`; ex.: `expect(tem("const virouHomologada = form.homologada && !sele` |
| #856 | infra(modelo): fase 2 do modelo de dados de transportadoras (etapas 01 | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #832 | feat(ux): preferências por usuário salvas no banco (etapa 192) | **C** | 18 de 40 linhas não estão na `main`; ex.: `### Executado — etapa 192 (preferência por usuário no banco)` |
| #800 | feat(lgpd): tela para apagar dados do titular em Usuários | **C** | 1 de 40 linhas não estão na `main`; ex.: `body: { userId },` |
| #775 | fix(front): 12 escritas silenciosas passam a avisar quando o banco não | **B** | todas as linhas do diff estão na `main` |
| #774 | fix(ingest-biosync): autenticar por segredo interno em vez de JWT de u | **C** | 6 de 39 linhas não estão na `main`; ex.: `\| Ingestão BioSync                      \| 🟦     \| V       \| ` |
| #773 | fix(secure-store): exigir papel admin para cifrar/decifrar | **C** | 10 de 40 linhas não estão na `main`; ex.: `JSON.stringify({ error: auth.status === 403 ? "Forbidden" : ` |
| #769 | feat(mapa-rotas): clima no destino da rota (get-weather-data ganha tel | **B** | todas as linhas do diff estão na `main` |
| #766 | test(cobertura): 78 arquivos de teste novos devolvem a main ao piso de | **B** | todas as linhas do diff estão na `main` |
| #749 | fix(admin): não avisar sucesso quando a escrita não gravou nenhuma lin | **C** | 1 de 40 linhas não estão na `main`; ex.: `const order = () => Promise.resolve({ data: [regra], error: ` |
| #748 | fix(operacao): escritas admin avisavam sucesso sem gravar (ocorrências | **B** | todas as linhas do diff estão na `main` |
| #747 | fix(cadastros): avisar falha quando o RLS filtra a escrita em clientes | **C** | 1 de 40 linhas não estão na `main`; ex.: `fireEvent.pointerDown(gatilho, { button: 0, ctrlKey: false }` |
| #738 | fix(regras): change_status da engine confere linhas afetadas (RLS admi | **B** | todas as linhas do diff estão na `main` |
| #737 | fix(despachos): não avisar sucesso quando o UPDATE em entregas grava z | **B** | todas as linhas do diff estão na `main` |
| #736 | fix(alertas-custo): explicar restrição e desabilitar ações para quem n | **C** | 1 de 40 linhas não estão na `main`; ex.: `title: "Alertas Custo",` |
| #735 | feat(comprovante): avisa o operador do estado real do OCR após o uploa | **C** | 3 de 40 linhas não estão na `main`; ex.: `const { data, error: ocrError } = await supabase.functions.i` |
| #734 | fix(entregas): baixa em massa "Marcar Entregue" pede e grava quem rece | **C** | 1 de 32 linhas não estão na `main`; ex.: ``${feitas} de ${ids.length} entrega(s) atualizada(s). As dem` |
| #732 | feat(entregas): baixa manual pede e grava quem recebeu | **B** | todas as linhas do diff estão na `main` |
| #731 | feat(security): CRUD das regras avançadas de geobloqueio | **C** | 1 de 40 linhas não estão na `main`; ex.: `}: Omit<Props, "open" \| "onOpenChange"> & { onCancel: () => ` |
| #730 | feat(ocorrencias): admin pode excluir ocorrência registrada por engano | **B** | todas as linhas do diff estão na `main` |
| #729 | feat(relatorios): mostrar último e próximo envio e sinal de atraso nos | **B** | todas as linhas do diff estão na `main` |
| #724 | feat(recompensas): fluxo do gestor para entregar prêmios da loja | **C** | 1 de 40 linhas não estão na `main`; ex.: `- As migrations do repo (hoje **304** em 2026-12-07; confira` |
| #723 | fix(bitrix): salvar config sem duplicar linha e tela de mapeamento de  | **C** | 28 de 40 linhas não estão na `main`; ex.: `- As migrations do repo (hoje **304** em 2026-12-07; confira` |
| #702 | docs(arquitetura): ecossistema Promo — papel de cada sistema e caminho | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #649 | feat(lgpd): apagar dados do titular na tela de usuários | **E** | sem linha de código própria (docs/config) — ver o corpo da PR |
| #644 | fix(cron): predict-delays usa a mesma chave no apikey e no Authorizati | **C** | 1 de 1 linhas não estão na `main`; ex.: `- As migrations do repo (hoje **299** em 2026-12-06; confira` |
| #617 | feat(seguranca): barreira de MFA no servidor com exigir_aal2() | **B** | todas as linhas do diff estão na `main` |
| #606 | fix(cotacao): erro no calculo nao deixa mais a tela vazia | **C** | 1 de 40 linhas não estão na `main`; ex.: `console.error("[cotacao] calculo falhou", erro);` |
| #601 | chore(ci): doctor reconhece os gates de rollback e de SECURITY DEFINER | **C** | 2 de 10 linhas não estão na `main`; ex.: `"id": "legacy-definer",` |
| #599 | chore(ci): gates de rollback e de SECURITY DEFINER (fichas 09-07 e 07- | **B** | todas as linhas do diff estão na `main` |
| #598 | fix(e2e): tira das migrations o que nao e banco (lotes 11-07, auth e E | **B** | todas as linhas do diff estão na `main` |
| #591 | fix(db): alerta de rollback/WAL funciona sob pg_cron | **C** | 2 de 40 linhas não estão na `main`; ex.: `* GoTrue do projeto pelo próprio endereço público. A chave é` |
| #586 | chore(deps-dev): Bump terser from 5.51.2 to 5.51.4 | **B** | todas as linhas do diff estão na `main` |
| #577 | docs(auditoria): confere UX-091 a UX-100 do plano de navegacao | **B** | todas as linhas do diff estão na `main` |
| #576 | docs(auditoria): confere etapas BRP-091 a BRP-100 do plano Braspress | **B** | todas as linhas do diff estão na `main` |
| #575 | docs(auditoria): confere etapas RTE-131 a RTE-140 do plano de transpor | **C** | 11 de 24 linhas não estão na `main`; ex.: `\| ID      \| Veredito         \| Confirmado por               ` |
| #574 | docs(qa): audita ceticamente as etapas 141-150 do plano Google Maps | **B** | todas as linhas do diff estão na `main` |
| #573 | docs(auditoria): confere etapas QA-271 a QA-280 do plano de QA de 300  | **B** | todas as linhas do diff estão na `main` |
| #572 | docs(auditoria): confere etapas QA-281 a QA-290 do plano de QA | **B** | todas as linhas do diff estão na `main` |
| #571 | docs(auditoria): confere etapas QA-171 a QA-180 do plano de QA de 300  | **B** | todas as linhas do diff estão na `main` |
| #570 | docs(auditoria): confere etapas QA-181 a QA-190 do plano de QA de 300  | **B** | todas as linhas do diff estão na `main` |
| #569 | docs(auditoria): confere etapas QA-141 a QA-150 do plano de 300 etapas | **B** | todas as linhas do diff estão na `main` |
| #568 | docs(auditoria): confere etapas QA-041 a QA-050 do plano de QA | **B** | todas as linhas do diff estão na `main` |
| #567 | docs(auditoria): confere etapas QA-031 a QA-040 do plano de QA | **B** | todas as linhas do diff estão na `main` |
| #565 | docs(auditoria): confere etapas UX-121 a UX-130 do plano de navegacao | **B** | todas as linhas do diff estão na `main` |
| #564 | docs(pendencias): audita etapas FRONT-161 a FRONT-170 do plano front-e | **B** | todas as linhas do diff estão na `main` |
| #563 | docs(audit): audita etapas FRONT-041 a FRONT-050 do plano Front-End +  | **B** | todas as linhas do diff estão na `main` |
| #562 | docs(auditoria): audita etapas BRP-181 a BRP-190 do plano Braspress | **B** | todas as linhas do diff estão na `main` |
| #561 | docs(audit): audita etapas BRP-141 a BRP-150 do plano Braspress | **C** | 1 de 1 linhas não estão na `main`; ex.: `- `adm01-debug/braspress-mcp-server` (raiz, via `github_get_` |
| #560 | docs(audit): audita etapas BRP-121 a BRP-130 do plano Braspress | **C** | 1 de 40 linhas não estão na `main`; ex.: `confirma: *"O Loggi Flow V2 não usa a Braspress em nada"* — ` |
| #559 | docs(auditoria): audita etapas BRP-091 a BRP-100 do plano Braspress | **B** | todas as linhas do diff estão na `main` |
| #558 | docs(auditoria): audita etapas 181-190 do plano de transportadoras (RT | **B** | todas as linhas do diff estão na `main` |
| #534 | chore: regenera o baseline de grants apos fechar o EXECUTE de anon | **C** | 3 de 3 linhas não estão na `main`; ex.: `"generated_at": "2026-11-26",` |
