# Varredura de órfãos em `src/` — 2026-12-17

Pergunta do dono: o que foi criado ou extraído em `src/` e nunca foi ligado ao
sistema (o padrão "o módulo existe e nada o consome").

Commit medido: `6aab0cc` (main de 2026-12-17). O inventário bruto fica em
`.orfaos/inventario.json` (fora do git, por `.git/info/exclude`), regerável com
`node .orfaos/scan.mjs` — o scanner também está lá, não é versionado.

## Método

Grafo de imports a partir de `src/main.tsx` (único `<script type="module">` do
`index.html:109`), resolvendo o alias `@/` do `tsconfig.json` e do
`vite.config.ts:107-109`, `import()`/`lazy` e `require`. Duas regras do pedido:

- **Barril não conta como uso**: um `index.ts` que só re-exporta é atravessado
  por símbolo — quem importa `{ A }` de um barril alcança só o arquivo que
  exporta `A`, não os outros 40.
- **Teste não conta como uso**: arquivo consumido apenas por `*.test.tsx`,
  `tests/` ou `scripts/` continua órfão (fica marcado como tal).

Órfão = arquivo de produção de `src/` inalcançável por essas entradas, incluindo
ilhas (órfão importado só por órfão ou só por barril morto).

## Números

|                                        |        |
| -------------------------------------- | ------ |
| arquivos `.ts/.tsx` em `src/`          | 1370   |
| de teste                               | 471    |
| de produção (sem teste e sem `.d.ts`)  | 898    |
| alcançáveis a partir de `src/main.tsx` | 829    |
| **órfãos**                             | **69** |

Por categoria: **A** (feature perdida) 1 · **B** (duplicata/substituído) 20 ·
**C** (morto) 30 · **D** (intencional) 18.

Por pasta: `components/ui` 20 (B:3 C:1 D:16) · `components/common` 8 (B:7 C:1) ·
`lib/rodonaves` 4 (C:3 D:1) · `hooks/common` 3 (B:3) · `components/onboarding` 2 ·
`components/security` 2 · `hooks/data` 2 (C:2) · `lib` 2 · e 26 pastas com 1 cada,
quase sempre o próprio `index.ts`.

Confirmação por grep do especificador exato de cada arquivo (`node .orfaos/verificar.mjs`):
67 dos 69 sem nenhum consumidor vivo. Os 2 restantes
(`lib/rodonaves/coletaCriada.ts`, `lib/rodonaves/malhaCep.ts`) só aparecem no
barril vivo `src/lib/rodonaves/index.ts` via `export *`, e nenhum dos 9 símbolos
que eles exportam tem consumidor fora de `src/lib/rodonaves/`.

## Reconferência — 2026-12-17 (fim do dia, main `dba8fee`)

O relatório acima foi escrito no meio do dia e envelheceu em horas: parte das PRs que ele cita como
abertas já foi mergeada e os 5 órfãos "religados" por elas já voltaram a ter consumidor. Reconferi os
18 arquivos A/B/D um a um, com o especificador exato de import:

| arquivo                                               | agora                        | prova                                                                                                                                                           |
| ----------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/hooks/integrations/useExternalDbBridge.tsx`      | **vivo** (era o único **A**) | `src/pages/admin/BancoExterno.tsx:4,78` — a PR #1183 foi mergeada em 2026-12-17T09:47Z                                                                          |
| `src/components/onboarding/WelcomeModal.tsx`          | **removido**                 | PR #1200: nada importava (só ele mesmo); o texto útil passou para a view `welcome` do `OnboardingWizard`                                                        |
| `src/components/common/DeleteButton.tsx`              | órfão                        | só aparece em `BulkActions.test.tsx:113` como `vi.mock` — teste não conta como uso                                                                              |
| `src/components/common/EmptyStatePresets.tsx`         | órfão                        | 0 importadores                                                                                                                                                  |
| `src/components/common/ExportButton.tsx`              | órfão                        | 0 importadores                                                                                                                                                  |
| `src/components/common/LoadingSpinner.tsx`            | órfão                        | 0 importadores                                                                                                                                                  |
| `src/components/common/SearchInput.tsx`               | órfão                        | 0 importadores                                                                                                                                                  |
| `src/components/common/StatusBadge.tsx`               | órfão                        | 0 importadores                                                                                                                                                  |
| `src/components/common/statusHelpers.ts`              | órfão                        | 0 importadores (só existia para o `StatusBadge`)                                                                                                                |
| `src/components/security/MFAEnroll.tsx`               | órfão                        | 0 importadores; o vivo é `TwoFactorSetup`                                                                                                                       |
| `src/components/ui/sidebar.tsx`                       | órfão                        | único importador do shadcn é `hooks/ui/use-mobile`; a barra viva é `layout/AppSidebar.tsx`                                                                      |
| `src/components/ui/toast.tsx`                         | órfão                        | o app usa `sonner` (`App.tsx`)                                                                                                                                  |
| `src/components/ui/use-toast.ts`                      | órfão                        | idem                                                                                                                                                            |
| `src/features/analytics/hooks/useAnalyticsFeature.ts` | órfão                        | mesma RPC de `hooks/analytics/useAnalytics.tsx:62`                                                                                                              |
| `src/hooks/common/useBulkActions.ts`                  | órfão                        | o vivo é `components/common/BulkActions.tsx` (11 telas)                                                                                                         |
| `src/hooks/common/useImportData.ts`                   | órfão                        | o vivo é `CSVImporter`/`ExcelImporter`                                                                                                                          |
| `src/hooks/common/useSearch.ts`                       | órfão                        | o vivo é `GlobalSearch`                                                                                                                                         |
| `src/hooks/ui/use-mobile.tsx`                         | **vivo por dentro do órfão** | só `ui/sidebar.tsx` (órfão) e o barril `hooks/index.ts` o alcançam; o teste `useMediaQuery.test.ts:208` garante que ele devolve o mesmo hook do `useMediaQuery` |
| `src/lib/schemas/common.ts`                           | órfão                        | duplica `lib/validations.ts`                                                                                                                                    |

Conclusão: **15 órfãos reais** seguem na `main`, todos da categoria B ou D (duplicata/substituído ou
intencional), nenhum é funcionalidade perdida. O único A foi ligado pela #1183. `use-mobile` fica porque é
a ponte testada para `useMediaQuery`; se `sidebar.tsx` sair, ele sai junto.

Não removi nenhum nesta rodada: são todos "duplicata de algo vivo" e a decisão de apagar é do dono por
regra — o registro de que estão sem consumidor é o que faltava.

## Rotas sem caminho até elas

Nenhuma. São 91 rotas em `src/lib/routes.ts`; só `/perfil` e `/configuracoes` não
têm `section` de menu, e as duas têm entrada: `Header.tsx:245`,
`GlobalSearch.tsx:256`, `AppSidebar.tsx:487`, `MobileBottomNav.tsx:83`.
Nenhuma página sem rota: os 23 arquivos de `src/pages/**` ausentes de
`rotasComElemento.ts` são subcomponentes de telas roteadas.

## Tabela — os 69 órfãos

> Desfecho de cada linha: os 30 **C** foram removidos (PR #1181); o único **A**
> foi mergeado (#1183) e hoje tem tela — ver "Reconferência" abaixo; os **B**/**D**
> seguem como relatório, com o estado de cada um reconferido na mesma seção.

| arquivo                                                     | cat | evidência                                                                                                                                                                                                                                                                          | destino                                                                                         |
| ----------------------------------------------------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `src/hooks/integrations/useExternalDbBridge.tsx` (37L)      | A   | hook pronto para a edge external-db-bridge (existe em supabase/functions/external-db-bridge) e nenhuma tela o chama; docs/pendencias/05-10-external-db-bridge.md item 3 registra explicitamente "decisao do dono: ligar useExternalDbBridge a uma tela ou remover function + hook" | BLOQUEADO — decisao do dono (AGENTS.md: arquitetura/infra e seguranca nao se decidem no agente) |
| `src/components/common/DeleteButton.tsx` (37L)              | B   | o vivo e ConfirmDialog/ConfirmProvider (useConfirm), usado em FreightTableManager.tsx, PickupDialog.tsx, RTEPickupActions.tsx e outros                                                                                                                                             | so relatorio                                                                                    |
| `src/components/common/EmptyStatePresets.tsx` (31L)         | B   | o vivo e src/components/common/EmptyState.tsx (DespacharCotacao.tsx, FreightTableManager.tsx, AlertasCustoRestrito.tsx)                                                                                                                                                            | so relatorio                                                                                    |
| `src/components/common/ExportButton.tsx` (70L)              | B   | o vivo e src/components/common/DataExporter.tsx + hooks/common/useExport.tsx (AuditTrailViewer.tsx, MEEtiquetasPanel.tsx)                                                                                                                                                          | so relatorio                                                                                    |
| `src/components/common/LoadingSpinner.tsx` (37L)            | B   | o vivo e ui/skeleton + Loader2 do lucide (DashboardExecutivo.tsx, GestaoBox.tsx, RastreamentoMotorista.tsx)                                                                                                                                                                        | so relatorio                                                                                    |
| `src/components/common/SearchInput.tsx` (99L)               | B   | o vivo e src/components/common/FilterBar.tsx (FreightTableManager.tsx, AuditTrailViewer.tsx, GestaoBox.tsx)                                                                                                                                                                        | so relatorio                                                                                    |
| `src/components/common/StatusBadge.tsx` (43L)               | B   | cada tela mantem o proprio mapa de status (Envios.tsx, PickupDetailsDialog.tsx, ExpeditionDetailsDialog.tsx); nenhuma usa este                                                                                                                                                     | so relatorio                                                                                    |
| `src/components/common/statusHelpers.ts` (82L)              | B   | so existe para o StatusBadge acima (unico importador)                                                                                                                                                                                                                              | so relatorio                                                                                    |
| `src/components/onboarding/WelcomeModal.tsx` (283L)         | B   | a tela de boas-vindas viva e a view "welcome" do OnboardingWizard (src/components/onboarding/OnboardingWizard.tsx:183-221), montado em MainLayout.tsx:141                                                                                                                          | so relatorio                                                                                    |
| `src/components/security/MFAEnroll.tsx` (253L)              | B   | o vivo e TwoFactorSetup, montado em Profile.tsx:341, Configuracoes.tsx:434 e Seguranca.tsx:137                                                                                                                                                                                     | so relatorio                                                                                    |
| `src/components/ui/sidebar.tsx` (769L)                      | B   | 769 linhas do sidebar shadcn; a barra viva e src/components/layout/AppSidebar.tsx (usada por MainLayout)                                                                                                                                                                           | so relatorio                                                                                    |
| `src/components/ui/toast.tsx` (112L)                        | B   | substituido por sonner: src/App.tsx:2 importa Toaster de @/components/ui/sonner                                                                                                                                                                                                    | so relatorio                                                                                    |
| `src/components/ui/use-toast.ts` (4L)                       | B   | idem toast.tsx (sonner e o vivo)                                                                                                                                                                                                                                                   | so relatorio                                                                                    |
| `src/features/analytics/hooks/useAnalyticsFeature.ts` (36L) | B   | src/features/analytics/hooks/useAnalyticsFeature.ts:9 e src/hooks/analytics/useAnalytics.tsx:62 chamam a mesma RPC get_monthly_analytics; o vivo e useAnalytics (usado em telas)                                                                                                   | so relatorio                                                                                    |
| `src/features/analytics/index.ts` (4L)                      | B   | barril da feature duplicada por src/hooks/analytics/useAnalytics.tsx:62 (mesma RPC get_monthly_analytics)                                                                                                                                                                          | so relatorio                                                                                    |
| `src/features/analytics/types/index.ts` (19L)               | B   | tipos so da feature duplicada acima                                                                                                                                                                                                                                                | so relatorio                                                                                    |
| `src/hooks/common/useBulkActions.ts` (164L)                 | B   | o vivo e src/components/common/BulkActions.tsx, usado por 11 telas (Clientes, Envios, Transportadoras, Ocorrencias, Notificacoes, GestaoBox, AlertasCusto, FretesInternos, Fornecedores, AuditTrailViewer, FreightTableManager)                                                    | so relatorio                                                                                    |
| `src/hooks/common/useImportData.ts` (228L)                  | B   | o vivo e CSVImporter.tsx/ExcelImporter.tsx + os schemas proprios de ImportacaoMassa.tsx:36-48                                                                                                                                                                                      | so relatorio                                                                                    |
| `src/hooks/common/useSearch.ts` (116L)                      | B   | o vivo e useGlobalSearch (src/components/search/GlobalSearch.tsx)                                                                                                                                                                                                                  | so relatorio                                                                                    |
| `src/hooks/ui/use-mobile.tsx` (7L)                          | B   | o proprio arquivo declara que e so o caminho antigo para useIsMobile de @/hooks/common/useMediaQuery (src/hooks/ui/use-mobile.tsx:1-6)                                                                                                                                             | so relatorio                                                                                    |
| `src/lib/schemas/common.ts` (53L)                           | B   | duplica o que src/lib/validations.ts ja oferece (transportadoraSchema, enderecos, status)                                                                                                                                                                                          | so relatorio                                                                                    |
| `src/components/accessibility/index.ts` (15L)               | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/achievements/index.ts` (12L)                | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/ai/index.ts` (5L)                           | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/analytics/index.ts` (5L)                    | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/audit/index.ts` (5L)                        | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/auth/index.ts` (6L)                         | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/automation/index.ts` (5L)                   | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/box/index.ts` (6L)                          | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/common/index.ts` (57L)                      | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/layout/index.ts` (8L)                       | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/notifications/index.ts` (8L)                | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/onboarding/index.ts` (10L)                  | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/predictions/index.ts` (10L)                 | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/pwa/index.ts` (5L)                          | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/reports/index.ts` (5L)                      | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/rodonaves/index.ts` (17L)                   | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/scanner/index.ts` (6L)                      | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/search/index.ts` (5L)                       | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/security/index.ts` (21L)                    | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/shipping/index.ts` (2L)                     | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/ui/index.ts` (92L)                          | C   | barril so citado por script de contexto (scripts/ai-context/cenarios.mjs); nenhuma tela importa de `@/components/ui`                                                                                                                                                               | so relatorio                                                                                    |
| `src/hooks/data/useMemoizedQuery.ts` (22L)                  | C   | wrapper de useQuery com QUERY_STALE_TIME que nenhuma tela adotou; sem equivalente vivo e sem proposito hoje                                                                                                                                                                        | so relatorio                                                                                    |
| `src/hooks/data/useResilientMutation.ts` (36L)              | C   | wrapper de mutation com CircuitBreaker que nenhuma tela adotou (o breaker vivo entra por services/base/BaseService.ts)                                                                                                                                                             | so relatorio                                                                                    |
| `src/hooks/rodonaves/index.ts` (12L)                        | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/lib/index.ts` (91L)                                    | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/lib/maps/index.ts` (3L)                                | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/lib/rodonaves/coletaCriada.ts` (7L)                    | C   | reexport no front do _shared/coletaCriada.ts da edge; quem usa a regra e supabase/functions/rodonaves-api/index.ts:192, nenhuma tela                                                                                                                                               | so relatorio                                                                                    |
| `src/lib/rodonaves/comprovanteValidacao.ts` (11L)           | C   | reexport no front do _shared/comprovanteValidacao.ts; a validacao roda na edge (rodonaves-api/index.ts:2087-2091) e a tela ja mostra o resultado vindo dela (RTEDeliveryReceipts.tsx:247)                                                                                          | so relatorio                                                                                    |
| `src/lib/rodonaves/malhaCep.ts` (13L)                       | C   | reexport no front da malha de CEP da edge; nenhuma tela consome esses simbolos                                                                                                                                                                                                     | so relatorio                                                                                    |
| `src/utils/index.ts` (34L)                                  | C   | barril index.ts que ninguem importa; o repo importa por caminho completo (`@/components/...`). Mesmo achado de 2026-12-05: docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md UI-Morto-06                                                                            | so relatorio (AGENTS.md: nao deletar o que nao foi pedido)                                      |
| `src/components/ui/accordion.tsx` (53L)                     | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/aspect-ratio.tsx` (6L)                   | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/breadcrumb.tsx` (91L)                    | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/carousel.tsx` (260L)                     | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/chart.tsx` (330L)                        | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/context-menu.tsx` (179L)                 | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/drawer.tsx` (94L)                        | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/form.tsx` (178L)                         | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/hover-card.tsx` (28L)                    | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/menubar.tsx` (208L)                      | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/navigation-menu.tsx` (129L)              | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/pagination.tsx` (82L)                    | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/radio-group.tsx` (37L)                   | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/resizable.tsx` (47L)                     | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/toggle-group.tsx` (50L)                  | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/components/ui/toggle.tsx` (44L)                        | D   | componente shadcn vendorizado pelo CLI (components.json), nunca instanciado; nao e feature perdida nem duplicata                                                                                                                                                                   | so relatorio                                                                                    |
| `src/lib/redirecionamentos.ts` (33L)                        | D   | mapa de enderecos antigos usado pelo contrato tests/contracts/redirecionamentos-rotas.spec.ts, que guarda a paridade com src/lib/routes.ts:138-156 (os mesmos 17 enderecos). Fixture de teste, nao feature                                                                         | so relatorio                                                                                    |
| `src/lib/rodonaves/fretesAvulsos.ts` (2L)                   | D   | reexport usado so pelo proprio teste de paridade src/lib/rodonaves/fretesAvulsos.test.ts                                                                                                                                                                                           | so relatorio                                                                                    |

## O que foi feito

### LIGADO — validação de cadastro (PRs #1178 e #1182)

Não é um dos 69 (o arquivo é alcançável pelos formatadores), mas é o mesmo
defeito no nível de símbolo e o de maior efeito: `clienteSchema`,
`fornecedorSchema` e `freteInternoSchema` (`src/lib/validations.ts:54-180`)
existiam desde o início com consumidor **só em teste**. As telas conferiam
apenas dois campos vazios, então CNPJ com dígito verificador errado, e-mail,
CEP, UF e telefone inválidos entravam no cadastro (achado `UI-Cadastros-01` +
`UI-Morto-04` de `docs/audit/2026-12-05_auditoria_exaustiva/C_telas_e_navegacao.md`).

Ligado em `Clientes.tsx`, `Fornecedores.tsx` e `FretesInternos.tsx`: o clique de
salvar passa pelo schema, o diálogo mostra os motivos por campo e nada é gravado
quando falha. Cadastro novo usa o schema inteiro; a edição usa só as regras de
formato (`schema.pick`), para registro antigo com endereço curto no banco seguir
editável.

`entregaSchema` fechou a quarta tela na PR #1182: o botão Criar de Envios só
conferia se o endereço estava vazio, então "Rua A" virava entrega. Cliente e
transportadora seguem opcionais — os selects guardam `""` e `semSelecaoVazia`
troca por `undefined` antes da conferência, senão o `.uuid()` do schema passaria
a exigir os dois.

`transportadoraSchema` ficou de fora de propósito: seus campos (`nome`, `email`,
`telefone`, `uf`, `website`) não existem no formulário real
(`src/pages/TransportadorasForm.schema.ts` usa `razao_social`, `email_comercial`,
`whatsapp_operacional`), então ligá-lo exigiria reescrever o schema — é
duplicata, não feature perdida.

### AGUARDANDO APROVAÇÃO — `useExternalDbBridge` (PR #1183, aberta)

Único item **A** da tabela. O primeiro registro deste documento o deixou como
BLOQUEADO; depois a ligação foi escrita e aberta em PR, mas **a PR não foi
mergeada**, então na `main` o hook segue órfão. Na branch da PR a ligação está
completa: a tela
`src/pages/admin/BancoExterno.tsx` faz consulta de leitura pela ponte, com rota
`/admin/banco-externo` (`src/lib/routes.ts`, `requiresAdmin: true`), alvo
`AdminBancoExterno` em `src/lib/rotasComElemento.ts` e entrada "Banco Externo"
em `adminItems` (`src/components/layout/menuSections.ts`), com os estados de
carregando, erro e vazio.

No caminho apareceram dois defeitos que a falta de consumidor escondia: o hook
mandava `operation` onde a function exige `action`
(`supabase/functions/external-db-bridge/index.ts`, `requireEnum(body, "action", ...)`)
e `filters` como objeto onde ela exige array de `{column, operator, value}`.
Qualquer chamada voltaria 422. O hook agora segue o contrato e expõe o `message`
do corpo do erro, que `functions.invoke` resume como "non-2xx status code".

A PR **fica aberta** por dois motivos, nesta ordem: o squash-merge foi recusado
pelo controle de ações da sessão (`Permission for this action was denied by the
Claude Code auto mode classifier`), com os 14 checks verdes e sem conflito; e,
mesmo sem isso, escolher entre ligar e remover a ponte com o banco de um terceiro
é decisão de arquitetura, que o `AGENTS.md` manda trazer ao dono. A
função já exigia papel admin e allowlist fail-closed desde 2026-12-02, e a PR não
toca function, migration nem secret. O que ainda depende do dono são os secrets
`EXTERNAL_DB_ALLOWED_TABLES` e `EXTERNAL_DB_ALLOWED_RPCS`: vazios, a ponte nega
tudo e a tela mostra "nenhuma tabela é permitida".

### C — os 30 itens mortos saíram (PR #1181)

O primeiro registro deste documento dizia que B, C e D só entrariam no relatório.
Depois o dono aprovou apagar em bloco os **30 itens C**: 24 barris `index.ts` que
nenhum arquivo importa, 2 wrappers de query/mutation que nenhuma tela adotou, 3
reexports no front de regras que só rodam na edge e 1 barril de hooks. São os
mesmos itens **UI-Morto-06** da auditoria de 2026-12-05, que seguiam no repo 12
dias depois. Dois arquivos vivos perderam só as linhas de reexport do que saiu
(`src/hooks/index.ts` e `src/lib/rodonaves/index.ts`).

### Só relatório — B e D

38 itens (20 B + 18 D). Nada foi tocado neles: _"B, C e D só entram no
relatório: não delete, não refatore, não renomeie nada."_

### Re-scan depois dos itens tratados

```
node .orfaos/scan.mjs
{ "srcFilesAll": 1374, "srcTestFiles": 474, "srcProdFiles": 899,
  "reachableProd": 831, "orphans": 68 }
```

`useExternalDbBridge.tsx` saiu da lista de órfãos e a tela nova
(`src/pages/admin/BancoExterno.tsx`) nasceu alcançável. O re-scan rodou **antes**
do merge da remoção dos 30 C, então o total de produção ainda os inclui.

Na `main` depois dos merges o scan dá outro número, porque a PR #1183 não entrou:

```
node .orfaos/scan.mjs
{ "srcFilesAll": 1343, "srcTestFiles": 474, "srcProdFiles": 868,
  "reachableProd": 829, "orphans": 39 }
node .orfaos/classificar.mjs
{ B: 20, D: 18, A: 1 }
```

Os 39 são os 69 menos os 30 C removidos. O **A** deixou de estar na conta: a
#1183 foi mergeada e `useExternalDbBridge.tsx` hoje é chamado por
`src/pages/admin/BancoExterno.tsx`. O estado atual de cada B/D está na seção
"Reconferência" abaixo.

## Não verificado

- **Commit/PR de origem de cada órfão**: o clone desta sessão é raso
  (`git rev-parse --is-shallow-repository` = `true`, 50 commits), então
  `git log --diff-filter=A` atribui todos ao commit mais antigo disponível.
  A origem usada aqui é a auditoria de 2026-12-05, não o histórico.
- **Comportamento em navegador**: nenhum navegador nesta sessão. A prova das PRs
  #1178, #1182 e #1183 é teste de componente com o cliente Supabase dublado.
- **RLS das tabelas tocadas**: o MCP do banco oficial
  (`SUPABASE - LOGGI FLOW V2 - MCP`) não está nesta sessão, então nenhuma policy
  foi conferida ao vivo. Nenhuma das PRs muda acesso a banco.
- **Valor dos secrets `EXTERNAL_DB_ALLOWED_*` em produção** (herdado de
  `docs/pendencias/05-10-external-db-bridge.md`).

## Como repetir

```bash
node .orfaos/scan.mjs        # grafo + inventário em .orfaos/inventario.json
node .orfaos/classificar.mjs # aplica a classificação A/B/C/D desta varredura
node .orfaos/verificar.mjs   # grep do especificador exato de cada órfão
```

Os três scripts ficam fora do git (`.git/info/exclude`), como o pedido definiu;
este documento é o registro durável do resultado.
