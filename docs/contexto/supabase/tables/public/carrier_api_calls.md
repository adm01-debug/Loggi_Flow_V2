# public.carrier_api_calls

> Uma linha por chamada do carrier-gateway (etapa 032). Retencao de 30 dias por cleanup_carrier_api_calls().

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `bigint` | não | `nextval('carrier_api_calls_id_seq'::regclass)` |  |  |
| 2 | `carrier` | `text` | não |  |  |  |
| 3 | `operation` | `text` | não |  |  |  |
| 4 | `status_code` | `integer` | não |  |  |  |
| 5 | `ok` | `boolean` | não |  |  |  |
| 6 | `latency_ms` | `integer` | não |  |  |  |
| 7 | `error_code` | `text` | sim |  |  |  |
| 8 | `error_message` | `text` | sim |  |  |  |
| 9 | `user_id` | `uuid` | sim |  |  |  |
| 10 | `request_id` | `text` | sim |  |  |  |
| 11 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| carrier_api_calls_latency_ms_check | CHECK | `CHECK (latency_ms >= 0)` |  |  | sim |
| carrier_api_calls_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| carrier_api_calls_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX carrier_api_calls_pkey ON public.carrier_api_calls USING btree (id)` |
| idx_carrier_api_calls_carrier_created | btree | carrier, created_at | não | sim |  | `CREATE INDEX idx_carrier_api_calls_carrier_created ON public.carrier_api_calls USING btree (carrier, created_at DESC)` |
| idx_carrier_api_calls_created | btree | created_at | não | sim |  | `CREATE INDEX idx_carrier_api_calls_created ON public.carrier_api_calls USING btree (created_at DESC)` |
| idx_carrier_api_calls_falhas | btree | carrier, created_at | não | sim | `(ok = false)` | `CREATE INDEX idx_carrier_api_calls_falhas ON public.carrier_api_calls USING btree (carrier, created_at DESC) WHERE (ok = false)` |


## Policies (RLS)

### `carrier_api_calls: admin le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
