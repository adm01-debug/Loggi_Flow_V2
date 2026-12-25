# Onda 4: o operador trabalha do pedido à conferência sem depender de um admin

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E089 — Somar dinheiro sem erro de centavos

- **Rastreio:** OLD-ADR-0001 (F) · H1-205 (H1) · H2-150 (H2)
- **Onda / ordem:** Onda 4 · depois de E086 · paralelizável com E084, E091, E092, E093
- **Objetivo de negócio:** fatura e painel fecham no centavo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - OLD-ADR-0001: Conciliação, faturas e edges ainda somam em float; Decimal só em FreightAudit e useFreightQuotation [grep Decimal: FreightAudit.tsx, useFreightQuotation.tsx; useConciliacao.tsx reduce em number]
  - H1-205: Conciliação, faturas e edges seguem em float [grep Decimal: só FreightAudit.tsx e useFreightQuotation.tsx]
  - H2-150: Usar Decimal em conciliação, faturas e edges [grep Decimal: só FreightAudit.tsx e useFreightQuotation.tsx]
- **Escopo — fazer:**
  1. Usar o `Decimal` já adotado em `useFreightQuotation` nas somas de conciliação, faturas e nas edges que somam valores.
- **Escopo — NÃO fazer:** não mudar arredondamento de exibição.
- **Arquivos/objetos esperados:** `src/hooks/logistics/useConciliacao.tsx`; `src/pages/ConciliacaoAutomatica.tsx`; `src/lib/faturas/fatura.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: 0,10 somado 3 vezes = 0,30 em cada módulo
  - [ ] Teste de fatura com 100 itens fecha com o total
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: fatura de teste com total igual ao da transportadora (captura ou log)
  - [ ] Inventário atualizado: OLD-ADR-0001, H1-205, H2-150 → resolvido (E089)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E090 — Impedir que duas pessoas sobrescrevam a mesma edição

- **Rastreio:** H1-081, H1-228 (H1) · H2-147 (H2)
- **Onda / ordem:** Onda 4 · depois de E087 · paralelizável com E079, E083, E084
- **Objetivo de negócio:** a última gravação não apaga a do colega.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-081: Exclusão física e update sem version, embora cotacoes_frete tenha a coluna; escrita só admin [logisticsService.ts deleteCotacao .delete(); selectCotacao sem .eq(version)]
  - H2-147: Faltam conciliação, cotações e reversa; entregas e cotacoes_frete têm dois gatilhos que mexem na versão [useLogisticaReversaReal.tsx updates sem version]
  - H1-228: Clientes, Fornecedores e reversa cobertos; faltam Envios, cotações e conciliação, e entregas segue com 2 triggers (+2 por edição) [Envios.tsx:642-645 sem version; schema-manifest: tr_increment_entregas_version e]
- **Escopo — fazer:**
  1. Remover o gatilho duplicado de versão em `entregas` e `cotacoes_frete`.
  2. Enviar e conferir `version` em Envios, cotações e reversa.
- **Escopo — NÃO fazer:** não mexer em Clientes e Fornecedores, já cobertos.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/services/api/logisticsService.ts`; `src/hooks/logistics/useConciliacao.tsx`; `src/hooks/logistics/useLogisticaReversaReal.tsx`; `src/pages/Envios.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] 1 edição aumenta a versão em 1
  - [ ] Duas abas: a segunda gravação avisa que o registro mudou
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-081, H2-147, H1-228 → resolvido (E090)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E091 — Barrar valor negativo e criar os índices que faltam

- **Rastreio:** H2-151 (H2) · 4.2 (E3)
- **Onda / ordem:** Onda 4 · depois de E087 · paralelizável com E086, E088, E089, E094
- **Objetivo de negócio:** número absurdo não entra, e a tela não fica lenta quando houver volume.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H2-151: Sem CHECK de valor negativo em tabelas_frete, cotacoes_frete, conciliacoes, faturas_transportadora, itens_fatura e logistica_reversa [docs/contexto/supabase/tables/public (16/12): entregas, coletas e fretes_internos têm CHECK]
  - 4.2: Índices existem, mas há FKs sem índice: itens_fatura (entrega, cotação), notificacoes_envio (entrega, coleta), outbox_entregas, malha_cep [docs/contexto/supabase/lints.md (16/12), fk_without_index]
- **Escopo — fazer:**
  1. CHECK de valor ≥ 0 nas 6 tabelas citadas, criado como NOT VALID e validado em seguida.
  2. Índice nas chaves estrangeiras listadas no rastreio.
- **Escopo — NÃO fazer:** não criar índice fora da lista.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] INSERT com valor negativo → recusado
  - [ ] `pg_constraint` sem constraint pendente de validação
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H2-151, 4.2 → resolvido (E091)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E092 — Registrar quem mudou envio, fatura e decisão de frete

- **Rastreio:** #74 (A)
- **Onda / ordem:** Onda 4 · depois de E014 · paralelizável com E086, E088, E089, E094
- **Objetivo de negócio:** dá para saber quem alterou um valor.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #74: Tabelas de negócio sem trilha: envios_transportadora, faturas_transportadora, itens_fatura, freight_decisions, organizations, freight_webhooks [docs/contexto/supabase/triggers.md (16/12): 57 de 159 tabelas têm trigger de auditoria]
- **Escopo — fazer:**
  1. Aplicar o gatilho de auditoria existente às 6 tabelas sem trilha.
- **Escopo — NÃO fazer:** não auditar tabela de log.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `docs/PLANO_MELHORIAS_2026.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] UPDATE em cada tabela gera 1 linha em `audit_logs` com autor
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: #74 → resolvido (E092)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E093 — Criar o status "cancelada" para entrega e coleta

- **Rastreio:** H1-005, H1-021 (H1)
- **Onda / ordem:** Onda 4 · depois de E078 · paralelizável com E085, E086, E088, E089
- **Objetivo de negócio:** pedido cancelado sai da fila sem ser apagado.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D33 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-005: Não há status cancelada para entrega; só dá para excluir. Falta enum (migration), transições, telas e KPIs [types.ts entrega_status sem cancelada; src/lib/statusTransitions.ts]
  - H1-021: Não há status cancelada para coleta interna; só existe cancelar no parceiro (Rodonaves, Lalamove). Falta enum, transição e tela [types.ts coleta_status sem cancelada; cancelar só em RTEPickupActions.tsx:85 e useLalamoveOrders.tsx:118]
- **Escopo — fazer:**
  1. Incluir o valor no enum, as transições permitidas por D33 e o motivo obrigatório; tirar cancelados do OTIF e do SLA.
- **Escopo — NÃO fazer:** não cancelar automaticamente no parceiro.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/lib/statusTransitions.ts`; `src/pages/Envios.tsx`; `src/pages/Coletas.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Transição não permitida → recusada
  - [ ] Cancelada não entra em atraso nem no OTIF
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E094 — Pôr o cancelamento nas telas de envio e coleta

- **Rastreio:** H1-005, H1-021 (H1)
- **Onda / ordem:** Onda 4 · depois de E038, E093 · paralelizável com E091, E092, E095, E096
- **Objetivo de negócio:** o operador cancela com motivo em um lugar só.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D33 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-005: Não há status cancelada para entrega; só dá para excluir. Falta enum (migration), transições, telas e KPIs [types.ts entrega_status sem cancelada; src/lib/statusTransitions.ts]
  - H1-021: Não há status cancelada para coleta interna; só existe cancelar no parceiro (Rodonaves, Lalamove). Falta enum, transição e tela [types.ts coleta_status sem cancelada; cancelar só em RTEPickupActions.tsx:85 e useLalamoveOrders.tsx:118]
- **Escopo — fazer:**
  1. Botão com motivo em `Envios.tsx` e `Coletas.tsx`; coluna e filtro no Kanban; se houver coleta no parceiro, avisar que precisa cancelar lá.
- **Escopo — NÃO fazer:** não disparar cancelamento pago.
- **Arquivos/objetos esperados:** `src/lib/statusTransitions.ts`; `src/pages/Envios.tsx`; `src/pages/Coletas.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste cobre motivo obrigatório e transição negada
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: cancelar 1 entrega e 1 coleta de teste (captura ou log)
  - [ ] Inventário atualizado: H1-005, H1-021 → resolvido (E094)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E095 — Gravar a transportadora que a pessoa escolheu, e por quê

- **Rastreio:** RTE-158 (E2) · BRP-179 (E3) · H1-099 (H1)
- **Onda / ordem:** Onda 4 · depois de E080 · paralelizável com E086, E088, E089, E094
- **Objetivo de negócio:** dá para medir quanto a troca custou ou economizou.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - RTE-158: selected_carrier_id grava a 1ª recomendação, não a escolha; falta quem trocou, por quê e economia [supabase/functions/smart-carrier-selection/index.ts:425 usa recommendations[0]; grep override_reason vazio]
  - BRP-179, H1-099: A edge grava como escolhida a 1ª recomendada; a escolha real do operador e a economia não são registradas [supabase/functions/smart-carrier-selection/index.ts:422-431; src só lê em DecisionAudit.tsx:43]
- **Escopo — fazer:**
  1. `smart-carrier-selection` grava só a recomendação; o despacho grava a escolhida, quem trocou, o motivo e a diferença de preço em `freight_decisions`.
  2. `DecisionAudit.tsx` mostra recomendada e escolhida.
- **Escopo — NÃO fazer:** não mudar a pontuação.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/functions/smart-carrier-selection/index.ts`; `src/components/freight/DecisionAudit.tsx`; `src/pages/CotacaoMultiCanal.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Escolher a segunda opção grava a segunda como escolhida
  - [ ] Economia = recomendada − escolhida confere no teste
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: RTE-158, BRP-179, H1-099 → resolvido (E095)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E096 — Preencher a previsão de entrega com o prazo da transportadora

- **Rastreio:** 01-17 (B) · 2.3 (E3) · H2-072 (H2) · H1-011 (H1)
- **Onda / ordem:** Onda 4 · depois de E080 · paralelizável com E086, E088, E089, E094
- **Objetivo de negócio:** calendário, atraso e aviso ao cliente usam uma data real.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D32 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - 01-17: Prazo calculado (deadline) só aparece na aba RTE; nada grava entregas.previsao_entrega na cotação ou despacho [RodonavesQuotation.tsx:88,282; no sync só o reagendamento grava a previsão]
  - 2.3: Componente montado mostra o prazo; nada grava previsao_entrega a partir dele [RodonavesQuotation.tsx:88,282-286; no sync só o reagendamento grava]
  - H2-072: Calendário lê previsao_entrega; o prazo da RTE não é gravado nela [useLogisticsCalendar.tsx:146; RodonavesQuotation.tsx só exibe]
  - H1-011: Decidir se o prazo da transportadora passa a preencher entregas.previsao_entrega [docs/pendencias/01-17-prazo-rodonaves-calendario.md: falta do dono]
- **Escopo — fazer:**
  1. No despacho, gravar `previsao_entrega` a partir do prazo da cotação escolhida, sem sobrescrever data digitada.
- **Escopo — NÃO fazer:** não recalcular entregas antigas.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/components/freight/RodonavesQuotation.tsx`; `src/hooks/logistics/useLogisticsCalendar.tsx`; `supabase/functions/rodonaves-api/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Despacho de teste preenche a data em dias úteis
  - [ ] Data digitada antes é mantida
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E096)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E097 — Usar um dicionário só de status de transportadora

- **Rastreio:** H1-167 (H1)
- **Onda / ordem:** Onda 4 · depois de E093 · paralelizável com E086, E088, E089, E094
- **Objetivo de negócio:** devolvido e extraviado deixam de virar "em trânsito".
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-167: Mapa único existe, mas o lalamove-webhook usa mapa próprio, a RTE outro, e o enum não tem devolvido/extraviado [carrierStatusCanonico.ts:19; lalamove-webhook:17]
- **Escopo — fazer:**
  1. `lalamove-webhook` e Rodonaves passam a usar `_shared/carrierStatusCanonico.ts`; incluir devolvido e extraviado no enum e nas transições.
- **Escopo — NÃO fazer:** não reclassificar histórico.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/functions/_shared/carrierStatusCanonico.ts`; `supabase/functions/lalamove-webhook/index.ts`; `supabase/functions/_shared/rodonaves-tracking.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Testes do dicionário rodam com exemplos das três transportadoras
  - [ ] `grep -rn "statusMap" supabase/functions/lalamove-webhook` → 0 mapas próprios
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-167 → resolvido (E097)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E098 — Verificar a Onda 4 com o piloto

- **Rastreio:** #15, #35, 05-12, PRD-8 e os demais IDs da onda
- **Onda / ordem:** Onda 4 · depois de E078–E097 · sequencial
- **Objetivo de negócio:** confirmar que o operador fecha o ciclo sem ajuda.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** fecha a onda; os IDs são os das etapas E078–E097.
- **Escopo — fazer:**
  1. Repetir com um operador, sem admin: receber pedido, coletar, cotar, despachar, entregar e conciliar.
- **Escopo — NÃO fazer:** não corrigir aqui.
- **Arquivos/objetos esperados:** `src/lib/conflitoVersao.ts`; `src/pages/KanbanEntregas.tsx`; `src/pages/Despachos.tsx`; `src/pages/ConciliacaoAutomatica.tsx`; `src/hooks/logistics/useConciliacao.tsx`; `supabase/functions/eventos-inbox/index.ts`
- **Checklist de conclusão:**
  - [ ] Ciclo completo de 1 pedido feito só com o papel operador
  - [ ] Nenhum passo exigiu conta admin
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E099 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
