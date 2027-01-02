# public.autorizacoes_gasto

> E106: cada gasto autorizado, com autor, valor e motivo. Escrita so por quem tem alcada (policy) ou pelo servidor.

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
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `tipo` | `text` | não |  |  |  |
| 3 | `referencia_id` | `uuid` | sim |  |  |  |
| 4 | `valor` | `numeric(14,2)` | sim |  |  |  |
| 5 | `motivo` | `text` | não |  |  |  |
| 6 | `autorizado_por` | `uuid` | não |  |  |  |
| 7 | `autorizado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `detalhe` | `jsonb` | não | `'{}'::jsonb` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| autorizacoes_gasto_autorizado_por_fkey | FOREIGN KEY | `FOREIGN KEY (autorizado_por) REFERENCES auth.users(id)` | NO ACTION | NO ACTION | sim |
| autorizacoes_gasto_motivo_check | CHECK | `CHECK (length(btrim(motivo)) >= 5)` |  |  | sim |
| autorizacoes_gasto_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| autorizacoes_gasto_tipo_check | CHECK | `CHECK (tipo = ANY (ARRAY['compra_frete'::text, 'estorno'::text, 'devolucao'::text, 'disparo'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| autorizacoes_gasto_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX autorizacoes_gasto_pkey ON public.autorizacoes_gasto USING btree (id)` |
| idx_autorizacoes_gasto_autor | btree | autorizado_por, autorizado_em | não | sim |  | `CREATE INDEX idx_autorizacoes_gasto_autor ON public.autorizacoes_gasto USING btree (autorizado_por, autorizado_em DESC)` |
| idx_autorizacoes_gasto_referencia | btree | referencia_id | não | sim |  | `CREATE INDEX idx_autorizacoes_gasto_referencia ON public.autorizacoes_gasto USING btree (referencia_id)` |


## Policies (RLS)

### `Alcada le autorizacoes de gasto`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `eu_tenho_alcada_financeira()` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_autorizacoes_gasto_nao_se_apaga | BEFORE | DELETE OR TRUNCATE | STATEMENT | enabled | public.autorizacoes_gasto_nao_se_apaga |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | MAINTAIN, SELECT |
| service_role | INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, UPDATE |
