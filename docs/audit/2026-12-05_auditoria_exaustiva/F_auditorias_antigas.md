# F — Auditorias antigas (antes de 2026-12-05): o que ficou fora do relatório de hoje ou foi dado como feito sem estar

Escopo: `docs/audit/2026-08-31_*`, `2026-09-02_*`, `2026-11-20_*`, `2026-11-28_*`, `2026-11-29_*` (md e json), `docs/qa/*.md`,
`docs/qa/auditoria/*`, `docs/AUDITORIA_BACKEND_SENIOR_2026.md`, `docs/SECURITY_AUDIT_REPORT.md`, `ESTADO_ATUAL*.md`,
`docs/LGPD_COMPLIANCE.md`, `docs/SLO.md`, `docs/DISASTER_RECOVERY.md`, `docs/ARCHITECTURE*.md`, `docs/ER_DIAGRAM.md`, `docs/adr/*.md`,
`docs/seguranca/**`, `docs/ops/**`, `inventario/estado/*.json`, `CHANGELOG.md`, `README.md`.
Comparado com `docs/audit/2026-12-05_backlog_docs_vs_realidade.md` (abaixo "relatório de hoje"). Só leitura; nada no banco foi consultado.

Método: os 78 achados numerados da auditoria de 11-28 e as ~40 "Omissões encontradas" foram cruzados com o relatório de hoje
(busca por `11-28 #N` e `1128-N`). Os que não aparecem foram conferidos no código atual. Itens já cobertos pelo relatório de hoje
**não** foram repetidos aqui.

## Resumo

36 itens novos ou divergentes em relação ao relatório de hoje.

| Status | Qtde |
|---|---|
| ERRADO | 10 |
| NÃO INICIADO | 5 |
| PARCIAL | 7 |
| INICIADO-ABANDONADO | 3 |
| IMPLEMENTADO | 8 |
| BLOQUEADO | 1 |
| OBSOLETO | 1 |
| DESCOMISSIONAR | 1 |

**10 de maior impacto (todos ausentes do relatório de hoje):**

1. **OLD-1128-01** — Cotação lida pela IA grava "R$ 1.500" como R$ 1,50 no servidor. A auditoria dá o bug como RESOLVIDO, mas só a tela foi corrigida; a edge continua com o parser antigo.
2. **OLD-1128-02** — Pelo menos 6 edge functions além das 4 que o relatório nomeia não conferem quem chama. Duas delas (`normalize-freight-response` e `ocr-receipt-processor`) usam a chave mestra do banco, chamam OpenAI (custo) e reescrevem cotação e comprovante.
3. **OLD-1128-05** — O bloqueio de login por tentativas roda no navegador, usa o IP **informado pelo próprio cliente** e libera quando dá erro. Quem usa curl ignora o bloqueio, e dá para bloquear o IP de outra pessoa.
4. **OLD-1128-04** — O teste de RLS que a ficha 11-02 deu como resolvido continua sem poder falhar: insere `{dummy:"x"}`, e qualquer 400 de coluna inexistente passa.
5. **OLD-1128-03** — Qualquer pessoa cria conta pela aba "Criar Conta" ou pelo Google e entra com papel `user`, que lê a base operacional.
6. **OLD-1128-16** — Não existe backup lógico da produção: o único script copia o banco antigo (Lovable), já desligado.
7. **OLD-1128-08** — A CSP deixa rodar script de **qualquer** projeto Supabase (`https://*.supabase.co` em `script-src`). O relatório de hoje cita só lovable, gpteng e ipify.
8. **OLD-1128-06** — Erro de tela pego pelo `WidgetErrorBoundary`, que envolve todas as páginas logadas, não chega ao Sentry: só vai para uma tabela, e falha em silêncio.
9. **OLD-1128-10** — Cálculo de frete, OTIF e XP sem nenhum teste automático. O de "melhor custo-benefício" (#13 do relatório) quebrou sem ninguém ver.
10. **OLD-1128-11** — Telas principais baixam mais de 1 MB de JS: o mapa entra na home, e xlsx e jspdf entram em toda lista. O único freio na CI é o total do build passar de 8 MB.

## Tabela

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência (arquivo:linha) | Efeito no negócio (curto) |
|---|---|---|---|---|---|
| OLD-1128-01 | Valores BR ("R$ 1.500") lidos certo também no servidor | `docs/audit/2026-11-28_auditoria_tecnica_20_dimensoes.md:507` (#67, dado como corrigido) | ERRADO | `supabase/functions/_shared/number.ts:18-19`: "only dot => leave as-is" (1.500 vira 1,5). Usado em `normalize-freight-response/index.ts:79`, que grava `valor_cotado` em `:150-158`. Só o front foi corrigido: `src/lib/formatters.ts:99-100` | Cotação gravada 1000× menor; a decisão de frete sai errada |
| OLD-1128-02 | Toda edge com ação privilegiada exige usuário, papel ou segredo interno | 11-28:68 (#2), :923, :2069-2071 | ERRADO | Sem guarda no código: `normalize-freight-response/index.ts:19-22` (service_role), `:105-115` (OpenAI), update da cotação; `ocr-receipt-processor/index.ts:16-19,44-47,65-72`; também `geocode-address`, `get-weather-data`, `lalamove-tracking` e `predict-delays` (só rate limit). O relatório nomeia apenas lalamove-api, rodonaves-api, nexus-auto-healing e accuracy-meta-monitor | Com a chave pública do site qualquer um gasta OpenAI e Mapbox e reescreve cotações e comprovantes |
| OLD-1128-03 | Fechar autocadastro e Google sem domínio | 11-28:206 (#24), :613, :2073 | NÃO INICIADO | `src/pages/auth/AuthFormPanel.tsx:147-150` (aba "Criar Conta"); `src/integrations/lovable/index.ts:13-17` (OAuth google/apple); `supabase/config.toml` sem seção `[auth]`. A configuração do servidor não foi verificada | Um estranho cria conta e lê clientes e entregas |
| OLD-1128-04 | Teste de RLS que pega policy aberta (ficha 11-02 RESOLVIDO) | 11-28:234-238 (#28) | ERRADO | `tests/security/rls-access.spec.ts:107-110`: `insertRow(table, { dummy: "x" })` e `expect(status).toBeGreaterThanOrEqual(400)`. Um 400 de coluna inexistente passa. Não há teste com usuário logado | O "test:rls" verde não prova nada |
| OLD-1128-05 | Proteção contra força bruta no servidor | 11-28:78 (#4), :844, :877, :1972 | ERRADO | `src/pages/auth/authUtils.ts:7` (IP vem do ipify, no cliente), `:28,:31` (`{allowed:true}` em qualquer erro); `validate-login/index.ts:228-290` conta tentativas pelo `ip_address` do corpo; `log-login-attempt` sem guarda (rate limit em `:55-59`) | Robô de senha ignora o bloqueio; um atacante pode travar o login de outro IP |
| OLD-1128-06 | Erro de tela chega ao Sentry | 11-28:1551 | ERRADO | `src/components/common/WidgetErrorBoundary.tsx:31-58` só insere em `error_events`, com catch silencioso; envolve o conteúdo das páginas em `src/components/layout/MainLayout.tsx:104-106` | Quebra de tela fica invisível para o suporte |
| OLD-1128-07 | Web Vitals confiáveis (INP, sem duplicar) | 11-28:578 (#77) | ERRADO | `src/hooks/analytics/usePerformanceMonitor.ts:34-45` mede FID (substituído por INP), `:85-87` buffered; o hook é chamado 2× (`MainLayout.tsx:63` e `src/pages/Index.tsx:86`) | Painel de desempenho com números dobrados e sem a métrica atual |
| OLD-1128-08 | CSP sem curinga de script | 11-28:2072 | ERRADO | `index.html` (meta CSP): `script-src 'self' https://*.supabase.co …`. O relatório de hoje (07-19-R) não cita esse curinga | Qualquer projeto Supabase de terceiro pode servir JS aceito pelo site |
| OLD-1128-09 | Validar o token da Rodonaves antes de usar o cache | 11-28:529 (#70) | NÃO INICIADO | `supabase/functions/rodonaves-api/index.ts:163-169` guarda `data.access_token` por 290 min sem checar se veio | Uma resposta ruim da RTE derruba as chamadas por quase 5 h |
| OLD-1128-10 | Testes de regra de frete, OTIF e XP | 11-28:543 (#72) | NÃO INICIADO | `smart-carrier-selection/index_test.ts` é só smoke; o OTIF fica inline em `src/pages/PainelOTIF.tsx`; não há `supabase/tests` | Regressão em preço e KPI passa pela CI |
| OLD-1128-11 | Telas principais abaixo de 1 MB gz | 11-28:571 (#76) | NÃO INICIADO | `src/hooks/common/useExport.tsx:3-5` (jspdf, autotable e xlsx estáticos); `src/pages/Index.tsx:26,265` (mapa estático na home); gate só de 8 MB total em `.github/workflows/ci.yml:116-117` | Lentidão no 4G do motorista e do operador |
| OLD-1128-12 | Rodar zizmor e actionlint na CI | 11-28:1139 | INICIADO-ABANDONADO | Versões fixadas em `.github/toolchain.json:9-17` e comentários `# zizmor: ignore` em 4 workflows, mas nenhum workflow nem script os executa (grep em `.github/workflows`, `package.json`, `scripts`) | Erro de segurança em workflow (repo público) passa sem alarme |
| OLD-1128-13 | Avisar falha da main também quando cancela ou estoura tempo | 11-28:2399 | PARCIAL | `.github/workflows/notifica-falha-main.yml:30` (`conclusion == 'failure'` apenas) | Deploy cancelado na main não avisa ninguém |
| OLD-1128-14 | Regras de automação gravadas com os nomes que o motor entende | 11-28:164 (#18), :479 (#63), :2243 | PARCIAL | Servidor aceita `equals/not_equals/contains/...` (`supabase/migrations/20261203180000_motor_regras_servidor.sql:73-91`) e só as ações `send_notification/create_alert` (`:184`); o resto vira falha (`:219`). A auditoria viu no banco `equal`, `status_check`, `award_xp` e `award_coins`. Banco não conferido (ver Checar no banco) | Regras ativas nunca disparam, ou viram falha |
| OLD-1128-15 | Sincronização offline ligada à tela | 11-28:524-527 (#69) | INICIADO-ABANDONADO | `src/hooks/common/useOnlineStatus.tsx:100` (`useOfflineSync`); nenhum consumidor em `src/` | Ação feita sem sinal se perde |
| OLD-1128-16 | Backup lógico da produção e DR verdadeiro | 11-28:115 (#11), :346 (#44) | NÃO INICIADO | `scripts/ops/backup_origem.sh:2,20` copia só `hgicfqjayrjurivtygqf` (origem, morta: 11-28:1377); `docs/RUNBOOK_BACKUP.md:15` alega PITR sem prova. O relatório cobre só "restauração nunca testada" (10-06) | Perda do banco sem cópia própria |
| OLD-1128-17 | Contrato que obriga toda edge nova a ter auth | 11-28:923 | PARCIAL | `supabase/functions/_shared/edgeAuthContract.test.ts`: listas fixas `EXIGEM_REQUIRE_USER`, `EXIGEM_SEGREDO_INTERNO` e `EXIGEM_PAPEL`; uma função nova fora das listas não é cobrada | A próxima edge pode nascer aberta e a CI fica verde |
| OLD-1128-18 | Verificação de tipos nas edge functions | 11-28:1138 | PARCIAL | `tsconfig.json:40` exclui `supabase/functions`; `eslint.config.js:19` ignora `supabase`; o `deno test` em `ci-nexus.yml:89-102` checa só o grafo dos testes | Erro de tipo em ~16 mil linhas de edge só aparece em produção |
| OLD-1128-19 | Widget de saúde que reflete o real | 11-28:395 (#51), :1467 | PARCIAL | `src/components/dashboard/SystemHealthWidget.tsx:8,16-20` já usa a idade do heartbeat; mas `nexus-auto-healing/index.ts:76-80` ainda grava status fixo (relatório #27) | Queda pode aparecer como "operacional" |
| OLD-1128-20 | Gate de smoke Deno que reprova | 11-28:98 (#8), :185 (#21), :536 (#71) | IMPLEMENTADO | `.github/workflows/ci-nexus.yml:89-102` roda `deno test` sem `\|\| true`. Divergência: o workflow usa deno v1.x, e `.github/toolchain.json` fixa 2.9.5 | — |
| OLD-1128-21 | RPCs que o front chama liberadas para usuário logado | 11-28:515 (#68) | IMPLEMENTADO | `supabase/migrations/20261202200000_*.sql:53` (GRANT authenticated); chamadas em `LojaRecompensas.tsx:177`, `useSLOSnapshots.ts:109`, `useLongRunningQueries.ts:38`. Grant no banco a conferir | — |
| OLD-1128-22 | `mcp_exec` fora do schema público e com dono certo | 11-28:1052 | IMPLEMENTADO | Migration `20261202190500` (ficha 07-14). Estado no banco não conferido | — |
| OLD-1128-23 | Edges corrigidas: whatsapp-notification, db-health-snapshot, db-regression-monitor, external-db-bridge | 11-28:68, :73, :434, :497 | IMPLEMENTADO | `whatsapp-notification/index.ts:37`; `db-health-snapshot/index.ts:21-22`; `db-regression-monitor/index.ts:26-27`; `external-db-bridge/index.ts:144` (`requireRole(["admin"])`) | — |
| OLD-1128-24 | bitrix24-integration com auth | 11-28:68 | DESCOMISSIONAR | Auth já existe (`bitrix24-integration/index.ts:55`), mas a integração Bitrix24 sai: não investir | — |
| OLD-1120-01 | Telas com métrica inventada (SystemPulse, LiveStatusBar, modal Nexus, PostMortem, KPICard/Relatórios) | `docs/audit/2026-11-20_funcionalidades_nao_implementadas.md:110-114` (§3) | IMPLEMENTADO | Modal "Nexus Performance Engine" usa `shipments.length` (`LogisticsMapWidget.tsx:415-440`); `SystemPulse.tsx:24` lê checks reais; em `src/`, Math.random só gera IDs e nomes de arquivo. Resíduos já no relatório: #41 (DORA) e #44 (SystemPulse) | — |
| OLD-0902-01 | Tornar o repositório privado (P0) | `docs/audit/2026-09-02_auditoria_tecnica_22_dimensoes.md:241` | BLOQUEADO | AGENTS.md registra `visibility: public` em 2026-11-23. Decisão do dono; o relatório só cita varredura de segredos (1128-09/30) | Toda a lógica e os endpoints abertos ficam indexáveis |
| OLD-0902-02 | Zerar CVEs de dependência de produção | 09-02 (seção dependências) | IMPLEMENTADO | `npm audit --omit=dev` = "found 0 vulnerabilities" (xlsx → `npm:xlsx-js-style@1.2.0`) | — |
| OLD-ADR-0001 | Decimal.js em todo cálculo financeiro | `docs/adr/0001-strict-ts-financial-integrity.md:9` | PARCIAL | Usado só em `src/components/freight/FreightAudit.tsx` e `src/hooks/logistics/useFreightQuotation.tsx`; conciliação e edges usam float | Centavos podem divergir em conciliação e fatura |
| OLD-ADR-0008 | Código organizado por domínio em `src/features/` | `docs/adr/0008-*.md:13` | PARCIAL | `src/features/` tem só analytics, db-observability, incidents e preferences | Mudança espalhada por pastas genéricas (custo de manutenção) |
| OLD-ADR-0012/0013 | Observabilidade de banco e kill-switch do monitor | `docs/adr/0012-*.md`, `0013-*.md` | IMPLEMENTADO | `src/features/db-observability/*`; rota `/admin/db-health` em `src/App.tsx:201`; kill-switch em `db-regression-monitor/index.ts:7-8,45-59` | — |
| OLD-QA-R07 | Importação diz quais linhas falharam e guarda o histórico | `docs/qa/03-ACHADOS.md:1068-1072` (R-07) | IMPLEMENTADO | `src/pages/ImportacaoMassa.tsx:144-161` refaz linha a linha; o histórico vai para `audit_logs` (`:181-192,221`) | — |
| OLD-QA-A09 | `ingest-biosync` com produtor real | `docs/qa/01-INVENTARIO.md:211,241` | INICIADO-ABANDONADO | `inventario/estado/edges.json` (sem_chamador: health, ingest-biosync); os dados que ela grava são lidos em `MapaRotas.tsx:157-167` e `useBiometricAnomalies.ts:20`. É a raiz da telemetria fictícia do #19 do relatório | Tela de mapa depende de função que ninguém alimenta |
| OLD-README-01 | README fiel ao projeto | `README.md:3,14,28,56` | ERRADO | O badge e o `git clone` apontam para `adm01-debug/loggi-flow` (o repo é `Loggi_Flow_V2`); "tempo real" anunciado em coletas e no dashboard | Quem chega pelo repo público clona o projeto errado |
| OLD-CHANGELOG-01 | Changelog acompanha as entregas | `CHANGELOG.md:8` | ERRADO | Última versão [1.1.0] em 2026-09-02; `package.json:4` diz `"version": "0.0.0"` | Não há registro do que foi para produção em 3 meses |
| OLD-INV-01 | Inventário de estado como fonte | `inventario/estado/contagens.json` | OBSOLETO | Foto de 2026-11-30: 43 edges, 272 migrations, 61 rotas. Hoje são 44 edges (AGENTS.md) e 296 migrations | Agente que confiar nele conta errado |
| OLD-1128-25 | Login Google tratado como pendência ("provedor não confirmado", 07-20) | 11-28:2073 | ERRADO | O relatório de hoje põe 07-20 como "provedor não confirmado", mas a auditoria de 11-28 viu `providers ['email','google']` em `auth.users`, e o código chama `signInWithOAuth` (`src/integrations/lovable/index.ts:13-17`) | O Google já está aberto: é risco ativo, não pendência |

## Divergências com o relatório de 2026-12-05

1. **"10 edge functions aceitam qualquer um" (4a, 07-06/1128-01) está subestimado.** O relatório nomeia 4. No código, sem nenhuma guarda há 14: accuracy-meta-monitor, check-password-breach, geocode-address, get-weather-data, health, lalamove-api, lalamove-tracking, log-login-attempt, nexus-auto-healing, normalize-freight-response, ocr-receipt-processor, predict-delays, rodonaves-api e validate-login. Algumas são públicas de propósito (health, check-password-breach, validate-login e log-login-attempt). As de maior risco omitidas são normalize-freight-response e ocr-receipt-processor (chave mestra + OpenAI + escrita).
2. **Ficha 11-28 #67 ("R$ 1.500" lido como R$ 1,50) foi fechada como resolvida, e o relatório não reabre.** A correção ficou só no front (`src/lib/formatters.ts`). A edge usa `_shared/number.ts`, ainda sem o caso do milhar.
3. **A ficha 11-02 (teste de RLS) está marcada RESOLVIDO e o relatório não a lista entre as "com resíduo".** A pré-condição foi consertada, mas a asserção continua impossível de falhar (`rls-access.spec.ts:107-110`).
4. **"07-20: provedor Google não confirmado" (3, Acesso)** contradiz a evidência de 11-28:2073, que mediu `google` em `auth.users`. Deve sair de "Paralisado" e virar risco ativo, junto com o autocadastro (11-28 #24, ausente do relatório).
5. **Backup (10-06):** o relatório fala só em restauração não testada. Falta dizer que **não existe backup próprio da produção**: o script versionado copia o banco antigo, que não resolve mais (11-28:1377).
6. **CSP (07-19-R):** o relatório cita lovable, gpteng e ipify, mas não `https://*.supabase.co` em `script-src`, que é o curinga mais perigoso.
7. **Força bruta (11-28 #4):** o relatório cobre só o 2FA (07-01/1128-04). O lockout feito no cliente, com IP informado pelo cliente e fail-open, não aparece.
8. **Bundle (#76)** aparece só como "bundle pesado" nos planos especulativos (4b, linha 355). É achado verificado de 11-28 e deveria estar no backlog real (4a).
9. **Sentry (1128-55):** o relatório trata só de DSN, release e source map. O `WidgetErrorBoundary`, que pega a maioria dos erros de tela, não chega ao Sentry nem com o DSN configurado.
10. **Gate Deno:** o relatório não registra que #8/#21/#71 foram consertados (o `|| true` saiu). Também não registra a divergência de versão: o workflow usa deno v1.x, e `toolchain.json` fixa 2.9.5.

## Checar no banco

Projeto `jvfhclubfpxrtrrazrgr`, MCP `SUPABASE - LOGGI FLOW V2 - MCP`, só leitura.

- `public.business_rules`: valores distintos de `conditions[*].operator`, `trigger_event` e `actions[*].type` nas regras com `is_active = true`. Conferir se algum usa `equal`, `not_equal`, `status_check`, `award_xp`, `award_coins` ou `whatsapp_notification`, que o motor do servidor não reconhece (OLD-1128-14).
- `public.business_rule_executions` (ou a tabela de log do motor): falhas recentes com `error_message` "acao ... nao executada no servidor".
- `cron.job` id 99 / `predict-delays-every-30min` e `net._http_response`: status HTTP das últimas 24 h. A auditoria viu 100% de 401, e `config.toml:7-8` mantém `verify_jwt = true` (11-28 #34/#50).
- `cron.job` e `net._http_response` em geral: respostas ≥400 nas últimas 24 h, por job (11-28:1053).
- `public.record_heartbeat` / `public.system_heartbeat`: se algum escritor ainda grava `status` fixo (`nexus-auto-healing` com 'database').
- `has_function_privilege('authenticated', …, 'EXECUTE')` para `public.rte_rollup_slo_daily(date)`, `public.cancel_long_running_query(integer, boolean)` e `public.purchase_reward(uuid)` (OLD-1128-21).
- `public.mcp_exec(text)` e `public.mcp_exec_many(text[])`: schema, dono e `EXECUTE` para anon/authenticated (OLD-1128-22).
- `auth.users`: providers distintos (google ativo?); e configuração de signup do GoTrue (`disable_signup`) pelo painel ou por `GET /auth/v1/settings` (OLD-1128-03).
- Trigger `on_auth_user_created` → `public.handle_new_user`: papel padrão atribuído (`user`?) e o que esse papel lê (policies SELECT em `entregas`, `coletas`, `clientes`).
- `public.login_attempts`: policies de INSERT/SELECT; contagem de linhas contra o número de sessões em `auth.sessions` (OLD-1128-05).
- `public.error_events`: policy de INSERT (o `WidgetErrorBoundary` grava como usuário) e volume recente (OLD-1128-06).
- `public.audit_logs`: policy de INSERT para `authenticated` (o histórico da importação depende dela, OLD-QA-R07); e a policy "Users can view their organization's audit logs" (11-28:1221).
- `public.profiles.organization_id`: se o próprio usuário pode fazer UPDATE nessa coluna (11-28:1221, escalada para logs de outra organização).
- `public.automation_audit_logs`: quem tem SELECT, já que o payload traz nome, endereço e rastreio (11-28:1220).
- `supabase_migrations.schema_migrations` com versão `20261125162000` e `pg_indexes` dos 4 índices redundantes que ela derruba (QA P-06).
- `reloptions` (fillfactor), `pg_statistic_ext` e cron `reindex-hot-indexes-weekly` (ADR-0010/0011).
- `ALTER ROLE … SET statement_timeout` para `authenticated` e `anon` (ADR de tuning).
- Os 27 jobs de `docs/ops/cron_jobs_origem.json`: quais existem em `cron.job` no destino.
- `auth.users` com e-mail `adm01@…`: migrado e com papel admin (OLD-0831).
- `public.coletas.created_by`, `public.fretes_internos.created_by` e `data_criacao`: colunas legadas ainda presentes? (08-31, Fase 5).
- Tabela `public.user_streak` (ou equivalente): existe e tem escritor? (README e 08-01 anunciam streak).
- Edge publicada `get-mapbox-token` sem código no repo, e tabelas sem leitor `public.organizations` e `public.freight_webhooks` (`inventario/estado/banco.json`). A lista de functions publicadas vem da Management API, não do SQL.
