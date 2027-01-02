# public.pedido_itens

> Total de itens do pedido do Champions (pedido.formalizado v2). Fonte de "total" em loggi_conferir_envio_parcial: completo ou resto nao exige autorizacao; parcial exige.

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
| 1 | `pedido_id` | `text` | não |  |  |  |
| 2 | `champions_item_id` | `text` | não |  |  |  |
| 3 | `quantidade` | `integer` | não |  |  |  |
| 4 | `formalizado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 5 | `alterado_em` | `timestamp with time zone` | sim |  |  | Ultimo pedido.alterado deste item: vale o menor entre o autorizado e o total atual. |
| 6 | `cancelado_em` | `timestamp with time zone` | sim |  |  | pedido.cancelado: item nao conta mais no total nem no despacho. |
| 7 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pedido_itens_champions_item_id_check | CHECK | `CHECK (length(btrim(champions_item_id)) > 0)` |  |  | sim |
| pedido_itens_pedido_id_check | CHECK | `CHECK (length(btrim(pedido_id)) > 0)` |  |  | sim |
| pedido_itens_pkey | PRIMARY KEY | `PRIMARY KEY (pedido_id, champions_item_id)` |  |  | sim |
| pedido_itens_quantidade_check | CHECK | `CHECK (quantidade > 0)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| pedido_itens_pkey | btree | pedido_id, champions_item_id | sim | sim |  | `CREATE UNIQUE INDEX pedido_itens_pkey ON public.pedido_itens USING btree (pedido_id, champions_item_id)` |


## Policies (RLS)

### `E382 pedido_itens leitura com papel`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_ler_dado_sensivel(auth.uid())` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
