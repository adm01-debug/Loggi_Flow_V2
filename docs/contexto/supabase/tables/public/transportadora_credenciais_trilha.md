# public.transportadora_credenciais_trilha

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
| 1 | `id` | `bigint` | não | `nextval('transportadora_credenciais_trilha_id_seq'::regclass)` |  |  |
| 2 | `transportadora_id` | `uuid` | não |  |  |  |
| 3 | `chave_alterada` | `text` | não |  |  |  |
| 4 | `ator_id` | `uuid` | sim |  |  |  |
| 5 | `ator_email` | `text` | sim |  |  |  |
| 6 | `acao` | `text` | não |  |  |  |
| 7 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| transportadora_credenciais_trilha_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_cred_trilha_transportadora | btree | transportadora_id, criado_em | não | sim |  | `CREATE INDEX idx_cred_trilha_transportadora ON public.transportadora_credenciais_trilha USING btree (transportadora_id, criado_em DESC)` |
| transportadora_credenciais_trilha_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX transportadora_credenciais_trilha_pkey ON public.transportadora_credenciais_trilha USING btree (id)` |


## Policies (RLS)

### `Dev e admin leem trilha de credenciais`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerenciar_credenciais(auth.uid())` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
