# public.coleta_itens

> Itens coletados por coleta (contrato coleta.realizada exige champions_item_id, quantidade e peso_kg por item).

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
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `coleta_id` | `uuid` | não |  |  |  |
| 3 | `champions_item_id` | `text` | não |  |  |  |
| 4 | `quantidade` | `numeric` | não |  |  |  |
| 5 | `peso_kg` | `numeric` | sim |  |  |  |
| 6 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| coleta_itens_champions_item_id_check | CHECK | `CHECK (length(btrim(champions_item_id)) > 0)` |  |  | sim |
| coleta_itens_coleta_id_champions_item_id_key | UNIQUE | `UNIQUE (coleta_id, champions_item_id)` |  |  | sim |
| coleta_itens_coleta_id_fkey | FOREIGN KEY | `FOREIGN KEY (coleta_id) REFERENCES coletas(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| coleta_itens_peso_kg_check | CHECK | `CHECK (peso_kg IS NULL OR peso_kg >= 0::numeric)` |  |  | sim |
| coleta_itens_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| coleta_itens_quantidade_check | CHECK | `CHECK (quantidade > 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| coleta_itens_coleta_id_champions_item_id_key | btree | coleta_id, champions_item_id | sim | sim |  | `CREATE UNIQUE INDEX coleta_itens_coleta_id_champions_item_id_key ON public.coleta_itens USING btree (coleta_id, champions_item_id)` |
| coleta_itens_coleta_idx | btree | coleta_id | não | sim |  | `CREATE INDEX coleta_itens_coleta_idx ON public.coleta_itens USING btree (coleta_id)` |
| coleta_itens_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX coleta_itens_pkey ON public.coleta_itens USING btree (id)` |


## Policies (RLS)

### `Authenticated can read coleta_itens`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `true` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| tr_eventos_loggi_coleta_toque | AFTER | INSERT OR UPDATE | ROW | enabled | public.eventos_loggi_coleta_toque |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
