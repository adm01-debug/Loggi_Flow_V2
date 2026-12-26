# public.fretes_sem_pedido

> Fretes vistos no rastreio das transportadoras sem entrega vinculada (etapa 054).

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
| 2 | `transportadora_id` | `uuid` | sim |  |  |  |
| 3 | `chave` | `text` | não |  |  |  |
| 4 | `numero_cte` | `text` | sim |  |  |  |
| 5 | `protocolo` | `text` | sim |  |  |  |
| 6 | `nf` | `text` | sim |  |  |  |
| 7 | `destinatario_documento` | `text` | sim |  |  |  |
| 8 | `destinatario_nome` | `text` | sim |  |  |  |
| 9 | `cidade` | `text` | sim |  |  |  |
| 10 | `uf` | `text` | sim |  |  |  |
| 11 | `ocorrido_em` | `timestamp with time zone` | sim |  |  |  |
| 12 | `sugestao_entrega_id` | `uuid` | sim |  |  |  |
| 13 | `sugestao_motivo` | `text` | sim |  |  |  |
| 14 | `status` | `text` | não | `'pendente'::text` |  |  |
| 15 | `entrega_id` | `uuid` | sim |  |  |  |
| 16 | `observacao` | `text` | sim |  |  |  |
| 17 | `primeira_deteccao` | `timestamp with time zone` | não | `now()` |  |  |
| 18 | `ultima_deteccao` | `timestamp with time zone` | não | `now()` |  |  |
| 19 | `resolvido_em` | `timestamp with time zone` | sim |  |  |  |
| 20 | `resolvido_por` | `uuid` | sim |  |  |  |
| 21 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 22 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| fretes_sem_pedido_entrega_id_fkey | FOREIGN KEY | `FOREIGN KEY (entrega_id) REFERENCES entregas(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| fretes_sem_pedido_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| fretes_sem_pedido_resolvido_por_fkey | FOREIGN KEY | `FOREIGN KEY (resolvido_por) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |
| fretes_sem_pedido_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'vinculado'::text, 'ignorado'::text]))` |  |  | sim |
| fretes_sem_pedido_sugestao_entrega_id_fkey | FOREIGN KEY | `FOREIGN KEY (sugestao_entrega_id) REFERENCES entregas(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| fretes_sem_pedido_transportadora_id_chave_key | UNIQUE | `UNIQUE (transportadora_id, chave)` |  |  | sim |
| fretes_sem_pedido_transportadora_id_fkey | FOREIGN KEY | `FOREIGN KEY (transportadora_id) REFERENCES transportadoras(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| fretes_sem_pedido_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX fretes_sem_pedido_pkey ON public.fretes_sem_pedido USING btree (id)` |
| fretes_sem_pedido_transportadora_id_chave_key | btree | transportadora_id, chave | sim | sim |  | `CREATE UNIQUE INDEX fretes_sem_pedido_transportadora_id_chave_key ON public.fretes_sem_pedido USING btree (transportadora_id, chave)` |
| idx_fretes_sem_pedido_pendentes | btree | status, ultima_deteccao | não | sim | `(status = 'pendente'::text)` | `CREATE INDEX idx_fretes_sem_pedido_pendentes ON public.fretes_sem_pedido USING btree (status, ultima_deteccao DESC) WHERE (status = 'pendente'::text)` |


## Policies (RLS)

### `Admins gerenciam fretes sem pedido`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | public |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_fretes_sem_pedido_updated_at | BEFORE | UPDATE | ROW | enabled | public.set_fretes_sem_pedido_updated_at |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
