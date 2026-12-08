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
