# public.webhook_contract_violations

> Campos recusados na validacao dos webhooks de terceiro, por parceiro e versao (etapa 123).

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
| 1 | `id` | `bigint` | não | `nextval('webhook_contract_violations_id_seq'::regclass)` |  |  |
| 2 | `parceiro` | `text` | não |  |  |  |
| 3 | `versao` | `text` | não |  |  |  |
| 4 | `codigo` | `text` | não |  |  |  |
| 5 | `campo` | `text` | sim |  |  |  |
| 6 | `mensagem` | `text` | sim |  |  |  |
| 7 | `request_id` | `text` | sim |  |  |  |
| 8 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| webhook_contract_violations_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_wcv_parceiro_versao | btree | parceiro, criado_em | não | sim |  | `CREATE INDEX idx_wcv_parceiro_versao ON public.webhook_contract_violations USING btree (parceiro, criado_em DESC)` |
| webhook_contract_violations_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX webhook_contract_violations_pkey ON public.webhook_contract_violations USING btree (id)` |


## Policies (RLS)

### `Admin le recusas de contrato`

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
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
