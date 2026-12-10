# 6.1 — Motor de regras 'Se X então Y'

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: INVENTARIO:52, DOCUMENTATION.md:415.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — gatilhos de servidor aplicados e testados em produção (2026-12-03)
- **Execução (2026-12-03)**: migration `20261203180000_motor_regras_servidor.sql` aplicada (HTTP 201). Teste em transação revertida contra produção: (a) `tr_regras_coletas` e `tr_regras_entregas` disparam em INSERT e UPDATE — `SELECT ... FROM information_schema.triggers` devolve 4 linhas; (b) regra `on_create` com condição `is_urgent equals true` casou **só** na coleta urgente, a normal ficou intacta; (c) as 3 ações com implementação no cliente (`change_status`, `send_notification`, `create_alert`) rodaram com `falhas: []` — status virou `solicitada` e 6 notificações (3 admins × 2 ações) foram criadas; (d) `tr_regras_entregas` levou entrega de `aguardando_producao` para `pronto_despacho`; (e) regra `on_update` registrou 1 log no UPDATE da coleta; (f) após cada operação `loggi.rule_engine_depth` voltou a `'0'` (sem laço). Ação sem implementação grava `error_message` e não derruba a operação. `send_email` continua fora do servidor (HTTP dentro da transação) e aparece como falha no log. `validate:secdef` OK (justificativas ADR 0014), `validate:rollbacks` 289/28, `validate:agents-facts` OK.
- **Evidência (2026-11-29)**: Lido src/hooks/logistics/useBusinessRuleEngine.tsx integralmente: runAction (91-139) só trata `send_notification`/`create_alert` (96-112) e `change_status` (113-138); `send_email`, `add_tag`, `assign_user`, `block_carrier` não aparecem ali, embora useBusinessRules.tsx:24-31 ainda os declare no ActionType. useRuleTriggers.ts:11-35 expõe só `onStatusChange('coleta'|'entrega', ...)`, chamado por 17 arquivos de UI (Coletas.tsx, Envios.tsx, KanbanEntregas.tsx etc.) — é o único gatilho real; `on_create`/`on_update`/`low_performance`/`high_cost` (TriggerEvent em useBusinessRules.tsx:9-14) nunca são passados a evaluateRules. executeActions:141-171: catch em 146-149 descarta o erro (comentário 'silent fail'), e addToBatch:153-161 grava `conditions_met: true` e `actions_executed` com todas as ações da regra, não as que rodaram de fato. `grep rule_execution_logs src/` só acha o próprio insert em useBusinessRuleEngine.tsx e o types.ts gerado — nenhuma tela lê a tabela. No snapshot do banco (origin/contexto docs/contexto/supabase/tables/public/business_rules.md) só existe o trigger `audit_log_trigger` — nada de motor de regra no servidor. `git log 99ca866..HEAD` nesses 3 arquivos só traz 8406f68 (#420); docs/qa/05-PROGRESSO.md:4036 confirma que esse PR só acrescentou `console.warn` no change_status, não tocou o catch vazio nem os gatilhos/ações faltantes. DOCUMENTATION.md continua prometendo 'Regras de Negócio (Se X, então Y)'.
- **Falta (2026-11-29)**: 1) Implementar em runAction as ações send_email, add_tag, assign_user e block_carrier, ou removê-las de useBusinessRules.tsx. 2) Fazer on_create, on_update, low_performance e high_cost disparar de fato (de preferência no servidor), ou removê-los da UI/tipos. 3) Gravar no log só as ações executadas e o erro real, não um catch vazio com conditions_met hardcoded. 4) Criar uma tela que leia rule_execution_logs.
- **Resolução (2026-12-02)** — itens 1 e 3 da ficha:
  1. **`send_email` passou a funcionar**: `sendRuleEmail` (função de módulo em
     `useBusinessRuleEngine.tsx`) chama a edge `resend-email` com o contrato real (`to`, `subject`,
     `html`), usando o destinatário e o assunto que o `RuleEditor` já coletava. Sem destinatário, a
     ação falha com mensagem clara em vez de não fazer nada.
  2. **Ação sem implementação agora falha alto**: `runAction` termina com `throw` para qualquer tipo
     não tratado. `add_tag`, `assign_user` e `block_carrier` **saíram do seletor** (`ACTION_TYPES`) —
     seguem no tipo `ActionType` porque regra antiga no banco pode usá-las, mas não são mais
     oferecidas. `block_carrier` em especial mexeria na homologação de transportadora sozinho: é
     decisão de negócio. O bloco de UI dele saiu do `RuleEditor`.
  3. **O log parou de mentir**: `rule_execution_logs.actions_executed` gravava **todas** as ações da
     regra, executadas ou não, e o `catch` descartava o erro ("silent fail"). Agora grava
     `{ executadas, falhas }` com a mensagem real de cada falha, e cada falha também vai para a
     telemetria (`category: "rule_engine_action"`).
  4. **Gatilho que não dispara saiu do seletor**: `TRIGGER_EVENTS` só oferece `on_status_change`, o
     único que chama `evaluateRules` de verdade (via `useRuleTriggers.onStatusChange`, usado por 17
     telas). `on_create`, `on_update`, `low_performance` e `high_cost` continuam no tipo mas não são
     mais oferecidos.
- **Resolução (2026-12-02)** — item 4 da ficha, a tela que lê `rule_execution_logs`:
  - **Onde**: dentro de `/automacao-regras` (`src/pages/AutomacaoRegras.tsx:20`), abaixo do gerenciador de
    regras: `src/components/automation/RuleExecutionLogs.tsx` + hook
    `src/hooks/logistics/useRuleExecutionLogs.ts`. A rota (`src/App.tsx:162`) e a entrada no menu
    (`src/components/layout/AppSidebar.tsx:177`) já existiam. Pasta `src/components/automacao/` **não
    existe** no repo — a convenção é `src/components/automation/` (onde já estão `BusinessRulesManager`
    e `RuleEditor`); nenhuma pasta nova foi criada.
  - **Sem DDL**: colunas conferidas por `information_schema.columns` no banco oficial
    `jvfhclubfpxrtrrazrgr` (id, rule_id, entity_type, entity_id, trigger_event, conditions_met,
    actions_executed jsonb, execution_time_ms, error_message, created_at — 10 colunas) e policy de leitura
    conferida em `pg_policies`: `Authenticated users can view rule logs`, cmd SELECT, qual
    `(auth.uid() IS NOT NULL)`, role `authenticated`. Nada foi escrito no banco (só SELECT).
  - **Abre no que falhou**: o filtro padrão é "Somente falhas", com botão "Todas" ao lado. **Não existe
    coluna de sucesso** na tabela: o resultado é derivado — `falhas` não vazia ou `error_message`
    preenchido viram "Falhou" (nada rodou) ou "Parcial" (parte rodou); o resto é "OK". O filtro de falha
    roda **no servidor**, por `actions_executed->>falhas` diferente de `[]` (medido em SQL:
    `('{"falhas":[]}'::jsonb ->> 'falhas') = '[]'` é `true`, e array com item dá texto diferente).
  - **Aguenta a tabela crescer**: paginação por faixa (`useServerPagination`, 10 por página,
    `{ count: "exact" }`, ordem `created_at desc` com desempate por `id` — sem o desempate a faixa repete
    linha, porque o motor insere em lote e `created_at` empata). O cabeçalho mostra "N de X execuções
    tiveram falha" com contagem do conjunto inteiro, não da página.
  - **Estados**: carregando, vazio (texto diferente para "nenhuma falha registrada" e "nenhuma execução
    registrada ainda"), erro com a mensagem do servidor e botão "Tentar de novo", e botão de recarregar.
  - **Evidência**: `npx vitest run src/hooks/logistics/ src/components/automation/` → `Test Files 5
passed (5) | Tests 27 passed (27)`; os 19 novos estão em
    `src/hooks/logistics/useRuleExecutionLogs.test.ts` (12) e
    `src/components/automation/RuleExecutionLogs.test.tsx` (7). Mutação de controle (filtro de falha
    removido do hook + filtro inicial trocado para "todos") → `Tests 3 failed | 16 passed`: os testes
    pegam a regressão. `npx eslint` nos 5 arquivos tocados: sem saída (0 avisos, 0 erros).
    `npx tsc --noEmit`: exit 0.
  - **Limite conhecido do filtro**: o filtro de servidor "Somente falhas" olha `actions_executed.falhas`,
    que é o que o motor grava hoje (`useBusinessRuleEngine.tsx` não preenche `error_message` em nenhum
    caminho). Uma linha que trouxesse **só** `error_message`, sem a chave `falhas`, apareceria em "Todas"
    marcada como "Falhou", mas não entraria no filtro de falhas nem na contagem de falhas do cabeçalho.
    Resolver isso no servidor exigiria coluna gerada ou view — DDL, que é decisão do dono.
  - **A tabela está vazia hoje**: `SELECT count(*) FROM public.rule_execution_logs` = 0 (medido
    2026-12-02). Então o que se vê em produção agora é o estado vazio — o histórico começa a aparecer
    na primeira regra ativa acionada por mudança de status. Não foi inserida linha de teste no banco.
- **Falta (do dono)**: item 2 — fazer `on_create`/`on_update`/`low_performance`/`high_cost` dispararem
  de fato. O lugar certo é o servidor (trigger no banco ou edge function reagindo à mudança), porque o
  motor hoje roda no navegador de quem está com a tela aberta: regra que depende de evento de criação
  não pode depender de alguém ter o app aberto. É DDL/arquitetura.

## Execução (2026-12-10) — `on_create`/`on_update` já disparam no servidor desde 2026-12-03; só a UI não sabia

A re-auditoria de 2026-12-05 achou o comentário acima de `TRIGGER_EVENTS` (useBusinessRules.tsx) dizendo
que `on_create`/`on_update` "nunca disparam" e que ligá-los "é trabalho de servidor" — isso ficou
desatualizado pela própria "Execução (2026-12-03)" registrada mais acima nesta ficha: a migration
`20261203180000_motor_regras_servidor.sql` já aplicou `tr_regras_coletas`/`tr_regras_entregas`, testados
em produção, e confirmados ainda ativos hoje via `db_list_triggers` no banco oficial. Ou seja: o servidor
já faz a parte dele para `coleta`/`entrega` desde 2026-12-03; só a UI continuava sem oferecer o gatilho.
`low_performance`/`high_cost` continuam genuinamente sem nenhum disparador (nem cliente, nem servidor) —
esses sim seguem fora do seletor.

**Feito:**

- `src/hooks/logistics/useBusinessRules.tsx` — `TRIGGER_EVENTS` (array fixo) trocado por
  `getTriggerEventsForEntity(entityType)`: para `coleta`/`entrega` devolve `on_create`, `on_update` e
  `on_status_change`; para `ocorrencia`/`frete` (sem trigger de servidor) devolve só
  `on_status_change`. `low_performance`/`high_cost` continuam fora em qualquer entidade.
- `src/components/automation/RuleEditor.tsx` — usa `getTriggerEventsForEntity(entityType)` para montar
  a lista de gatilhos; ao trocar a entidade, se o gatilho atual não for suportado pela nova entidade
  (ex.: ir de "coleta" com `on_create` para "ocorrência"), volta para `on_status_change` automaticamente.
- `src/hooks/logistics/getTriggerEventsForEntity.test.ts` (novo) — 5 casos: coleta/entrega oferecem
  on_create/on_update, ocorrência/frete não oferecem, e low_performance/high_cost nunca aparecem.

**Fora do escopo**: estender trigger de servidor para `ocorrencia`/`frete`, ou dar disparador a
`low_performance`/`high_cost`, é DDL/arquitetura nova — decisão do dono, não incluída aqui.

**Verificado**: `npx vitest run src/hooks/logistics/getTriggerEventsForEntity.test.ts
src/hooks/logistics/useBusinessRuleEngine.test.tsx` → 12/12 passando; `npx tsc --noEmit` e `npx eslint`
nos 3 arquivos tocados limpos.

**Status**: RESOLVIDO (2026-12-10) para a parte de UI/honestidade do comentário. Estender o motor de
servidor a mais entidades/gatilhos continua decisão do dono.
