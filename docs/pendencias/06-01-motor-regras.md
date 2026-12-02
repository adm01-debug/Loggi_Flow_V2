# 6.1 — Motor de regras 'Se X então Y'

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: INVENTARIO:52, DOCUMENTATION.md:415.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL — ações e log corrigidos (2026-12-02); gatilhos de servidor seguem com o dono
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
- **Falta (do dono)**: item 2 — fazer `on_create`/`on_update`/`low_performance`/`high_cost` dispararem
  de fato. O lugar certo é o servidor (trigger no banco ou edge function reagindo à mudança), porque o
  motor hoje roda no navegador de quem está com a tela aberta: regra que depende de evento de criação
  não pode depender de alguém ter o app aberto. É DDL/arquitetura.
