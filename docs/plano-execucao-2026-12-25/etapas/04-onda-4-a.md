# Onda 4: o operador trabalha do pedido à conferência sem depender de um admin

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E078 — Dar ao operador permissão para atualizar o que ele opera

- **Rastreio:** H1-002, H1-015, H1-016, H1-017, H1-027, H1-222, H1-033, H1-039, H1-040 (H1) · H2-021 (H2) · #15 (A)
- **Onda / ordem:** Onda 4 · depois de E025 · paralelizável com E083, E085, E086, E089
- **Objetivo de negócio:** mover entrega, conferir coleta e resolver ocorrência deixam de falhar.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D02 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-002, H1-027, H2-021: A tela já avisa quando nada foi gravado; falta policy de UPDATE para o papel user [banco: UPDATE em entregas, coletas, fretes_internos, ocorrencias e cotacoes só admin]
  - H1-015, H1-016, H1-222: UPDATE em coletas segue só admin e a tela ainda culpa 'conflito de versão' em vez de permissão [PickupDialog.tsx:298, PickupDetailsDialog.tsx:177, conflitoVersao.ts:7-17; banco: UPDATE só admin]
  - H1-017: Cálculo pronto; operador não grava a conferência (UPDATE só admin) e não há leitura por OCR [banco: UPDATE em coletas só admin; PickupConference.tsx:178-189]
  - #15: UPDATE segue só admin no banco; operador não move nada e ainda lê 'conflito de versão' em vez de falta de permissão [banco: UPDATE entregas/coletas só admin; conflitoVersao.ts:7-16 mensagem de conflito]
  - H1-033: Sucesso falso corrigido; operador continua sem poder resolver ou editar porque o UPDATE é só admin [Ocorrencias.tsx:406,438,469 assertGravou; banco: UPDATE ocorrencias só admin]
  - H1-039: Operador segue barrado e recebe 'conflito de versão' [KanbanEntregas.tsx:516-533 assertAtualizou; banco: UPDATE entregas só admin]
  - mais 1 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Policies de UPDATE por tabela (`entregas`, `coletas`, `ocorrencias`, `fretes_internos`) conforme D02, com as transições já validadas por gatilho.
- **Escopo — NÃO fazer:** não liberar exclusão; não liberar campos de valor.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/lib/conflitoVersao.ts`; `src/pages/Envios.tsx`; `src/components/coletas/PickupDetailsDialog.tsx`; `src/pages/KanbanEntregas.tsx`; `src/pages/Despachos.tsx`; `src/components/coletas/PickupConference.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Usuário operador muda status de uma entrega e uma coleta de teste
  - [ ] Usuário operador não altera valor de frete
  - [ ] Teste de permissões da Onda 1 atualizado e verde
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-002, H1-016, H1-017, H1-027, H1-222, H2-021, #15, H1-033, H1-040 → resolvido (E078)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E079 — Explicar na tela quando é falta de permissão

- **Rastreio:** H1-015, H1-039 (H1) · H2-018 (H2)
- **Onda / ordem:** Onda 4 · depois de E078 · paralelizável com E080, E082, E083, E084
- **Objetivo de negócio:** ninguém tenta de novo achando que é conflito de versão.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-015: UPDATE em coletas segue só admin e a tela ainda culpa 'conflito de versão' em vez de permissão [PickupDialog.tsx:298, PickupDetailsDialog.tsx:177, conflitoVersao.ts:7-17; banco: UPDATE só admin]
  - H1-039: Operador segue barrado e recebe 'conflito de versão' [KanbanEntregas.tsx:516-533 assertAtualizou; banco: UPDATE entregas só admin]
  - H2-018: Não há mais redirecionamento, mas no F5 o admin vê 'Acesso restrito' até os papéis carregarem [useAuth.tsx:113,118 (roles vazio, isLoading false); ProtectedRoute.tsx:118]
- **Escopo — fazer:**
  1. `conflitoVersao.ts`: distinguir registro alterado de falta de permissão.
  2. `ProtectedRoute.tsx`: esperar os papéis carregarem antes de mostrar "Acesso restrito".
- **Escopo — NÃO fazer:** não mudar a regra de rota.
- **Arquivos/objetos esperados:** `src/lib/conflitoVersao.ts`; `src/components/coletas/PickupDetailsDialog.tsx`; `src/pages/KanbanEntregas.tsx`; `src/hooks/auth/useAuth.tsx`; `src/components/auth/ProtectedRoute.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: 0 linhas com versão igual → mensagem de permissão
  - [ ] Teste: admin em F5 vê carregando, não "restrito"
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: F5 em `/admin` com conta admin abre a tela (captura ou log)
  - [ ] Inventário atualizado: H1-015, H1-039, H2-018 → resolvido (E079)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E080 — Levar a transportadora escolhida para a entrega

- **Rastreio:** H1-079, H1-042 (H1)
- **Onda / ordem:** Onda 4 · depois de E078 · paralelizável com E079, E083, E085, E086
- **Objetivo de negócio:** selecionar no despacho passa a despachar de verdade.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D02 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-079: Grava a cotação ligada à entrega, mas não preenche transportadora_id/valor_frete da entrega; e só admin pode inserir cotação [logisticsService.ts createCotacao só escreve cotacoes_frete; banco: INSERT cotacoes_frete só admin]
  - H1-042: Arraste sem teclado e operador barrado pelo UPDATE só admin; 16 por página cobre os 16 boxes [GestaoBox.tsx:79-81; useBoxManagement.tsx:38,150; banco: UPDATE só admin]
- **Escopo — fazer:**
  1. Permitir ao operador gravar em `cotacoes_frete` e fazer `useDespacharCotacao.ts` preencher transportadora e valor na entrega na mesma transação.
  2. Liberar o arraste do box ao mesmo papel.
- **Escopo — NÃO fazer:** não gerar protocolo na transportadora.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/services/api/logisticsService.ts`; `src/hooks/logistics/useDespacharCotacao.ts`; `src/pages/GestaoBox.tsx`; `src/hooks/logistics/useBoxManagement.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Após "Selecionar", a entrega de teste tem `transportadora_id` e valor
  - [ ] Operador move entrega de box
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-079, H1-042 → resolvido (E080)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E081 — Definir papéis e dar uso (ou fim) à matriz de permissões

- **Rastreio:** 07-03 (B) · H1-223 (H1) · H2-022, H2-023 (H2) · DB-NEW-06 (G) · UI-Seguranca-03 (C)
- **Onda / ordem:** Onda 4 · depois de E078 · paralelizável com E083, E084, E085, E086
- **Objetivo de negócio:** cada função vê e faz o que precisa, e a tela de permissões não engana.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D03 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - 07-03, H1-223, H2-022…: Papéis seguem só admin e user; a matriz só vale para as feature flags e nenhuma policy a consulta [banco: app_role = admin,user; PermissionGate só em Configuracoes.tsx:390]
  - DB-NEW-06: Faltam papéis operador, motorista e gestor; UPDATE em entregas/coletas é só de admin, então "user" não opera [banco 25/12: app_role = admin,user]
  - UI-Seguranca-03: A matriz grava role_permissions e nada lê a tabela. Aplicar nas policies/telas ou retirar a matriz [grep role_permissions: só PermissionMatrix.tsx, seu teste e types.ts]
- **Escopo — fazer:**
  1. Se D03 = manter admin e operador: retirar a matriz da tela e registrar em ADR.
  2. Se D03 = papéis finos: criar os papéis e fazer as policies lerem `role_permissions`.
- **Escopo — NÃO fazer:** não executar os dois caminhos.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/components/security/PermissionMatrix.tsx`; `src/hooks/auth/usePermissions.ts`; `src/hooks/auth/useAuth.tsx`; `src/lib/routes.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Caminho escolhido registrado em ADR
  - [ ] Mudança na matriz altera o acesso, ou a matriz não existe mais na tela
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E081)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E082 — Resolver o "multiempresa" que está pela metade

- **Rastreio:** S2-03 (A) · H1-031 (H1) · H2-025 (H2)
- **Onda / ordem:** Onda 4 · depois de E078 · paralelizável com E079, E083, E084, E085
- **Objetivo de negócio:** não sobra regra de isolamento que parece valer e não vale.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D12 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - S2-03, H1-031, H2-025: Há tela para vincular organização, mas organizations tem 0 linhas e o isolamento não vale (leitura aberta convive) [pages/admin/Organizacoes.tsx; banco: organizations 0]
- **Escopo — fazer:**
  1. Se D12 = não: remover as policies por organização e a tela Organizações, mantendo a coluna.
  2. Se D12 = sim: popular `organizations` e trocar as leituras abertas por leitura da própria empresa.
- **Escopo — NÃO fazer:** não apagar coluna com dado.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/admin/Organizacoes.tsx`; `src/hooks/system/useOrganizacoes.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] `fretes_internos` com uma única regra de leitura coerente com D12
  - [ ] Teste de permissões cobre o caso
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: S2-03, H1-031, H2-025 → resolvido (E082)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E083 — Ligar a fonte oficial dos pedidos

- **Rastreio:** 05-12 (B) · H1-009 (H1)
- **Onda / ordem:** Onda 4 · depois de E056 · paralelizável com E080, E081, E082, E085
- **Objetivo de negócio:** pedido aprovado vira entrega sem digitação.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D30 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - 05-12: Entrada pelo barramento existe; falta definir a fonte oficial dos pedidos (banco segue com 0 entregas e 0 coletas) [edge eventos-inbox; ficha 05-12 status PARCIAL; banco: entregas 0, coletas 0]
  - H1-009: Porta de entrada existe (pedido.aprovado cria entrega, compra.emitida cria coleta), mas falta o emissor oficial do pedido [20261218130000_entrada_entregas_coletas.sql aplicada; docs/pendencias/05-12 "fonte oficial"; 0 entregas]
- **Escopo — fazer:**
  1. Configurar no barramento o emissor definido em D30 para `pedido.aprovado` e `compra.emitida`, que o Loggi já sabe receber.
  2. Documentar o contrato em `docs/pendencias/05-12-ingestao-entregas-coletas.md`.
- **Escopo — NÃO fazer:** não criar segunda porta de entrada; não reativar o Bitrix24.
- **Arquivos/objetos esperados:** `supabase/functions/eventos-inbox/index.ts`; `supabase/migrations/20261218130000_entrada_entregas_coletas.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Evento de teste do emissor cria 1 entrega
  - [ ] Reenvio do mesmo evento não duplica
  - [ ] Inventário atualizado: 05-12, H1-009 → resolvido (E083)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E084 — Rodar um piloto com pedidos reais de ponta a ponta

- **Rastreio:** PRD-8 (E3) · H2-084 (H2)
- **Onda / ordem:** Onda 4 · depois de E080, E083 · paralelizável com E081, E082, E085, E086
- **Objetivo de negócio:** descobrir os defeitos com 10 pedidos, não com a operação inteira.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D30 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - PRD-8: Produção segue sem dado operacional: 0 entregas, 0 coletas, 0 previsões. Falta a entrada real pelo barramento ou cadastro [Banco 25/12: entregas 0, coletas 0, ai_delay_predictions 0]
  - H2-084: Monitor e resumo já exigem sessão ou segredo e escondem o erro interno; seguem vazios porque não há entrega nem previsão [accuracy-weekly-digest/index.ts:135,254; banco: ai_delay_predictions 0]
- **Escopo — fazer:**
  1. Acompanhar 10 pedidos: entrada, coleta, cotação, despacho, rastreio, entrega e conferência.
  2. Registrar cada tropeço com a etapa ou o ID correspondente.
- **Escopo — NÃO fazer:** não corrigir no meio do piloto.
- **Arquivos/objetos esperados:** `supabase/functions/accuracy-weekly-digest/index.ts`
- **Checklist de conclusão:**
  - [ ] `select count(*) from entregas where deleted_at is null` ≥ 10
  - [ ] Os 10 com status final ou motivo registrado
  - [ ] Previsão de atraso gerada para ao menos 1
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E085 / fechar item / reabrir a etapa de origem)
  - [ ] Inventário atualizado: PRD-8, H2-084 → resolvido (E084)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E085 — Fazer a conciliação automática salvar

- **Rastreio:** #35 (A) · H1-199 (H1)
- **Onda / ordem:** Onda 4 · depois de E001 · paralelizável com E081, E082, E083, E084
- **Objetivo de negócio:** o que a tela diz que conciliou fica gravado.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #35: O upsert não manda conciliacao_id nem valor (NOT NULL): o Postgres recusa antes do ON CONFLICT e nada é salvo; trocar por update [ConciliacaoAutomatica.tsx:58-74; 20251224023625 linhas 24 e 29; erro 23502 reproduzido em Postgres 16 local]
  - H1-199: Não salva (upsert sem colunas NOT NULL, ver #35); nome vazio casa com qualquer transportadora e reprocessa itens já conciliados [ConciliacaoAutomatica.tsx:58-74, 167-184 includes(''), 117-133 sem filtro de status]
- **Escopo — fazer:**
  1. Em `ConciliacaoAutomatica.tsx` e `useConciliacao.tsx`, trocar o upsert sem colunas obrigatórias por update do item, e pular itens já conciliados.
- **Escopo — NÃO fazer:** não mudar o critério de casamento (próxima etapa).
- **Arquivos/objetos esperados:** `src/pages/ConciliacaoAutomatica.tsx`; `src/hooks/logistics/useConciliacao.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste contra banco local: conciliar, recarregar e o item continua conciliado
  - [ ] Nenhum item já conciliado é reprocessado
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: conciliar 1 item de teste e reencontrá-lo após F5 (captura ou log)
  - [ ] Inventário atualizado: #35, H1-199 → resolvido (E085)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E086 — Casar fatura e entrega pelo que identifica, não pelo valor

- **Rastreio:** #14 (A) · UI-ConciliacaoAutomatica-02, UI-ConciliacaoFinanceira-01 (C) · H1-196 (H1) · RTE-101 (E2)
- **Onda / ordem:** Onda 4 · depois de E085 · paralelizável com E081, E082, E083, E084
- **Objetivo de negócio:** a empresa não paga frete duas vezes nem quita o errado.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #14: Trava só vale na rodada: entrega já conciliada antes pode ser reusada e casa por valor sem conferir transportadora; além disso o upsert falha (ver #35) [useConciliacao.tsx:307-328 entregasUsadas começa vazio e porValor ignora transportadora]
  - UI-ConciliacaoAutomatica-02: Entrega não é mais reusada, mas ainda compara 5 letras do nome, e nome vazio casa com qualquer transportadora. Casar por id [src/pages/ConciliacaoAutomatica.tsx:167-182 substring(0,5) + includes]
  - UI-ConciliacaoFinanceira-01: Duplicidade resolvida (candidato único); falta conferir a transportadora e trocar includes por igualdade da referência [src/hooks/logistics/useConciliacao.tsx:316-330 não compara transportadora]
  - H1-196: Não reusa mais a entrega; useConciliacao casa por valor sem olhar a transportadora, e a automática pega a 1ª de valor igual [useConciliacao.tsx:313-328; ConciliacaoAutomatica.tsx:166-184 (nome vazio casa com todas)]
  - RTE-101: ConciliacaoAutomatica ainda pega a 1ª entrega de mesmo valor e transportadora; falta painel mensal [src/pages/ConciliacaoAutomatica.tsx:171-183 usa find; useConciliacao já exige candidato único (#1101)]
- **Escopo — fazer:**
  1. Casar por CT-e, nota ou referência exata e `transportadora_id`; valor só confirma.
  2. Nome vazio não casa; mais de um candidato vai para revisão; entrega conciliada antes não é reusada.
  3. Resumo mensal de conciliado, pendente e divergente.
- **Escopo — NÃO fazer:** não conciliar automático com ambiguidade.
- **Arquivos/objetos esperados:** `src/pages/ConciliacaoAutomatica.tsx`; `src/hooks/logistics/useConciliacao.tsx`; `src/lib/faturas/fatura.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: duas entregas de mesmo valor e transportadora → revisão, não a primeira
  - [ ] Teste: transportadora diferente → não casa
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: importar fatura de teste e ver os três grupos (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E086)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E087 — Passar a guardar o que é excluído também em frete, financeiro e regras

- **Rastreio:** H1-073, H1-198, H1-226, H1-197 (H1) · H2-144, H2-199 (H2) · UI-ConciliacaoFinanceira-02 (C) · O-29 (A)
- **Onda / ordem:** Onda 4 · depois de E078 · paralelizável com E079, E083, E084, E094
- **Objetivo de negócio:** exclusão por engano tem volta.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-073: tabelas_frete não tem deleted_at e a tela apaga a linha de vez [src/hooks/logistics/useFreightQuotation.tsx:281; types.ts (tabelas_frete sem deleted_at)]
  - H1-198: conciliacoes não tem deleted_at e excluir apaga de vez [src/hooks/logistics/useConciliacao.tsx:523; types.ts sem deleted_at]
  - H1-226: Só 9 tabelas têm deleted_at; tabelas_frete, conciliacoes, rotas, alertas_custo, regras, ocorrencias e ADR apagam de vez [types.ts (9 com deleted_at); useTransportadoraRotas.tsx:250; useBusinessRules.tsx:270]
  - H2-144: Exclusão física segue em conciliações, tabelas de frete, rotas, alertas de custo, regras, cotações, ADR e notificações [useConciliacao.tsx:523; AdminADR.tsx:107; logisticsService.ts:133; useCostAlerts.tsx:253]
  - UI-ConciliacaoFinanceira-02: Excluir ainda apaga a linha de vez. Criar/usar deleted_at em conciliacoes, filtrar na leitura e incluir na lixeira [src/hooks/logistics/useConciliacao.tsx:518-528 .delete({ count: "exact" })]
  - H2-199: Exclusão agora pede confirmação, mas continua física: falta coluna deleted_at e arquivar em vez de apagar [AdminADR.tsx:107 .delete() e :288 confirmDelete; tabela sem deleted_at]
  - mais 2 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Migration com `deleted_at` em `tabelas_frete`, `conciliacoes`, rotas, `alertas_custo`, regras e ADR, e `version` em `conciliacoes`.
  2. Ajustar policies e índices parciais.
- **Escopo — NÃO fazer:** não apagar linha existente.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/hooks/logistics/useConciliacao.tsx`; `src/hooks/logistics`; `src/pages/AdminADR.tsx`; `src/hooks/logistics/useFreightQuotation.tsx`; `scripts/ci/check-soft-delete.mjs`; `src/services/api/logisticsService.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] `node scripts/ci/check-soft-delete.mjs` → sai 0 com as tabelas novas incluídas
  - [ ] Leituras existentes seguem iguais
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: O-29 → resolvido (E087)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E088 — Trocar o apagar pelo arquivar nas telas e incluir na lixeira

- **Rastreio:** H1-073, H1-198, H1-226, H1-197 (H1) · H2-144, H2-199 (H2) · UI-ConciliacaoFinanceira-02 (C)
- **Onda / ordem:** Onda 4 · depois de E087 · paralelizável com E083, E084, E091, E092
- **Objetivo de negócio:** o usuário recupera sozinho.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-073: tabelas_frete não tem deleted_at e a tela apaga a linha de vez [src/hooks/logistics/useFreightQuotation.tsx:281; types.ts (tabelas_frete sem deleted_at)]
  - H1-198: conciliacoes não tem deleted_at e excluir apaga de vez [src/hooks/logistics/useConciliacao.tsx:523; types.ts sem deleted_at]
  - H1-226: Só 9 tabelas têm deleted_at; tabelas_frete, conciliacoes, rotas, alertas_custo, regras, ocorrencias e ADR apagam de vez [types.ts (9 com deleted_at); useTransportadoraRotas.tsx:250; useBusinessRules.tsx:270]
  - H2-144: Exclusão física segue em conciliações, tabelas de frete, rotas, alertas de custo, regras, cotações, ADR e notificações [useConciliacao.tsx:523; AdminADR.tsx:107; logisticsService.ts:133; useCostAlerts.tsx:253]
  - UI-ConciliacaoFinanceira-02: Excluir ainda apaga a linha de vez. Criar/usar deleted_at em conciliacoes, filtrar na leitura e incluir na lixeira [src/hooks/logistics/useConciliacao.tsx:518-528 .delete({ count: "exact" })]
  - H2-199: Exclusão agora pede confirmação, mas continua física: falta coluna deleted_at e arquivar em vez de apagar [AdminADR.tsx:107 .delete() e :288 confirmDelete; tabela sem deleted_at]
  - mais 1 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Trocar `.delete()` por atualização de `deleted_at` nos hooks dessas tabelas e listá-las em `useDeletedRecords.ts`.
  2. Enviar `version` ao salvar conciliação.
- **Escopo — NÃO fazer:** não criar exclusão definitiva (Onda 8).
- **Arquivos/objetos esperados:** `src/hooks/logistics/useConciliacao.tsx`; `src/hooks/logistics`; `src/pages/AdminADR.tsx`; `src/hooks/logistics/useFreightQuotation.tsx`; `scripts/ci/check-soft-delete.mjs`; `src/services/api/logisticsService.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -rn "\.delete()" src/hooks/logistics src/pages/AdminADR.tsx` → só exceções justificadas
  - [ ] Excluir e restaurar uma tabela de frete funciona
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: excluir e restaurar 1 registro de cada tipo (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E088)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
