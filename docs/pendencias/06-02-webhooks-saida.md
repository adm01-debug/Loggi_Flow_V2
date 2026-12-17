# 6.2 — Webhooks de saída para ERP/CRM

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: INVENTARIO:53, tela /webhooks.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-05) — itens 1, 2, 3 e 4 fechados; a pendência de deploy descrita abaixo caducou (ver "Fechamento 2026-12-05")
- **Evidência (2026-11-29)**: Lido supabase/functions/webhook-status/index.ts integralmente: usa safeFetch (:106), exige x-internal-secret ou role admin (:31-39), e list_webhooks filtra por created_by quando há callerSub (:187-189) — correções confirmadas. `grep -rn notify_status_change` no repo inteiro só acha a definição em index.ts/parse.ts e os testes de contrato (tests/contracts/webhook-status-input.spec.ts) — nada chama essa action. O snapshot do banco (origin/contexto docs/contexto/supabase/cron.md) não tem job nenhum citando webhook-status/notify_status_change (só purge-webhook-inbound-failures-daily, não relacionado). src/hooks/integrations/useClientWebhooks.tsx:132-141 (checkWebhookStatus) chama `supabase.functions.invoke('webhook-status', { body: { webhookId } })` — sem campo `action`, confirmando que cai fora dos cases implementados. `freight_webhooks` só aparece em supabase/migrations/ e no types.ts gerado — zero referência em src/ ou supabase/functions. git log confirma PR #274 (1a4c05a, safeFetch) e #297 (2aaab20, onda 1 segurança).
- **Falta (2026-11-29)**: 1) Disparar notify_status_change quando o status da entrega mudar (trigger com pg_net + x-internal-secret, ou chamada no fluxo de atualização) — migration/decisão do dono. 2) Corrigir checkWebhookStatus em useClientWebhooks.tsx:134 para mandar uma action válida, ou remover a função. 3) Decidir o destino de freight_webhooks (usar ou dropar). 4) Cobrir eventos de coleta (hoje só entrega.status_changed).

## Execução (2026-12-02) — item 2 RESOLVIDO

`checkWebhookStatus` removida de `src/hooks/integrations/useClientWebhooks.tsx`.
Mandava `{ webhookId }` **sem `action`**, e `webhook-status/index.ts:47` só
aceita `notify_status_change` e `list_webhooks` — a chamada era recusada na
validação sempre. Nenhuma tela a chamava (`grep` em `src/`), então não há perda
de funcionalidade; o que havia era uma função que só podia falhar.

## Execução (2026-12-03) — itens 1 e 4 RESOLVIDOS

Migration `20261203190000_webhook_saida_status.sql` aplicada em produção
(HTTP 201). Gatilhos `tr_webhook_entregas` e `tr_webhook_coletas`
(`AFTER UPDATE OF status`, só quando `OLD.status IS DISTINCT FROM NEW.status` e
`NEW.deleted_at IS NULL`) chamam `fn_webhook_status_alterado`, que faz
`net.http_post` para `webhook-status` com `x-internal-secret` do Vault — mesmo
padrão do job `system-heartbeat-probe-5m`. `pg_net` em vez de chamada direta:
HTTP dentro da transação seguraria o lock da linha e, com o cliente fora do ar,
derrubaria o UPDATE do operador. A função sai cedo quando não há webhook ativo
(zero requests em produção hoje: `SELECT count(*) FROM client_webhooks WHERE active` = 0).

Item 4 (coletas): `parse.ts` ganhou `entity` (`entrega`|`coleta`, default
`entrega` para não quebrar chamador antigo) e `numero_coleta`; `index.ts` emite
`<entity>.status_changed` em vez do `entrega.status_changed` fixo e filtra
webhook por entidade. Contrato: `tests/contracts/webhook-status-input.spec.ts`
→ **12/12 passando** (2 novos: `entity=coleta` preservado, `entity` inválido
recusado); `npx tsc --noEmit` limpo.

**Testado em produção (transação revertida)**:

- coleta `aguardando_liberacao` → `solicitada` enfileirou **1** request em
  `net.http_request_queue`; corpo decodificado =
  `{"action":"notify_status_change","data":{"entity":"coleta","coleta_id":"44444444-…","new_status":"solicitada","old_status":"aguardando_liberacao","numero_coleta":"__PROBE_W1"}}`;
- repetir o mesmo status **não** enfileirou de novo (`fila_apos_repeticao = 1`);
- entrega `aguardando_producao` → `pronto_despacho` completou o UPDATE com o
  gatilho ativo (webhook nunca impede a operação).

**Pendência de deploy**: a versão publicada de `webhook-status` ainda é a
anterior a esta mudança; ela só sobe para produção quando a PR for mergeada
(`deploy-functions.yml`). Até lá o gatilho funciona, mas a function responde
`entity` inválido — o status do operador não é afetado (chamada assíncrona).

**Falta (do dono)**: item 3 — decidir o destino de `freight_webhooks` (usar ou
dropar; hoje só existe em migrations e no `types.ts` gerado, zero referência em
`src/` ou `supabase/functions`).

## Fechamento (2026-12-05) — item 3 fechado e pendência de deploy caduca

**Item 3 (`freight_webhooks`) RESOLVIDO** — não por decisão de dropar, e sim por ganhar o lado que faltava.
Na mesma rodada, a ficha `09-02-tabelas-sem-ref.md` ligou a tabela na UI:
`src/components/transportadoras/FreightWebhooks.tsx` lista, cadastra, ativa/desativa e remove webhooks da
transportadora, e a aba é montada em `src/pages/TransportadorasForm.tsx:352`
(`<FreightWebhooksTab transportadoraId={selected?.id} />`). Confirmação por `grep`:
`from("freight_webhooks")` aparece em `FreightWebhooks.tsx:72,84,111`. A decisão de manter (em vez de DROP)
passa a ser a de uso real: a tabela tem consumidor de produto.

**Pendência de deploy: caduca.** A seção anterior registrava que a versão publicada de `webhook-status`
ainda era anterior ao campo `entity`. Medido agora:

- O commit que introduziu `entity` (`ALLOWED_ENTITIES`) em `supabase/functions/webhook-status/parse.ts` é
  `45471970e`, de **2026-12-04**, já em `origin/main` (#605).
- O `.github/workflows/deploy-functions.yml` roda em `push` para `main` (linha 10) e publica todas as
  functions sem filtro (linha 45).
- `supabase functions list` mostra `webhook-status` **ACTIVE v47**, atualizada em **2026-12-04 10:39:52** —
  depois do merge do `entity`.
- Prova de vida em produção: `POST .../functions/v1/webhook-status` sem credencial → **401** (o controle de
  acesso está de pé); `OPTIONS` → **200** (CORS vivo). O comportamento de `entity` em si não é observável
  sem o `x-internal-secret`, que não sai do Vault — o que está verificado é que a versão publicada é
  posterior ao commit que o introduziu.

Nada aqui depende do dono. A ficha fecha.

## Execução (2026-12-10) — a tela prometia um disparo que não existe

A re-auditoria de 2026-12-05 achou que o fechamento acima resolveu só a metade "tela" (CRUD de
`freight_webhooks`), não a metade "disparo": `FreightWebhooks.tsx:216-219` dizia ao usuário "Endpoint que
recebe o evento assinado" — afirmando uma capacidade que não existe em nenhum lugar do código. Confirmado:
`grep -rn "freight_webhooks" supabase/functions/` continua vazio (zero disparador); `freight_webhooks` tem
0 linhas em produção; nenhuma trigger `AFTER INSERT/UPDATE` em `entregas`/`cotacoes` lê essa tabela, ao
contrário do padrão já aplicado para `client_webhooks` (`tr_webhook_entregas`/`tr_webhook_coletas` →
`fn_webhook_status_alterado`, migration `20261203190000`, essa sim ativa).

**Feito:** `FreightWebhooks.tsx` — texto trocado para "Cadastro do endpoint da transportadora... O envio
automático de eventos para este endpoint ainda não foi implementado — nenhum evento é disparado hoje."
Só texto estático, sem tocar schema, trigger ou função.

**Fora do escopo:** implementar o disparo real (trigger em `entregas`/cotações lendo `freight_webhooks`
por `event_type`, HTTP assinado via `net.http_post`, reaproveitando o padrão de
`fn_webhook_status_alterado`) é feature nova — decisão/priorização do dono.

**Verificado**: `npx vitest run src/components/transportadoras/FreightWebhooks.test.tsx` → 4/4; `npx tsc
--noEmit` e `npx eslint` limpos.

**Status**: RESOLVIDO (2026-12-10) para a honestidade da UI. Disparo real segue decisão do dono.
