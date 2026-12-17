# public.malha_cep

> Faixas de CEP atendidas por unidade da transportadora, com cache da consulta. Etapa 021.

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
| 2 | `transportadora_id` | `uuid` | não |  |  |  |
| 3 | `cep_inicial` | `text` | não |  |  |  |
| 4 | `cep_final` | `text` | não |  |  |  |
| 5 | `unidade_id` | `uuid` | sim |  |  |  |
| 6 | `setor` | `text` | sim |  |  |  |
| 7 | `halls` | `text[]` | sim |  |  |  |
| 8 | `codigo_ibge` | `text` | sim |  |  |  |
| 9 | `prazo_dias` | `integer` | sim |  |  |  |
| 10 | `atendido` | `boolean` | não | `true` |  |  |
| 11 | `origem` | `text` | não | `'api'::text` |  |  |
| 12 | `consultado_em` | `timestamp with time zone` | não | `now()` |  | Quando a faixa foi obtida da API; usado para expirar e reconsultar. |
| 13 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 14 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| malha_cep_faixa_valida | CHECK | `CHECK (cep_final >= cep_inicial)` |  |  | sim |
| malha_cep_formato_final | CHECK | `CHECK (cep_final ~ '^[0-9]{8}$'::text)` |  |  | sim |
| malha_cep_formato_inicial | CHECK | `CHECK (cep_inicial ~ '^[0-9]{8}$'::text)` |  |  | sim |
| malha_cep_origem_valida | CHECK | `CHECK (origem = ANY (ARRAY['api'::text, 'manual'::text, 'importacao'::text]))` |  |  | sim |
| malha_cep_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| malha_cep_transportadora_id_fkey | FOREIGN KEY | `FOREIGN KEY (transportadora_id) REFERENCES transportadoras(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| malha_cep_unidade_id_fkey | FOREIGN KEY | `FOREIGN KEY (unidade_id) REFERENCES unidades_transportadora(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| malha_cep_busca_idx | btree | transportadora_id, cep_inicial, cep_final | não | sim |  | `CREATE INDEX malha_cep_busca_idx ON public.malha_cep USING btree (transportadora_id, cep_inicial, cep_final)` |
| malha_cep_faixa_unica | btree | transportadora_id, cep_inicial, cep_final | sim | sim |  | `CREATE UNIQUE INDEX malha_cep_faixa_unica ON public.malha_cep USING btree (transportadora_id, cep_inicial, cep_final)` |
| malha_cep_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX malha_cep_pkey ON public.malha_cep USING btree (id)` |


## Policies (RLS)

### `Admins can write malha_cep`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Authenticated can read malha_cep`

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
| malha_cep_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
