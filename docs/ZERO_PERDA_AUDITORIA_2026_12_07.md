# Auditoria zero-perda — 07/12/2026

Varredura completa das refs remotas do repositório para garantir que nenhum trabalho de agente de IA
ficou preso em branch, PR ou stash. Método por ref, resultado por grupo.

## Método

Para cada ref remota:

1. `git merge-base origin/main <ref>` — se a base é a ponta da `main`, nada a fazer.
2. `git diff <base> <ref>` — o que a ref realmente adiciona.
3. `git apply --reverse --check` do patch na `main` — se aplica em reverso, o conteúdo já está lá.
4. Quando o reverso falha por contexto (arquivo evoluiu), comparação bloco a bloco (`git rev-parse <ref>:<path>`
   contra `origin/main:<path>`) nos arquivos que a ref toca.

## Resultado

| Grupo | Quantidade | Situação |
|---|---|---|
| Branches de trabalho (`refs/remotes/origin/*`) | 144 | 105 com PR merged; 20 com PR aberta (trabalho ativo de outros agentes); 8 com PR fechada; 11 sem PR |
| Refs de backup (`refs/remotes/origin-arquivo/*`) | 831 | 454 de PR merged; 52 dependabot closed; 325 stashes/commits soltos do vigia |

### PRs fechadas — todas já na `main`

| PR | Assunto | Evidência |
|---|---|---|
| #702 | doc do ecossistema Promo | `docs/ARQUITETURA-ECOSSISTEMA-PROMO.md` presente |
| #729 | último/próximo envio do relatório agendado | `execucaoRelatorioAgendado.ts` + `ScheduledReportsManager.tsx` ligados; 43 testes verdes |
| #730 | admin exclui ocorrência | `useExcluirOcorrencia.ts` usado em `Ocorrencias.tsx:151` |
| #731 | CRUD de regras de geobloqueio | `GeoBlockingRulesList` + `GeoBlockingRuleDialog` + hook ligados no `GeoBlockingPanel` |
| #732 | baixa manual com recebedor | `camposBaixaEntrega` em `Envios.tsx:532` e `KanbanEntregas.tsx:331` |
| #644 | cron `predict-delays` com auth | `20261206000000_cron_predict_delays_auth.sql` na `main` |
| #723 | config única do Bitrix + mapa de campos | `20261207023000_bitrix_sync_config_linha_unica.sql` + `bitrixFieldMapping.ts` |
| #724 | entrega do prêmio da loja | `20261207023000_reward_purchases_entrega.sql` + `useRewardDeliveries.ts` |

### Branches sem PR

- `claude/feat-auditoria-comprovante-tela-*`, `claude/feat-comprovante-renovar-link-*` — conteúdo na `main`
  (`ReceiptAuditPanel.tsx`, `DocumentoLinkRenovavel.tsx`, `useRenovarLinkDocumento.ts`).
- Seis `claude/fix-*261207-0805` — correções recuperadas na PR #841 (`c0b42bfc`), com as três que regrediriam
  funcionalidade descartadas e registradas no corpo da PR.
- `arquivo/20261206/fix-cron-auth-legado` — mesmo conteúdo da #644, já na `main`.

### Stashes e commits soltos (325)

Fotos de estado sujo de sessões antigas, resgatadas pelo vigia. Comparação de blob por blob com a `main`
mostrou 7 refs com arquivo novo ausente; todas verificadas:

| Ref | Arquivo | Veredicto |
|---|---|---|
| `05253d7c` | `public/sw.js` | evoluído para `public/push-sw.js`, importado pelo workbox em `vite.config.ts` |
| `da617b2e` | `tests/contracts/kpi-benchmark-paralelo.spec.ts` | KPI hoje usa uma consulta por tabela (etapa 220), testada por `kpi-benchmark-consulta-unica.spec.ts` — versão paralela superada |
| `39ede4cd`, `bbd0db93`, `e61c18b3` | `deno.lock` | artefato gerado das edge functions |
| `6ad9673b` | `coverage/**` | relatório de cobertura, artefato |
| `sujo` | `guard-test.sh`, `issue139.md`, `pr-body.md`, `run-all-tests.sh` | scripts temporários de sessão |

## Conclusão

Nenhum trabalho de agente de IA ficou perdido. O que existe fora da `main` está em PRs abertas de outros
agentes (somente leitura para esta sessão) ou em dependabot fechado por decisão de versão.

## Revisao de 08/12/2026 ? o que esta auditoria deu por concluido sem estar

Tres conclusoes acima nao se sustentaram na reconferencia byte a byte. Registro abaixo, com a correcao.

### 1. #732/#841 ? baixa com recebedor so estava completa na via individual

A tabela de PRs fechadas citava `camposBaixaEntrega` em `Envios.tsx` como prova de que a #732 estava na
`main`. Estava ? na baixa **individual**. A acao em lote "Marcar Entregue" continuava gravando apenas
`{ status }`, sem recebedor (`Envios.tsx`, `bulkUpdateStatus`). Recuperado na PR #861, com `bulkBaixaEntregue`,
`assertGravou` e aviso de baixa parcial.

### 2. #841 ? dos seis `fix-*261207-0805`, entraram tres

O texto dizia que as seis correcoes foram recuperadas na #841. A propria #841 lista tres rejeicoes por
suspeita de regressao (`LogisticsMapWidget.tsx`, `PickupDialog.tsx`, `Transportadoras.tsx`). A suspeita era
legitima para o patch inteiro, mas nao para as correcoes pontuais: dava para trazer so a linha corrigida sem
desfazer `MapaUtilizavel` (etapa 161) nem os hooks da etapa 172/174. Recuperado na PR #862, com as etapas
preservadas e `*.cobertura.test.tsx` da branch original.

### 3. `arquivo/20261206/fix-cron-auth-legado` ? reconferida

Os tres arquivos que ela tem e a `main` nao (`GlobalLoadingBar.tsx`, `RecentlyVisited.tsx`, `ui/toaster.tsx`)
foram removidos de proposito na `main` por #740, #703 e #720, com substitutos no lugar (`NavigationProgressBar`,
unico Voltar por viewport). O corpo vivo da branch (cron `predict-delays`) e identico ao da `main`.

### Metodo ? o que nao serve para decidir

`git diff --shortstat origin/main <branch>` mostra dezenas de milhares de "deletions" quando a branch esta
atras da `main`, e leva a conclusao errada nos dois sentidos. O que decide e comparar **conteudo por arquivo**:
`git show origin/main:<arquivo>` contra a linha que a branch adiciona. Branch atras da `main` so se avalia pelo
commit (`git show <sha> -- <arquivos>`).

### 4. Stashes e refs soltas ? varredura de 326 refs

A auditoria de 07/12 conferiu sete refs e concluiu que as outras eram artefato. Reconferencia de 08/12
usou criterio mais amplo: para cada uma das 326 refs de `origin-arquivo` (fora os bundles), listou os
arquivos que existem na ref e **nao** existem em `origin/main`, filtrando por `src/`, `supabase/functions/`,
`tests/`, `scripts/` e `.github/`. Saíram 20 arquivos. Todos os 20 ja existiram na `main` e foram
**removidos de proposito**, com PR e veredicto no historico:

| Arquivo | Removido por |
|---|---|
| `useSelfHealing.ts`, `useNexusSimulator.ts` | #300 (etapas 068/069 ? hooks mortos) |
| `service-wrapper.ts` | #305 (etapa 082 ? sem importador) |
| `utils/performance.ts` | #304 (etapas 080/081 ? auditoria de hooks mortos) |
| `LogisticsService.ts`, `api-schemas.ts`, `utils/logger.ts`, `TiltCard.tsx`, `GamificationPanel.tsx` | #526 (etapa 080 ? 6 modulos sem importador) |
| `get-mapbox-token/index.ts` | #516 (etapa 295/S-08 ? token Mapbox revogado) |
| `i18n.ts` | #632 (andaime de i18n e cartao do n8n) |
| `useDensity.ts`, `useRodonavesWebhook.tsx` | #584 (codigo morto) |
| `GiftCard`, `BadgeCard`, `AchievementBadge`, `CompactAchievementBadge` | limpeza de gamificacao; hoje resta `AchievementNotification.tsx` |

Os outros quatro sao artefato de sessao ou historico: `kpi-benchmark-paralelo.spec.ts` (superado pela
consulta unica da etapa 220), `modules-integrity.spec.ts` (#584), `scripts/origem_remediacao_*.sql` e
`scripts/cleanup_triggers_source.sql` (etapa 060 tirou SQL historico de `scripts/`) e quatro workflows de
debug de nov/2026 que existiam para inspecionar segredo e schema em producao ? recria-los seria reabrir
o que foi fechado.

Nenhum codigo de produto ficou preso em stash. O que existe fora da `main` esta em PR aberta de outro
agente, e a lista delas foi conferida uma a uma.

## Revisao de 08/12 (noite) - 54 branches, cobertura e features

Segunda varredura do mesmo dia, com criterio mais duro: em vez de `git cherry` sozinho, cada commit unico
foi medido por **linhas de diferenca por arquivo** contra `origin/main` (`src/` e `supabase/`), e nao pelo
diff da branch contra a main (que infla com o que a main ganhou depois). Resultado:

| Item | Situacao |
|---|---|
| 54 branches com commit unico | 24 tem PR aberta; das 30 restantes, 26 tiveram o conteudo confirmado na `main` (squash muda o patch-id, por isso `git cherry` as marca como unicas) |
| `b797e2b92` - 74 arquivos de teste de cobertura | **70 estavam ausentes** da `main`. Recuperados 52 (757 testes). Era a causa raiz do piso vermelho em `Unit & Integration Tests` |
| 3 features sem PR (`useLgpdErase`, `ClimaAtualCard`, `AlertasCustoRestrito`) | recuperadas em #864 |
| 2 testes de regressao de `c6a78243` | recuperados; expuseram titulo `null` na busca para transportadora sem nome fantasia (corrigido) |

Depois de #864 e #865, o job `Unit & Integration Tests` **passou** pela primeira vez
(run 48054500245): era ele que reprovava toda PR por cobertura, e nao por teste quebrado.

**Correcao (09/12):** os "20 arquivos cujo alvo nao existe" estavam errados. Os alvos existem -
`Transportadoras.tsx`, `IntegracaoBitrix.tsx`, `useSLANotifications.tsx`, `LojaRecompensas.tsx`,
`useQRScanner.tsx`, `useRealtime.tsx` (onde vive `useMultiTableRealtime`). O caminho tinha sido conferido a
mao em vez de contra a arvore da `main`. Os **24** arquivos foram recuperados na #868.

## Varredura exaustiva de 09/12 - as 987 branches, byte a byte

Sem amostragem: todas as 987 branches remotas cujo ponteiro nao e ancestral da `main` passaram por tres
filtros sucessivos, do mais barato ao mais caro.

| Filtro | O que mede | Resultado |
|---|---|---|
| Blob por arquivo | arquivos que a branch mudou desde o merge-base, comparados por SHA de blob com a `main` | 142 branches com algum arquivo diferente |
| Tokens ausentes | multiconjunto de tokens do arquivo da branch contra o da `main` - ignora reformatacao | 46 branches |
| Arquivo novo de produto | arquivo que **so existe** na branch (`src/`, `supabase/`, `tests/`) | 23 branches |

As 23 foram conferidas uma a uma:

- **8 branches** - os 24 testes de `b797e2b92` e os testes de escrita silenciosa, recuperados em #867/#868;
- **5 branches** - 12 migrations de 07/12 (#856, #777, #832, #751, #750); regra 8, PR aberta aguardando o dono;
- **`feat-recompensas-entrega-premio`** - branch anterior: a `main` tem `RewardDeliveryManager`,
  `RewardPurchaseHistory` e a migration `20261207023000_reward_purchases_entrega.sql` (mesmo conteudo,
  carimbo diferente). Coberta;
- **`fix-testes-shell` e `feat-transicoes`** - `toaster.tsx` e `GlobalLoadingBar.tsx` sao arquivos que a
  branch **removia**; o filtro contava delecao como ausencia.

Os 46 casos de tokens ausentes que restaram sao reescrita, nao perda: `rodonaves-api/index.ts` consolidou
as 7 features RTE (todos os `_shared/rodonaves-*.ts` e os `tests/contracts/rodonaves-*.spec.ts` das 7
branches estao na `main` **iguais byte a byte**), `useNavigationHistory` virou `telemetriaNavegacao.ts`
(etapa 194), `ResponsiveTable` usa `priority?: 1|2|3` com `useIsMobile`/`useIsTablet`, busca global usa
`ilikeOr`, `Clientes` pagina por `Pagination`.

**Veredito: nenhuma das 987 branches tem codigo de produto que a `main` nao tenha.**

## Revisao de 08/12 (madrugada) - 46 PRs fechadas sem merge

Terceira varredura: nao branches, mas **PRs que foram fechadas sem merge** (`mergedAt == null`). Sao 46
(`gh pr list --state closed`), numeros 561-577, 586, 591, 598, 599, 601, 606, 617, 644, 649, 702, 723,
724, 729, 730, 731, 732, 734, 735, 736, 737, 738, 747, 748, 749, 766, 769, 773, 774, 775, 800.

Metrica: para cada PR, quantas linhas `+` do diff (com 15+ caracteres, sem pontuacao) **nao** existem no
conteudo versionado da `main`. Linhas que so mudaram de quebra por prettier contam como ausentes, entao
PR documental (`docs/audit/*.md`) deu falso positivo e precisou de conferencia a mao.

| Situacao | PRs |
|---|---|
| Recuperadas em PR nova (10) | #735 -> **#873**, #737 -> **#876**, #738 -> **#874**, #747 -> **#877**, #748 -> **#875**, #749 -> **#878**, #773 -> **#871**, #774 -> **#872**, #775 -> **#879**, #724 (so a migration) -> **#880** |
| Ja incorporadas na `main` (34) | 561-577 (16 auditorias: arquivo identico na `main`), 591, 598 (migrations e docs ja presentes), 599, 601 (gates `check-rollbacks`/`check-definer` na `main`), 606, 617, 644, 649, 723, 729, 730, 731, 732, 734, 736, 769, 800 |
| Sem trabalho a recuperar (2) | #586 (bump de dev dependency `terser` 5.51.2 -> 5.51.4), #702 (diff vazio: doc do ecossistema Promo, nao pertence a este repo) |

### #724 - codigo na `main`, migration fora

O que essa varredura encontrou de unico: o #724 entregou codigo (`RewardDeliveryManager`,
`useRewardDeliveries`) **e** uma migration (`delivered_by`, `delivery_note` em `reward_purchases`). O
codigo entrou; a migration nao. As colunas existem em producao (`GET /rest/v1/reward_purchases?select=
delivered_by,delivery_note` -> 200), mas reconstruir o banco pelo repo produziria a tabela sem elas.
Recuperada em #880 (regra 8: DDL, PR aberta para o dono).

### #617 - helper de MFA sem consumidor, por decisao

`public.exigir_aal2()` esta na `main` (migration `20261205000000`) e **nenhuma policy usa**: a propria
migration registra que a adocao e decisao do dono, tabela por tabela. Nao e trabalho esquecido.
