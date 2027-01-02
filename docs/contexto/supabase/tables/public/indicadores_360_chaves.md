# public.indicadores_360_chaves

> Chaves de acesso a porta indicadores-360. Guarda apenas o sha256; a chave em si so aparece na emissao.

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
| usada por views | public.indicadores_360_chaves_publicas |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `nome` | `text` | não |  |  |  |
| 3 | `chave_hash` | `text` | não |  |  |  |
| 4 | `ativo` | `boolean` | não | `true` |  |  |
| 5 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 6 | `revogado_em` | `timestamp with time zone` | sim |  |  |  |
| 7 | `ultimo_acesso_em` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| indicadores_360_chaves_hash_sha256 | CHECK | `CHECK (chave_hash ~ '^[0-9a-f]{64}$'::text)` |  |  | sim |
| indicadores_360_chaves_nome_nao_vazio | CHECK | `CHECK (length(btrim(nome)) > 0)` |  |  | sim |
| indicadores_360_chaves_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| indicadores_360_chaves_hash_unico | btree | chave_hash | sim | sim |  | `CREATE UNIQUE INDEX indicadores_360_chaves_hash_unico ON public.indicadores_360_chaves USING btree (chave_hash)` |
| indicadores_360_chaves_nome_unico | btree |  | sim | sim |  | `CREATE UNIQUE INDEX indicadores_360_chaves_nome_unico ON public.indicadores_360_chaves USING btree (lower(nome))` |
| indicadores_360_chaves_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX indicadores_360_chaves_pkey ON public.indicadores_360_chaves USING btree (id)` |


## Policies (RLS)

### `indicadores_360_chaves_leitura_admin`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
