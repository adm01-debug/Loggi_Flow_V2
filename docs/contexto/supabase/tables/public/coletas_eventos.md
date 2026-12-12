# public.coletas_eventos

> Trilha de reagendamento, cancelamento e ocorrencia das coletas. Etapa 018.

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


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `coleta_id` | `uuid` | não |  |  |  |
| 3 | `tipo` | `text` | não |  |  |  |
| 4 | `status_anterior` | `coleta_status` | sim |  |  |  |
| 5 | `status_novo` | `coleta_status` | sim |  |  |  |
| 6 | `motivo` | `text` | sim |  |  |  |
| 7 | `janela_inicio` | `timestamp with time zone` | sim |  |  |  |
| 8 | `janela_fim` | `timestamp with time zone` | sim |  |  |  |
| 9 | `ocorrido_em` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `registrado_por` | `uuid` | sim |  |  |  |
| 11 | `payload` | `jsonb` | sim |  |  |  |
| 12 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| coletas_eventos_coleta_id_fkey | FOREIGN KEY | `FOREIGN KEY (coleta_id) REFERENCES coletas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| coletas_eventos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| coletas_eventos_registrado_por_fkey | FOREIGN KEY | `FOREIGN KEY (registrado_por) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |
| coletas_eventos_tipo_valido | CHECK | `CHECK (tipo = ANY (ARRAY['solicitacao'::text, 'reagendamento'::text, 'cancelamento'::text, 'ocorrencia'::text, 'finalizacao'::text, 'conferencia'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| coletas_eventos_coleta_idx | btree | coleta_id, ocorrido_em | não | sim |  | `CREATE INDEX coletas_eventos_coleta_idx ON public.coletas_eventos USING btree (coleta_id, ocorrido_em DESC)` |
| coletas_eventos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX coletas_eventos_pkey ON public.coletas_eventos USING btree (id)` |


## Policies (RLS)

### `Admins can write coletas_eventos`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Authenticated can read coletas_eventos`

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
