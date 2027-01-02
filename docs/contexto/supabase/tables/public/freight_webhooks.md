# public.freight_webhooks

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 3 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |
| usada por views | public.freight_webhooks_sem_segredo |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `transportadora_id` | `uuid` | sim |  |  |  |
| 3 | `endpoint_url` | `text` | não |  |  |  |
| 4 | `secret_key` | `text` | sim |  |  |  |
| 5 | `event_type` | `text` | não |  |  |  |
| 6 | `is_active` | `boolean` | sim | `true` |  |  |
| 7 | `last_called_at` | `timestamp with time zone` | sim |  |  |  |
| 8 | `created_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 9 | `updated_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 10 | `contract_version` | `text` | não | `'v1'::text` |  | Versao do contrato negociada no recebimento (v1/v2). Fonte para decidir a descontinuacao do v1. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| freight_webhooks_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| freight_webhooks_transportadora_id_fkey | FOREIGN KEY | `FOREIGN KEY (transportadora_id) REFERENCES transportadoras(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| freight_webhooks_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX freight_webhooks_pkey ON public.freight_webhooks USING btree (id)` |
| idx_freight_webhooks_transportadora_id | btree | transportadora_id | não | sim |  | `CREATE INDEX idx_freight_webhooks_transportadora_id ON public.freight_webhooks USING btree (transportadora_id)` |
| idx_freight_webhooks_versao | btree | contract_version, created_at | não | sim |  | `CREATE INDEX idx_freight_webhooks_versao ON public.freight_webhooks USING btree (contract_version, created_at DESC)` |


## Policies (RLS)

### `Alcada grava webhooks de frete`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `eu_tenho_alcada_financeira()` |
| WITH CHECK | `eu_tenho_alcada_financeira()` |

### `Alcada le webhooks de frete`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `eu_tenho_alcada_financeira()` |
| WITH CHECK |  |

### `Servidor acessa webhooks de frete`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | service_role |
| USING | `true` |
| WITH CHECK | `true` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_freight_webhooks_updated_at | BEFORE | UPDATE | ROW | enabled | public.handle_updated_at |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
