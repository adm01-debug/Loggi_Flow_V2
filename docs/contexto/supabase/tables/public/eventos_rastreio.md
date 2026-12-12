# public.eventos_rastreio

> Trilha de eventos de rastreio de qualquer transportadora, particionada por mes. Etapa 015.

| propriedade | valor |
|---|---|
| tipo | partitioned |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |
| chave de partição | `RANGE (ocorrido_em)` |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `envio_id` | `uuid` | não |  |  |  |
| 3 | `ocorrido_em` | `timestamp with time zone` | não |  |  |  |
| 4 | `codigo_original` | `text` | não |  |  |  |
| 5 | `codigo_normalizado` | `text` | sim |  |  |  |
| 6 | `fase` | `text` | sim |  |  | Fase canonica resolvida pelo dicionario `codigos_rastreio` (etapa 016). |
| 7 | `descricao` | `text` | sim |  |  |  |
| 8 | `motivo` | `text` | sim |  |  |  |
| 9 | `nova_data` | `timestamp with time zone` | sim |  |  |  |
| 10 | `fonte` | `text` | não |  |  | Origem do evento: rodonaves-tracking, rodonaves-webhook, lalamove-webhook, melhor-envio, manual... |
| 11 | `raw` | `jsonb` | sim |  |  |  |
| 12 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| eventos_rastreio_envio_id_fkey | FOREIGN KEY | `FOREIGN KEY (envio_id) REFERENCES envios_transportadora(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| eventos_rastreio_pkey | PRIMARY KEY | `PRIMARY KEY (id, ocorrido_em)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| eventos_rastreio_envio_idx | btree | envio_id, ocorrido_em | não | sim |  | `CREATE INDEX eventos_rastreio_envio_idx ON ONLY public.eventos_rastreio USING btree (envio_id, ocorrido_em DESC)` |
| eventos_rastreio_fase_idx | btree | fase | não | sim | `(fase IS NOT NULL)` | `CREATE INDEX eventos_rastreio_fase_idx ON ONLY public.eventos_rastreio USING btree (fase) WHERE (fase IS NOT NULL)` |
| eventos_rastreio_pkey | btree | id, ocorrido_em | sim | sim |  | `CREATE UNIQUE INDEX eventos_rastreio_pkey ON ONLY public.eventos_rastreio USING btree (id, ocorrido_em)` |
| eventos_rastreio_unico | btree | envio_id, ocorrido_em, codigo_original | sim | sim |  | `CREATE UNIQUE INDEX eventos_rastreio_unico ON ONLY public.eventos_rastreio USING btree (envio_id, ocorrido_em, codigo_original)` |


## Policies (RLS)

### `Admins can write eventos_rastreio`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Authenticated can read eventos_rastreio`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `true` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
