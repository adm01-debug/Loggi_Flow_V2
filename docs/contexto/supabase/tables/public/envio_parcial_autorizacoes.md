# public.envio_parcial_autorizacoes

> Quanto o Coordenador Comercial (Champions) autorizou despachar por item de pedido. Fonte: pedido.decisao_tomada@1 assunto=envio_parcial decisao=aprovada. A chave unica (champions_decisao_id, champions_item_id) impede somar o mesmo aviso duas vezes. pedido.cancelado marca cancelada_em.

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
| 2 | `champions_pedido_id` | `text` | não |  |  |  |
| 3 | `champions_decisao_id` | `text` | não |  |  |  |
| 4 | `champions_item_id` | `text` | não |  |  |  |
| 5 | `quantidade` | `numeric` | não |  |  | O que ESTA autorizacao libera, nao o acumulado. Duas autorizacoes do mesmo pedido sao dois avisos e somam. |
| 6 | `pedido_numero` | `text` | sim |  |  |  |
| 7 | `evento_id` | `uuid` | não |  |  |  |
| 8 | `tomada_em` | `timestamp with time zone` | sim |  |  |  |
| 9 | `cancelada_em` | `timestamp with time zone` | sim |  |  |  |
| 10 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `pedido_alterado_em` | `timestamp with time zone` | sim |  |  | Momento em que veio pedido.alterado com este item: a autorizacao vale o menor entre o autorizado e o total atual. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| envio_parcial_autorizacoes_champions_decisao_id_champions_i_key | UNIQUE | `UNIQUE (champions_decisao_id, champions_item_id)` |  |  | sim |
| envio_parcial_autorizacoes_champions_decisao_id_check | CHECK | `CHECK (length(btrim(champions_decisao_id)) > 0)` |  |  | sim |
| envio_parcial_autorizacoes_champions_item_id_check | CHECK | `CHECK (length(btrim(champions_item_id)) > 0)` |  |  | sim |
| envio_parcial_autorizacoes_champions_pedido_id_check | CHECK | `CHECK (length(btrim(champions_pedido_id)) > 0)` |  |  | sim |
| envio_parcial_autorizacoes_evento_id_fkey | FOREIGN KEY | `FOREIGN KEY (evento_id) REFERENCES evento_inbox(evento_id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| envio_parcial_autorizacoes_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| envio_parcial_autorizacoes_quantidade_check | CHECK | `CHECK (quantidade > 0::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| envio_parcial_autorizacoes_champions_decisao_id_champions_i_key | btree | champions_decisao_id, champions_item_id | sim | sim |  | `CREATE UNIQUE INDEX envio_parcial_autorizacoes_champions_decisao_id_champions_i_key ON public.envio_parcial_autorizacoes USING btree (champions_decisao_id, champions_item_id)` |
| envio_parcial_autorizacoes_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX envio_parcial_autorizacoes_pkey ON public.envio_parcial_autorizacoes USING btree (id)` |
| envio_parcial_por_pedido_idx | btree | champions_pedido_id, champions_item_id | não | sim |  | `CREATE INDEX envio_parcial_por_pedido_idx ON public.envio_parcial_autorizacoes USING btree (champions_pedido_id, champions_item_id)` |


## Policies (RLS)

### `E382 envio_parcial leitura com papel`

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
| authenticated | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
