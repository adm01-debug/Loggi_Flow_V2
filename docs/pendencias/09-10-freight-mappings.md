# 9.10 — freight_integration_mappings

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — a UI passou a gravar na tabela pelo PR #262 (`e6c1374`):
  `src/pages/ConfiguracoesFrete.tsx:201-207` (`toggleMapping`, update de `is_active`) e `:220-237`
  (`addMapping`, insert com `source_type`/`mapping_config`/`is_active`); a leitura está em `:154-164`
  (`useQuery` com `queryKey: ["freight-integration-mappings"]`). No backend, nenhuma edge function lê a
  tabela: `grep -r freight_integration_mappings supabase/functions/` não retorna nenhum arquivo, e
  `supabase/functions/carrier-webhook-receiver/index.ts` e `supabase/functions/nexus-webhook-receiver/index.ts`
  (destino padrão gravado em `:230`) não a consultam. No banco (`origin/contexto
docs/contexto/supabase/tables/public/freight_integration_mappings.md`) a tabela existe com RLS e 2
  policies (admin ALL, SELECT).
  **Falta**: nenhuma edge function consome `mapping_config`/`is_active`; ligar/desligar um "gateway" na
  tela não muda o processamento dos webhooks. Falta o `carrier-webhook-receiver`/`nexus-webhook-receiver`
  consultarem o mapeamento ativo da transportadora antes de processar, ou documentar explicitamente que a
  tela é apenas cadastro sem efeito no fluxo.
- **Status**: RESOLVIDO no código (2026-12-02, 2ª revisão) — o interruptor vale nos DOIS receptores e agora também para quem manda **código** (ex. "RTE"): o código passou a ser dado do próprio gateway, em `freight_integration_mappings.mapping_config.codigo_externo`. A migration de unicidade 20261202180000_unique_freight_integration_mappings.sql **está aplicada em produção** (conferido no catálogo em 2026-12-15: existe o índice ÚNICO reight_integration_mappings_codigo_externo_key e a versão consta em supabase_migrations.schema_migrations). Resta apenas o dono cadastrar o código de cada gateway na tela.
- **Evidência (2026-11-29)**: Confirmado por leitura direta: src/pages/ConfiguracoesFrete.tsx:154-164 (leitura), :201-207 (toggleMapping/update is_active), :220-237 (addMapping/insert com mapping_config.endpoint_url default '/functions/v1/nexus-webhook-receiver'), vindas do PR #262 (e6c1374 — confirmado em git log). grep -r 'freight_integration_mappings' em supabase/functions/ não retorna nenhum arquivo; carrier-webhook-receiver/index.ts e nexus-webhook-receiver/index.ts (os dois únicos arquivos que citam 'webhook-receiver' no grep) não consultam a tabela.
- **Falta (2026-11-29)**: Nenhuma edge function lê mapping_config/is_active; ligar/desligar o 'gateway' na tela não afeta o processamento real dos webhooks. Falta o carrier-webhook-receiver/nexus-webhook-receiver consultarem o mapeamento ativo, ou documentar que a tela é só cadastro.

## Execução (2026-12-02) — a ficha anterior dizia RESOLVIDO e nao estava

A revisão de 2026-12-02 mostrou que o fix anterior **não desligava nada no tráfego real**. Três
motivos, todos medidos:

1. `carrier-webhook-receiver/index.ts` consultava o mapeamento com `.maybeSingle()` e **descartava
   o erro**. `freight_integration_mappings` não tinha UNIQUE em `transportadora_id` (o `CREATE TABLE`
   em `supabase/migrations/20260517130051_ed84f541-8a5b-4134-a575-664859194fff.sql:14-22` só tem PK e
   FK) e a tela permitia vários gateways para a mesma transportadora. Com 2+ linhas o PostgREST
   devolve `PGRST116`, `data` vem `null`, o `if` não entrava e o evento era **processado** — falha
   aberta, sem erro na tela e sem log.
2. A checagem só rodava quando `carrier_id` era uuid. Transportadora real manda **código** (`RTE`),
   não o uuid interno: no tráfego real a checagem nunca rodava.
3. O `nexus-webhook-receiver` **não lia a tabela** — e é esse o endereço que a tela grava, exibe e
   manda copiar para a transportadora (`src/pages/ConfiguracoesFrete.tsx`,
   `/functions/v1/nexus-webhook-receiver`). O dono cadastrava o gateway pela tela, desligava, e os
   eventos continuavam entrando pelo endereço que a própria tela mandou usar.

### O que ficou pronto agora

- **`carrier-webhook-receiver/index.ts`**: `resolverTransportadoraIds()` resolve a transportadora por
  uuid, pela entrega citada no evento (`entregas.transportadora_id`, via `codigo_rastreamento` ou
  `numero_entrega`) ou pelo `nome_fantasia`; a consulta ao mapeamento usa `.in(...)` +
  `source_type = 'webhook'` (sem `.maybeSingle()`) e `gatewayDesligado()` recusa quando **todas** as
  linhas estão `is_active = false`. Erro de leitura do mapeamento **sobe** (500 + registro) em vez de
  ser engolido.
- **`nexus-webhook-receiver/index.ts`**: honra o interruptor nos dois caminhos — `messages.upsert`
  (transportadora já resolvida em uuid pelo telefone) e `source: 'generic_api'` (guarda `UUID_V4`
  para não cair no 22P02 do PostgREST).
- **Rastro do recusado**: o 403 grava em `webhook_inbound_failures` com `response_status: 403` (antes
  o único vestígio era um `log.warn`, e a tabela só recebia linha no caminho 500). Dá para listar o
  que foi barrado enquanto o gateway estava desligado e reprocessar.
- **Duplicata**: guarda na tela (`src/pages/ConfiguracoesFrete.tsx`, `addMapping`) + índice único em
  `supabase/migrations/20261202180000_unique_freight_integration_mappings.sql`
  (`(transportadora_id, source_type)`, com rollback em
  `supabase/rollbacks/20261202180000_rollback_unique_freight_integration_mappings.sql`).
  **Aplicada em produção** (conferido no catálogo em 2026-12-17): o índice único
  `freight_integration_mappings_transportadora_source_key` existe e a versão consta em
  `supabase_migrations.schema_migrations`. Medido por SELECT em 2026-12-02 antes de propor o UNIQUE: a
  tabela tem **0 linhas** e nenhuma duplicata, logo o índice não quebrou na criação.

## Revisão 2 (2026-12-02) — onde o fix anterior ainda não desligava nada

O revisor mediu e o furo era real: `resolverTransportadoraIds` só chegava ao uuid da
transportadora por (a) `carrier_id` já em uuid, (b) entrega citada no evento com
`transportadora_id` preenchido ou (c) `nome_fantasia` idêntico ao código. No banco oficial
`jvfhclubfpxrtrrazrgr` (SELECT em 2026-12-02): `entregas` tem **0 linhas** e `nome_fantasia`
vale `{Rodonaves, Lalamove, Total Express, Correios, Melhor Envio}` — **nenhum código** casa.
E a leitura do mapeamento estava dentro de `if (idsTransportadora.length > 0)`: com um evento
real `carrier_id = "RTE"` o bloco inteiro era pulado e o evento **aceito com o gateway
desligado**.

### Onde mora o código da transportadora (decisão)

Medido no banco oficial em 2026-12-02:

- `public.transportadoras`: 22 colunas, **nenhuma** de código/slug.
- `public.freight_integration_mappings`: `(id, transportadora_id, source_type,
mapping_config jsonb NOT NULL, is_active, created_at)`.
- `rodonaves-webhook` e `lalamove-webhook` **não** identificam a transportadora: são funções
  dedicadas, a transportadora é implícita no nome da função. Logo não havia convenção de
  código a reaproveitar.

**Decisão: o código é dado do GATEWAY, não da transportadora.** Ele passou a morar em
`mapping_config.codigo_externo`, o mesmo jsonb que a tela `/configuracoes-frete` já gravava
com `endpoint_url`. Por quê:

1. A tabela do interruptor é a dona do dado — quem liga/desliga é o gateway, e é o gateway que
   conhece o código combinado com a transportadora.
2. O jsonb já existe e é `NOT NULL`: **nenhuma coluna nova**, nenhum DDL de coluna em produção
   e nenhuma regeneração de `src/integrations/supabase/types.ts`.
3. A mesma transportadora pode ter gateways diferentes por canal (`source_type`), cada um com
   seu código.

A alternativa (coluna `codigo` em `transportadoras`) foi descartada: exige DDL em produção
antes de qualquer efeito, e amarra um código por transportadora quando o código é do contrato
com o canal.

### O que ficou pronto nesta revisão

- **`carrier-webhook-receiver/index.ts`**: `lerMapeamentosWebhook()` lê o mapeamento por
  **código** (`mapping_config->>codigo_externo`, `ilike` sem curinga) **e** pelos uuids
  resolvidos, e `deveRecusarEvento()` passou a ser a decisão completa e exportada. A checagem
  **não** está mais condicionada a ter uuid resolvido: `carrier_id = "RTE"` com gateway
  desligado agora recusa (403).
- **`nexus-webhook-receiver/index.ts`**: `gatewayDesligado()` aceita uuid **e** código, então o
  caminho `source: 'generic_api'` honra o interruptor também quando chega código livre (antes o
  guarda `UUID_V4` pulava a checagem inteira).
- **Idempotência no nexus**: a recusa `liberarChaveIdempotencia()` devolve a chave antes do 403.
  Antes, a 1ª tentativa recebia 403 e a **retentativa** da transportadora caía na duplicata e
  recebia `200 {success:true}` com o gateway desligado — e o rastro em
  `webhook_inbound_failures` era de uma tentativa só. Agora os dois receptores respondem igual
  para o mesmo evento repetido.
- **Tela** (`src/pages/ConfiguracoesFrete.tsx`): campo "Código da transportadora no webhook" no
  diálogo de criação (normalizado em maiúsculas, validado `^[A-Z0-9.-]{2,40}$`), guarda contra
  código repetido, e a lista mostra o código — ou avisa `sem código (interruptor não barra
eventos)` no gateway que ficou sem.
- **Unicidade do código**: `supabase/migrations/20261202190000_codigo_externo_freight_gateway.sql`
  cria índice único parcial em `(source_type, upper(mapping_config->>'codigo_externo'))`
  (rollback em `supabase/rollbacks/20261202190000_rollback_codigo_externo_freight_gateway.sql`).
  Dois gateways com o mesmo código deixariam a decisão ambígua, porque o receptor só recusa
  quando **todas** as linhas lidas estão desligadas. **Aplicada em produção** (2026-12-17): o índice
  `freight_integration_mappings_codigo_externo_key` existe e a versão consta em
  `supabase_migrations.schema_migrations`.
- **Contrato de CORS ajustado**: `tests/contracts/cors-restantes.spec.ts:15` passou para
  `{ respostas: 14, comHeaders: 8 }` (o 403 do interruptor). Era check obrigatório vermelho.
- **Nit fechado**: a consulta a `entregas` em `resolverTransportadoraIds` passou a filtrar
  `deleted_at IS NULL` e a ordenar por `created_at desc` — `codigo_rastreamento` não é único,
  então sem `order` a transportadora escolhida era arbitrária.

### Evidência (comandos rodados em 2026-12-02)

```
$ /home/user/.deno1/bin/deno test --allow-all supabase/functions/carrier-webhook-receiver/
ok | 18 passed | 0 failed | 3 ignored

# prova do defeito: replica da decisao da rodada anterior (index.ts:265-298 daquela versao),
# com entregas vazia, nome_fantasia != codigo e gateway DESLIGADO para carrier_id = "RTE":
$ deno test --allow-all --no-check <scratchpad>/rodada1/drible_test.ts
gateway desligado para 'RTE' deve recusar o evento ... FAILED   # Actual false / Expected true
# o mesmo cenario no codigo de agora:
#   deveRecusarEvento(...) -> { recusar: true, alvo: "codigo=RTE" }   (teste verde)

$ npx vitest run tests/contracts
Test Files  1 failed | 66 passed (67)    # a falha restante e gate-mfa.spec.ts (outro escopo)
$ npx vitest run tests/contracts/cors-restantes.spec.ts
Test Files  1 passed (1) | Tests 22 passed (22)

$ npm run validate:no-console
✅ No raw console.* calls in supabase/functions (134 files)

$ npx eslint src/pages/ConfiguracoesFrete.tsx    # sem saida = 0 erro, 0 warning
$ npx tsc --noEmit                               # 0 erro
```

### O que continua em aberto

- **Gateway sem código cadastrado não barra nada.** A regra de sempre continua: sem linha de
  mapeamento que case, o evento é aceito. Quem criar gateway deixando o campo "Código da
  transportadora no webhook" vazio vê o aviso `sem código (interruptor não barra eventos)` na
  lista, mas o evento dessa transportadora passa. Os 0 gateways cadastrados hoje (medido:
  `freight_integration_mappings` tem 0 linhas) precisam ser criados pelo dono com o código.
- **Migrations não aplicadas**: `20261202180000` (UNIQUE por transportadora/source_type) e
  `20261202190000` (único por código). DDL em produção é decisão do dono. Sem elas a proteção
  contra duplicata só existe na UI, que lê o cache do React Query — dois admins em paralelo
  ainda inserem duplicata.
- **Teste permanente do nexus**: a correção da idempotência foi medida por contrato de ordem
  (`claimIdempotencyKey` → `liberarChaveIdempotencia` → 403), rodado no scratchpad: falha no
  código anterior (2 recusas sem liberar a chave), passa agora. Um teste versionado exige
  `supabase/functions/nexus-webhook-receiver/*_test.ts`, que ficou **fora do escopo** desta
  execução.
- **`deno check supabase/functions/nexus-webhook-receiver/index.ts`** acusa 2 erros de tipo
  (`rl.retryAfter` e `redact(phone)` em `log.info`) **herdados da `main`** — reproduzidos na cópia do
  HEAD, nada a ver com este fix. A CI não os vê porque esse arquivo não é importado por teste algum.
