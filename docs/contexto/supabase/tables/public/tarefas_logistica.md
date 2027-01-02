# public.tarefas_logistica

> E710: a Logistica planeja o frete. Uma tarefa por pedido/remessa/motivo, aberta pelo pedido.aprovado (planejar_frete) e reavisada quando a entrega fica pronta para expedir (pronto_para_expedir).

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
| 2 | `chave` | `text` | não |  |  |  |
| 3 | `motivo` | `text` | não |  |  |  |
| 4 | `champions_pedido_id` | `text` | não |  |  |  |
| 5 | `remessa_id` | `text` | não | `'1'::text` |  |  |
| 6 | `entrega_id` | `uuid` | sim |  |  |  |
| 7 | `titulo` | `text` | não |  |  |  |
| 8 | `descricao` | `text` | sim |  |  |  |
| 9 | `status` | `text` | não | `'aberta'::text` |  |  |
| 10 | `responsavel_id` | `uuid` | sim |  |  |  |
| 11 | `prazo_horas_uteis` | `numeric` | não | `8` |  |  |
| 12 | `prazo_em` | `timestamp with time zone` | sim |  |  |  |
| 13 | `avisos` | `integer` | não | `1` |  | E710: quantas vezes a Logistica ja foi avisada. 1 = pedido aprovado; 2 = pedido pronto para expedir. |
| 14 | `ultimo_aviso_em` | `timestamp with time zone` | não | `now()` |  |  |
| 15 | `concluida_em` | `timestamp with time zone` | sim |  |  |  |
| 16 | `concluida_por` | `uuid` | sim |  |  |  |
| 17 | `cancelada_em` | `timestamp with time zone` | sim |  |  |  |
| 18 | `cancelada_por` | `uuid` | sim |  |  |  |
| 19 | `motivo_cancelamento` | `text` | sim |  |  |  |
| 20 | `observacao` | `text` | sim |  |  |  |
| 21 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 22 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| tarefas_logistica_cancelada_por_fkey | FOREIGN KEY | `FOREIGN KEY (cancelada_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| tarefas_logistica_chave_key | UNIQUE | `UNIQUE (chave)` |  |  | sim |
| tarefas_logistica_concluida_por_fkey | FOREIGN KEY | `FOREIGN KEY (concluida_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| tarefas_logistica_entrega_id_fkey | FOREIGN KEY | `FOREIGN KEY (entrega_id) REFERENCES entregas(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| tarefas_logistica_motivo_check | CHECK | `CHECK (motivo = ANY (ARRAY['planejar_frete'::text, 'pronto_para_expedir'::text]))` |  |  | sim |
| tarefas_logistica_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| tarefas_logistica_prazo_horas_uteis_check | CHECK | `CHECK (prazo_horas_uteis > 0::numeric)` |  |  | sim |
| tarefas_logistica_responsavel_id_fkey | FOREIGN KEY | `FOREIGN KEY (responsavel_id) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| tarefas_logistica_status_check | CHECK | `CHECK (status = ANY (ARRAY['aberta'::text, 'concluida'::text, 'cancelada'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_tarefas_logistica_abertas | btree | created_at | não | sim | `(status = 'aberta'::text)` | `CREATE INDEX idx_tarefas_logistica_abertas ON public.tarefas_logistica USING btree (created_at) WHERE (status = 'aberta'::text)` |
| idx_tarefas_logistica_pedido | btree | champions_pedido_id | não | sim |  | `CREATE INDEX idx_tarefas_logistica_pedido ON public.tarefas_logistica USING btree (champions_pedido_id)` |
| tarefas_logistica_chave_key | btree | chave | sim | sim |  | `CREATE UNIQUE INDEX tarefas_logistica_chave_key ON public.tarefas_logistica USING btree (chave)` |
| tarefas_logistica_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX tarefas_logistica_pkey ON public.tarefas_logistica USING btree (id)` |


## Policies (RLS)

### `Logistica abre tarefa de frete`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_planejar_frete(auth.uid())` |

### `Logistica ve as tarefas de frete`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_planejar_frete(auth.uid())` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_tarefas_logistica_updated | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | INSERT, SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
