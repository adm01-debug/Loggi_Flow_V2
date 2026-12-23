# public.codigos_rastreio

> Dicionario de codigos de rastreio por transportadora e sistema de origem. Etapa 016.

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
| 2 | `transportadora` | `text` | não |  |  |  |
| 3 | `sistema` | `text` | não |  |  |  |
| 4 | `codigo` | `text` | não |  |  |  |
| 5 | `fase` | `text` | sim |  |  |  |
| 6 | `categoria` | `text` | sim |  |  |  |
| 7 | `severidade` | `text` | não | `'info'::text` |  |  |
| 8 | `rotulo` | `text` | sim |  |  |  |
| 9 | `conhecido` | `boolean` | não | `true` |  | false = codigo observado na API mas ainda nao classificado; aparece na tela de pendencias. |
| 10 | `observacoes` | `text` | sim |  |  |  |
| 11 | `first_seen_at` | `timestamp with time zone` | sim |  |  |  |
| 12 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| codigos_rastreio_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| codigos_rastreio_severidade_valida | CHECK | `CHECK (severidade = ANY (ARRAY['info'::text, 'atencao'::text, 'critico'::text]))` |  |  | sim |
| codigos_rastreio_sistema_valido | CHECK | `CHECK (sistema = ANY (ARRAY['event'::text, 'step'::text, 'proceda'::text, 'proprio'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| codigos_rastreio_pendentes_idx | btree | transportadora | não | sim | `(conhecido = false)` | `CREATE INDEX codigos_rastreio_pendentes_idx ON public.codigos_rastreio USING btree (transportadora) WHERE (conhecido = false)` |
| codigos_rastreio_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX codigos_rastreio_pkey ON public.codigos_rastreio USING btree (id)` |
| codigos_rastreio_unico | btree | transportadora, sistema, codigo | sim | sim |  | `CREATE UNIQUE INDEX codigos_rastreio_unico ON public.codigos_rastreio USING btree (transportadora, sistema, codigo)` |


## Policies (RLS)

### `Admins can write codigos_rastreio`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Authenticated can read codigos_rastreio`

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
| codigos_rastreio_audita | AFTER | UPDATE | ROW | enabled | public.registrar_alteracao_status |
| codigos_rastreio_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
