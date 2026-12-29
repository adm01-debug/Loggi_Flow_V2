# public.rte_city_ids

> Mapa CEP/cidade -> CityId da Rodonaves; evita cotacao com CityId 99999. Etapa 022.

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
| 2 | `cep` | `text` | sim |  |  |  |
| 3 | `city_id` | `integer` | não |  |  |  |
| 4 | `cidade` | `text` | não |  |  |  |
| 5 | `uf` | `text` | não |  |  |  |
| 6 | `codigo_ibge` | `text` | sim |  |  |  |
| 7 | `fonte` | `text` | não | `'descoberto'::text` |  | descoberto = obtido numa cotacao bem-sucedida; mapa_estatico = importado; unittocity = API de unidade. |
| 8 | `confirmado_em` | `timestamp with time zone` | sim |  |  |  |
| 9 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| rte_city_ids_cep_formato | CHECK | `CHECK (cep IS NULL OR cep ~ '^[0-9]{8}$'::text)` |  |  | sim |
| rte_city_ids_city_id_positivo | CHECK | `CHECK (city_id > 0 AND city_id <> 99999)` |  |  | sim |
| rte_city_ids_fonte_valida | CHECK | `CHECK (fonte = ANY (ARRAY['descoberto'::text, 'mapa_estatico'::text, 'manual'::text, 'unittocity'::text]))` |  |  | sim |
| rte_city_ids_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| rte_city_ids_uf_formato | CHECK | `CHECK (uf ~ '^[A-Z]{2}$'::text)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| rte_city_ids_cep_unico | btree | cep | sim | sim | `(cep IS NOT NULL)` | `CREATE UNIQUE INDEX rte_city_ids_cep_unico ON public.rte_city_ids USING btree (cep) WHERE (cep IS NOT NULL)` |
| rte_city_ids_cidade_unico | btree | uf | sim | sim |  | `CREATE UNIQUE INDEX rte_city_ids_cidade_unico ON public.rte_city_ids USING btree (lower(cidade), uf)` |
| rte_city_ids_city_id_idx | btree | city_id | não | sim |  | `CREATE INDEX rte_city_ids_city_id_idx ON public.rte_city_ids USING btree (city_id)` |
| rte_city_ids_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX rte_city_ids_pkey ON public.rte_city_ids USING btree (id)` |


## Policies (RLS)

### `Admins can write rte_city_ids`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Authenticated can read rte_city_ids`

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
| rte_city_ids_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
