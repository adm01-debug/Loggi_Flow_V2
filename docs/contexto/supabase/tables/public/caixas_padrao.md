# public.caixas_padrao

> Caixas padrao que preenchem as medidas na cotacao de frete. E138.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 3 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `nome` | `text` | não |  |  |  |
| 3 | `comprimento_cm` | `numeric(6,1)` | não |  |  |  |
| 4 | `largura_cm` | `numeric(6,1)` | não |  |  |  |
| 5 | `altura_cm` | `numeric(6,1)` | não |  |  |  |
| 6 | `peso_kg` | `numeric(8,3)` | sim |  |  | Peso de um volume pronto para envio (caixa com o conteudo), usado na cotacao. |
| 7 | `itens_por_caixa` | `integer` | sim |  |  | Quantos itens cabem (referencia), usado para sugerir a caixa pela quantidade. |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `deleted_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| caixas_padrao_itens_positivos | CHECK | `CHECK (itens_por_caixa IS NULL OR itens_por_caixa > 0)` |  |  | sim |
| caixas_padrao_medidas_positivas | CHECK | `CHECK (comprimento_cm > 0::numeric AND largura_cm > 0::numeric AND altura_cm > 0::numeric)` |  |  | sim |
| caixas_padrao_nome_preenchido | CHECK | `CHECK (btrim(nome) <> ''::text)` |  |  | sim |
| caixas_padrao_peso_positivo | CHECK | `CHECK (peso_kg IS NULL OR peso_kg > 0::numeric)` |  |  | sim |
| caixas_padrao_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| caixas_padrao_nome_unico | btree |  | sim | sim | `(deleted_at IS NULL)` | `CREATE UNIQUE INDEX caixas_padrao_nome_unico ON public.caixas_padrao USING btree (lower(btrim(nome))) WHERE (deleted_at IS NULL)` |
| caixas_padrao_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX caixas_padrao_pkey ON public.caixas_padrao USING btree (id)` |


## Policies (RLS)

### `Admin altera caixas padrao`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Admin cadastra caixas padrao`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Autenticado le caixas padrao`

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
| audit_log_trigger | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.audit_log_trigger |
| caixas_padrao_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
