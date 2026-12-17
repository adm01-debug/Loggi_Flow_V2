# Ecossistema Promo Brindes — quem faz o quê e como o dado anda

Levantado em **06/12/2026** lendo o código de produção de cada repositório (edge functions, migrations,
`supabase/config.toml`) e a documentação de cada sistema. Toda seta abaixo cita o arquivo de origem.

Responde três perguntas que aparecem em toda sessão, em qualquer repositório: **quem é dono deste dado**,
**quem manda a mensagem** e **por onde ela passa**.

## 1. Papel de cada sistema

| Sistema | Papel | O que é dono |
|---|---|---|
| **Promo Gifts V4** | Monta o **orçamento** (catálogo, personalização, preço) e o apresenta ao cliente | Catálogo de produtos, técnicas de personalização, preço de gravação, orçamento (`quotes`) |
| **Promo Champions V2.1** | **CRM dos vendedores**: transforma orçamento em venda | Orçamento comercial, venda/pedido (`orders`), pipeline, vendedor, comissão |
| **Promo Finance V2** | **Financeiro**: contas a receber, análise de crédito, fiscal | Conta a receber, crédito do cliente, tributário |
| **Promo Supply V2** | **Compras**: pedido aprovado vira solicitação de compra do material | Solicitação de compra, cotação de fornecedor |
| **Promo Design V2** | **Design e ordem de serviço**: mockup vira arte; OS fechada vira produção | Mockup, arte, **ordem de serviço (OS)** |
| **Fast Gravacoes V2** | **Personalização/produção**: executa a OS fechada | Execução da personalização |
| **Singu V2** | **Cadastro mestre** de empresas e contatos (clientes, fornecedores, transportadoras) | `companies`, `contacts` |
| **Departamento Pessoal V3** | **Pessoal**: colaboradores, cargos, lotação | Colaborador, cargo |
| **Loggi Flow V2** | **Logística**: cotação de frete, coleta, rastreio, expedição | Envio, coleta, prazo, janela de entrega |

Cadastro mestre é **sincronizado**, não copiado: `docs/FONTE-DE-DADOS-CADASTROS.md`.

## 2. Caminho do negócio

```
  Promo Gifts V4 ──1. orçamento enviado──► Promo Champions V2.1
                                               │
                                    2. aprovado: orçamento vira pedido
                                               │
              ┌────────────────────────────────┼────────────────────────────────┐
      3a. crédito (1ª venda)          3b. pedido aprovado                 3c. design
              ▼                                ▼                                ▼
     Promo Finance V2                 Promo Supply V2                  Promo Design V2
              │  decisão de crédito            (solicitação                      │ OS fechada
              └──────► volta ao Champions       de compra)                     ▼
                                                                     Fast Gravacoes V2
```

### 1. Orçamento: Gifts → Champions

- Quem dispara: `fn_notify_champions_on_quote_status()` + trigger em `quotes`
  (`Promo_Gifts_V4/supabase/migrations/20260710113150_fn_notify_champions_on_quote_status.sql:15`) e a edge
  `quote-sync-promo-champions` (`supabase/functions/quote-sync-promo-champions/index.ts:16`).
- Contrato: `{ event, correlation_key, payload }`, HMAC-SHA256 hex em `x-webhook-signature`, mais
  `x-webhook-event` e `x-correlation-key`.
- Receptor: `Promo_Champions_V2.1/supabase/functions/receive-quote-sync/index.ts` → `quotes_inbound`,
  dedupe por `correlation_key`.

### 2. Orçamento aprovado → pedido (dentro do Champions)

- `convert_quote_to_order()` (`20260718000005_fix_trg_convert_quote_to_order_guard.sql:18`) cria a linha em
  `orders`. A máquina de estados da venda é do Champions.
- O Gifts recebe o status de volta: `enqueue_v4_callback()` + trigger em `quotes`
  (`20260706160203_...sql:284`) → `notify-v4-quote-status` (`sent`, `approved`, `rejected`, `expired`) →
  `Promo_Gifts_V4/supabase/functions/receive-crm-callback/index.ts` → `crm_callback_events` →
  `crm-callback-reprocess` (`:45-50`).

### 3a. Crédito: Champions ↔ Finance

- `credit-dispatch` (`Promo_Champions_V2.1/supabase/functions/credit-dispatch/index.ts:31`) → `credito-solicitacao`
  do Finance, com `PROMO_FINANCE_CREDITO_WEBHOOK_SECRET`.
- Analista decide em `credito-analise` (`Promo_Finance_V2/supabase/functions/credito-analise/index.ts:2`),
  que chama `receive-credit-decision` no Champions (`receive-credit-decision/index.ts:43`).
- Regra: análise disparada **na 1ª venda** (`20261128130000_analise_credito_primeira_venda.sql`).

### 3b. Pedido aprovado → Supply

- Cada item do pedido vira linha em `supply_outbox` (`20261126090000_champions_supply_outbox.sql`);
  `supply-dispatch` entrega ao `receive-os-sync` do Supply com HMAC, por linha, com backoff e dead-letter.
- Receptor cria a **solicitação de compra** (`solicitacoes`), idempotente por `os_id`.
- Decisão registrada: **o Supply não é acionado pelo Design** — a compra nasce no Champions
  (`Promo_Design_V2/supabase/migrations/20261124111500_integracao_os_so_fast_gravacoes.sql:6`), e
  `20261203160000_os_integracao_so_fast_gravacoes.sql:11` devolve a OS ao destino único (Fast Gravacoes).

### 3c. Design e OS: Design ↔ Champions, Design → Fast Gravacoes

- `mockup_drafts` → `integration_enqueue(..., 'champions', ...)` → `receive-design-sync` do Champions
  (`Promo_Design_V2/supabase/migrations/20261125120000_integration_multi_destino.sql:329`) → `designs_inbound`
  (`20261125150000_designs_inbound.sql:6`).
- OS fechada/concluída → `fast_gravacoes`, drenada pelo `integration-dispatcher` em cron de 1 minuto
  (`20261125120000_integration_multi_destino.sql:516`).
- Fila única `integration_queue`, UNIQUE em `(entity, entity_id, event, destination)`: reenvio coalesce;
  `skipped` não queima tentativa (lacuna de cadastro ≠ erro).

### 4. Como o contas a receber nasce hoje

- `Promo_Finance_V2/supabase/functions/bitrix24-sync/index.ts:196-258` — `sync_deals` lê `crm.deal.list` do
  Bitrix24 e grava `conta_receber` (`bitrix_deal_id`, `valor`, `data_vencimento`).
- Ou seja: **o elo do Finance é o Bitrix24**, não uma mensagem direta do Champions.

## 3. Lacunas medidas

Achados de leitura de código. Nada foi alterado.

1. **Finance não recebe a venda do Champions diretamente.** O caminho real é Champions → Bitrix24 → Finance;
   `grep` por receptor de venda/pedido em `Promo_Finance_V2/supabase`: zero resultados. Venda sem deal
   correspondente no Bitrix não vira conta a receber.
2. **O Design não é acionado pelo Champions.** O Champions recebe design (`designs_inbound`), mas não existe
   função que peça abertura de OS no Design a partir de um pedido aprovado. A OS nasce dentro do Design.
3. **O Gifts não sabe que o orçamento virou pedido.** O callback devolve `approved`, mas não há evento com o
   número do pedido; `order_id` existe em `order_items` de loja do próprio Gifts, não como ponte para o
   Champions.
4. **Todo elo depende de um par de secrets HMAC** provisionado nos dois projetos
   (`PROMO_CHAMPIONS_WEBHOOK_SECRET`, `PROMO_FINANCE_CREDITO_WEBHOOK_SECRET`, `PROMO_DESIGN_WEBHOOK_SECRET`,
   segredo do `receive-os-sync`), com fail-closed (503) quando falta. Secret ausente é seta muda, não erro
   visível.

## 4. Regras que valem para toda seta

- **Envelope único**: `{ event, correlation_key, payload }`, HMAC-SHA256 hex em `x-webhook-signature`,
  `x-webhook-event`, `x-correlation-key`. Integração nova copia este formato.
- **Idempotência por chave de negócio**: reenvio devolve 200 com a mesma entidade, nunca cria a segunda.
- **Fila com estado**: `pending | delivered | failed | dead | skipped`, coalescing por chave; erro transitório
  não envenena a chave.
- **`verify_jwt = false` só com HMAC validado no código**, fail-closed sem segredo.
- **Cada sistema é dono do seu dado.** Ninguém escreve na tabela do vizinho: manda mensagem e o vizinho decide.

## 5. Onde aprofundar

- Contratos do Champions: `Promo_Champions_V2.1/docs/estado/13_INTEGRACOES.md`.
- Webhooks de OS do Design: `Promo_Design_V2/docs/pendencias/PND-10-webhooks-erp.md`.
- Gifts → Champions: `Promo_Gifts_V4/docs/promo-champions/README.md`.
- Cadastro mestre e sincronização: `docs/FONTE-DE-DADOS-CADASTROS.md` (este repositório).