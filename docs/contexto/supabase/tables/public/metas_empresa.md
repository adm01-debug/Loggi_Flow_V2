# public.metas_empresa

> Metas da empresa usadas no Dashboard Executivo. Leitura: autenticados; escrita: admin.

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
| 2 | `indicador` | `text` | não |  |  |  |
| 3 | `valor` | `numeric` | não |  |  |  |
| 4 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 5 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 6 | `updated_by` | `uuid` | sim |  |  |  |
| 7 | `deleted_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| metas_empresa_indicador_check | CHECK | `CHECK (indicador = ANY (ARRAY['otif'::text, 'incidentes'::text, 'divergencia'::text, 'tempo_coleta'::text, 'ocorrencias_resolvidas'::text]))` |  |  | sim |
| metas_empresa_indicador_key | UNIQUE | `UNIQUE (indicador)` |  |  | sim |
| metas_empresa_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| metas_empresa_updated_by_fkey | FOREIGN KEY | `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| metas_empresa_valor_check | CHECK | `CHECK (valor >= 0::numeric AND valor <= CASE     WHEN indicador = 'tempo_coleta'::text THEN 8760     ELSE 100 END::numeric)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| metas_empresa_indicador_key | btree | indicador | sim | sim |  | `CREATE UNIQUE INDEX metas_empresa_indicador_key ON public.metas_empresa USING btree (indicador)` |
| metas_empresa_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX metas_empresa_pkey ON public.metas_empresa USING btree (id)` |


## Policies (RLS)

### `Admin altera meta da empresa`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `( SELECT has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) AS has_role)` |
| WITH CHECK | `( SELECT has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) AS has_role)` |

### `Admin cadastra meta da empresa`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `( SELECT has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) AS has_role)` |

### `Autenticados leem as metas da empresa`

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
| metas_empresa_carimbo | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_metas_empresa_carimbo |


## Grants

| role | privilégios |
|---|---|
| authenticated | INSERT, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
