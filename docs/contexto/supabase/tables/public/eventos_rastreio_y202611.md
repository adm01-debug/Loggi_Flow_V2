# public.eventos_rastreio_y202611

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 2 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |
| partição de | public.eventos_rastreio |
| bound | `FOR VALUES FROM ('2026-11-01 00:00:00+00') TO ('2026-12-01 00:00:00+00')` |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `envio_id` | `uuid` | não |  |  |  |
| 3 | `ocorrido_em` | `timestamp with time zone` | não |  |  |  |
| 4 | `codigo_original` | `text` | não |  |  |  |
| 5 | `codigo_normalizado` | `text` | sim |  |  |  |
| 6 | `fase` | `text` | sim |  |  |  |
| 7 | `descricao` | `text` | sim |  |  |  |
| 8 | `motivo` | `text` | sim |  |  |  |
| 9 | `nova_data` | `timestamp with time zone` | sim |  |  |  |
| 10 | `fonte` | `text` | não |  |  |  |
| 11 | `raw` | `jsonb` | sim |  |  |  |
| 12 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| eventos_rastreio_envio_id_fkey | FOREIGN KEY | `FOREIGN KEY (envio_id) REFERENCES envios_transportadora(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| eventos_rastreio_y202611_pkey | PRIMARY KEY | `PRIMARY KEY (id, ocorrido_em)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| eventos_rastreio_y202611_envio_id_ocorrido_em_codigo_origin_idx | btree | envio_id, ocorrido_em, codigo_original | sim | sim |  | `CREATE UNIQUE INDEX eventos_rastreio_y202611_envio_id_ocorrido_em_codigo_origin_idx ON public.eventos_rastreio_y202611 USING btree (envio_id, ocorrido_em, codigo_original)` |
| eventos_rastreio_y202611_envio_id_ocorrido_em_idx | btree | envio_id, ocorrido_em | não | sim |  | `CREATE INDEX eventos_rastreio_y202611_envio_id_ocorrido_em_idx ON public.eventos_rastreio_y202611 USING btree (envio_id, ocorrido_em DESC)` |
| eventos_rastreio_y202611_fase_idx | btree | fase | não | sim | `(fase IS NOT NULL)` | `CREATE INDEX eventos_rastreio_y202611_fase_idx ON public.eventos_rastreio_y202611 USING btree (fase) WHERE (fase IS NOT NULL)` |
| eventos_rastreio_y202611_pkey | btree | id, ocorrido_em | sim | sim |  | `CREATE UNIQUE INDEX eventos_rastreio_y202611_pkey ON public.eventos_rastreio_y202611 USING btree (id, ocorrido_em)` |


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
