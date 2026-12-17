# public.entrega_itens

> Itens do pedido do Champions nesta remessa (uma entrega = uma remessa). Fonte de pedido.despachado/pedido.entregue (contratos exigem champions_item_id e quantidade).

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
| 2 | `entrega_id` | `uuid` | não |  |  |  |
| 3 | `champions_item_id` | `text` | não |  |  |  |
| 4 | `quantidade` | `numeric` | não |  |  |  |
| 5 | `peso_kg` | `numeric` | sim |  |  |  |
| 6 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| entrega_itens_champions_item_id_check | CHECK | `CHECK (length(btrim(champions_item_id)) > 0)` |  |  | sim |
| entrega_itens_entrega_id_champions_item_id_key | UNIQUE | `UNIQUE (entrega_id, champions_item_id)` |  |  | sim |
| entrega_itens_entrega_id_fkey | FOREIGN KEY | `FOREIGN KEY (entrega_id) REFERENCES entregas(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| entrega_itens_peso_kg_check | CHECK | `CHECK (peso_kg IS NULL OR peso_kg >= 0::numeric)` |  |  | sim |
| entrega_itens_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| entrega_itens_quantidade_check | CHECK | `CHECK (quantidade > 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| entrega_itens_entrega_id_champions_item_id_key | btree | entrega_id, champions_item_id | sim | sim |  | `CREATE UNIQUE INDEX entrega_itens_entrega_id_champions_item_id_key ON public.entrega_itens USING btree (entrega_id, champions_item_id)` |
| entrega_itens_entrega_idx | btree | entrega_id | não | sim |  | `CREATE INDEX entrega_itens_entrega_idx ON public.entrega_itens USING btree (entrega_id)` |
| entrega_itens_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX entrega_itens_pkey ON public.entrega_itens USING btree (id)` |


## Policies (RLS)

### `Authenticated can read entrega_itens`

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
| tr_eventos_loggi_entrega_toque | AFTER | INSERT OR UPDATE | ROW | enabled | public.eventos_loggi_entrega_toque |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
