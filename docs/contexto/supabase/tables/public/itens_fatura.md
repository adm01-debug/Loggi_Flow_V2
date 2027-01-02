# public.itens_fatura

> Cada CT-e cobrado numa fatura, com valor cotado ao lado para conferencia. Etapa 019.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 5 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `fatura_id` | `uuid` | não |  |  |  |
| 3 | `numero_cte` | `text` | sim |  |  |  |
| 4 | `chave_cte` | `text` | sim |  |  |  |
| 5 | `chave_nfe` | `text` | sim |  |  |  |
| 6 | `envio_id` | `uuid` | sim |  |  |  |
| 7 | `entrega_id` | `uuid` | sim |  |  |  |
| 8 | `cotacao_id` | `uuid` | sim |  |  |  |
| 9 | `valor_cobrado` | `numeric(14,2)` | não |  |  |  |
| 10 | `valor_cotado` | `numeric(14,2)` | sim |  |  |  |
| 11 | `diferenca` | `numeric(14,2)` | sim | `(valor_cobrado - COALESCE(valor_cotado, valor_cobrado))` | s | valor_cobrado - valor_cotado; zero quando ainda nao ha cotacao vinculada. |
| 12 | `peso_cobrado_kg` | `numeric(10,3)` | sim |  |  |  |
| 13 | `status` | `text` | não | `'pendente'::text` |  |  |
| 14 | `motivo_divergencia` | `text` | sim |  |  |  |
| 15 | `payload` | `jsonb` | sim |  |  |  |
| 16 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 17 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| itens_fatura_cotacao_id_fkey | FOREIGN KEY | `FOREIGN KEY (cotacao_id) REFERENCES cotacoes_frete(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| itens_fatura_entrega_id_fkey | FOREIGN KEY | `FOREIGN KEY (entrega_id) REFERENCES entregas(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| itens_fatura_envio_id_fkey | FOREIGN KEY | `FOREIGN KEY (envio_id) REFERENCES envios_transportadora(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| itens_fatura_fatura_id_fkey | FOREIGN KEY | `FOREIGN KEY (fatura_id) REFERENCES faturas_transportadora(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| itens_fatura_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| itens_fatura_status_valido | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'conciliado'::text, 'divergente'::text, 'contestado'::text, 'aceito'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| itens_fatura_chave_nfe_idx | btree | chave_nfe | não | sim | `(chave_nfe IS NOT NULL)` | `CREATE INDEX itens_fatura_chave_nfe_idx ON public.itens_fatura USING btree (chave_nfe) WHERE (chave_nfe IS NOT NULL)` |
| itens_fatura_envio_idx | btree | envio_id | não | sim | `(envio_id IS NOT NULL)` | `CREATE INDEX itens_fatura_envio_idx ON public.itens_fatura USING btree (envio_id) WHERE (envio_id IS NOT NULL)` |
| itens_fatura_fatura_idx | btree | fatura_id | não | sim |  | `CREATE INDEX itens_fatura_fatura_idx ON public.itens_fatura USING btree (fatura_id)` |
| itens_fatura_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX itens_fatura_pkey ON public.itens_fatura USING btree (id)` |


## Policies (RLS)

### `Admins can write itens_fatura`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `E123 leitura com papel`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_ler_dado_sensivel(auth.uid())` |
| WITH CHECK |  |

### `Operadores atualizam itens_fatura`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_operar_logistica(auth.uid())` |
| WITH CHECK | `pode_operar_logistica(auth.uid())` |

### `Operadores inserem itens_fatura`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_operar_logistica(auth.uid())` |

### `Operadores leem itens_fatura`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_operar_logistica(auth.uid())` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| itens_fatura_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
