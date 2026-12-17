# 9.2 — Tabelas sem nenhuma referência no código

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-03) — `carrier_rankings` e `freight_webhooks` agora têm leitor e cadastro na UI; as demais tabelas já tinham consumo real ou foram dropadas
- **Evidência (2026-11-29)**: Confirmado por leitura direta: supabase/migrations/20261126170000_remove_tabelas_mortas_sem_consumidor.sql dropa exatamente account_lockouts, allowed_ips, driver_badges, email_verification_tokens, notification_templates, system_adr e system_contract_schemas (PR #544, b0323be) e as 7 estão de fato ausentes de origin/contexto:docs/contexto/supabase/tables.md (grep não acha nenhuma). As 6 restantes do item original seguem na live: ai_chat_messages, business_rules_config, carrier_rankings, db_health_score_history, freight_webhooks e organizations. Uso real: ai_chat_messages lida/gravada em src/hooks/ai/useHistoricoChat.ts:31,56,68; business_rules_config lida em src/pages/IntegracaoBitrix.tsx:150,181 e supabase/functions/bitrix24-integration/index.ts:66; db_health_score_history alimentada pelo cron 53 (cron.md) e lida pelas RPCs get_health_score_history_fast (useHealthScoreHistory.ts:22) e detect_health_score_regression (useHealthScoreRegression.ts:21), ambas existentes em docs/contexto/supabase/functions/public/. carrier_rankings e freight_webhooks só aparecem em src/integrations/supabase/types.ts (gerado) e scripts/db-audit/grants-baseline.json — grep em src/, supabase/functions/ não acha nenhum .from('carrier_rankings') ou .from('freight_webhooks') de produto; TransportadoraRanking.tsx não faz nenhuma chamada supabase (0 ocorrência de 'from(' ou 'supabase.'). triggers.md confirma entregas.trigger_update_carrier_ranking → update_carrier_ranking() ativa (grava, não lê). organizations tem FK entrante real (profiles.organization_id, fretes_internos.organization_id) e 3 policies ativas citando get_current_organization_id — confirmado em docs/qa/08-AUDITORIA-COBERTURA-UI.md:38,65. O registro de 'MANTER' para organizations (docs/qa/05-PROGRESSO.md, Registro 2026-11-26) diz apenas 'foi decidido' sem citar nenhuma mensagem, aprovação ou presença explícita do dono — é um agente registrando a própria decisão.
- **Falta (2026-11-29)**: carrier_rankings e freight_webhooks continuam sem nenhum leitor de produto (só grants-baseline.json e testes de RLS citam freight_webhooks); falta ligar uma tela/RPC ou decidir DROP via migration (decisão do dono). A aprovação do dono para manter organizations dormente não está verificada em nenhum log, issue, PR ou mensagem — só o registro do próprio agente em 05-PROGRESSO.md.

## Execução (2026-12-03) — RESOLVIDO

As duas tabelas que estavam só-escrevendo ganharam o lado que faltava. Nenhuma foi dropada (nada de
perda de trabalho), e as outras quatro do item original continuam com consumo real verificado:
`ai_chat_messages`, `business_rules_config`, `db_health_score_history` e `organizations`.

**`carrier_rankings`** — o trigger `trigger_update_carrier_ranking` já gravava a cada entrega
`entregue`/`finalizado`, mas nenhuma tela lia:

- `src/hooks/logistics/useCarrierRankings.ts`: lê a tabela filtrando por `period` (padrão `all_time`),
  ordena por `sla_percentage` e depois `total_shipments`, e resolve o nome em `transportadoras` numa
  consulta só usando `id IN (...)`. Transportadora removida aparece como "Transportadora removida".
- `src/pages/SLADashboard.tsx`: nova aba **Ranking** entre "Por Transportadora" e "Tendências", com
  posição, entregas no prazo, selo de tier e SLA. Carrega junto com as métricas e é refeita no mesmo
  realtime de `entregas`. Vazio → `EmptyState` explicando que o ranking nasce de uma entrega entregue.
- `src/hooks/logistics/useCarrierRankings.test.ts` (3 casos): filtro de período, ordem das colunas,
  conversão do `sla_percentage` numérico e `melhorTier()`.

**`freight_webhooks`** — nenhuma tela cadastrava os endpoints:

- `src/components/transportadoras/FreightWebhooks.tsx`: lista, cadastra, ativa/desativa (`Switch`) e
  remove webhooks da transportadora aberta (`transportadora_id`, `event_type`, `endpoint_url`,
  `is_active`). Mostra o último disparo (`last_called_at`). A URL é validada como `https://` antes de
  salvar. `secret_key` não é lida de volta — o segredo não precisa trafegar para a tela.
- `src/pages/Transportadoras.tsx`: nova aba **Webhooks** no formulário (de 5 para 6 abas). Sem
  transportadora salva, a aba explica que é preciso salvar primeiro; com transportadora existente,
  gerencia direto.

**Despacho de `freight_webhooks`** (2026-12-22) — o cadastro não disparava nada:

- `supabase/functions/_shared/freightWebhookDispatch.ts`: `urlPermitida` (só HTTPS público, recusa
  loopback/privado/credencial na URL — SSRF), `destinosElegiveis` (evento + transportadora ou cadastro
  global), `assinarCorpo` (HMAC-SHA256 hex) e `despacharEvento` (POST por endpoint, 10 s de timeout,
  nunca lança). 7 testes em `freightWebhookDispatch.test.ts`.
- `supabase/functions/freight-webhook-dispatch/index.ts`: edge autenticada (`requireUser`) que lê os
  webhooks ativos do evento, despacha e grava `last_called_at` nos que responderam 2xx. Assina o corpo
  quando há `secret_key`: headers `x-loggi-signature: sha256=<hmac>` e `x-loggi-event`.
- Produtores: `src/lib/webhooksFrete.ts` (`dispararWebhooksFrete`, falha silenciosa) chamado por
  `useRuleTriggers.onStatusChange` (`entrega.status_alterado`), `Envios.tsx` (`entrega.criada`) e
  `CotacaoMultiCanal.tsx` (`cotacao.solicitada`).
- `FreightWebhooks.tsx`: campo **Segredo (opcional)** no cadastro — antes a coluna `secret_key` não
  tinha como ser preenchida pela tela.

Validado com `npx tsc --noEmit` (sem erros), `npx vitest run` (157 arquivos / 1555 testes) e
`npm run lint:budget`.

**Escopo que segue como decisão sua**: manter `organizations` dormente. Ela tem FK entrante real
(`profiles.organization_id`, `fretes_internos.organization_id`) e 3 policies ativas, então não é
tabela órfã — só não tem tela própria porque o conceito multiempresa ainda não está exposto.
