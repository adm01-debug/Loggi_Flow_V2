# public.origens_despacho

> Locais de onde a empresa despacha (CEP e CNPJ remetente) para a cotacao de frete. E137.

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
| 3 | `uf` | `text` | não |  |  |  |
| 4 | `cep` | `text` | não |  |  |  |
| 5 | `cnpj` | `text` | não |  |  |  |
| 6 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 7 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `deleted_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| origens_despacho_cep_formato | CHECK | `CHECK (cep ~ '^[0-9]{8}$'::text)` |  |  | sim |
| origens_despacho_cnpj_formato | CHECK | `CHECK (cnpj ~ '^[0-9]{14}$'::text)` |  |  | sim |
| origens_despacho_nome_preenchido | CHECK | `CHECK (btrim(nome) <> ''::text)` |  |  | sim |
| origens_despacho_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| origens_despacho_uf_formato | CHECK | `CHECK (uf ~ '^[A-Z]{2}$'::text)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| origens_despacho_nome_unico | btree |  | sim | sim | `(deleted_at IS NULL)` | `CREATE UNIQUE INDEX origens_despacho_nome_unico ON public.origens_despacho USING btree (lower(btrim(nome))) WHERE (deleted_at IS NULL)` |
| origens_despacho_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX origens_despacho_pkey ON public.origens_despacho USING btree (id)` |


## Policies (RLS)

### `Admin altera origens de despacho`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Admin cadastra origens de despacho`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Autenticado le origens de despacho`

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
| origens_despacho_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
