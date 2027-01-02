# public.faturas_transportadora

> Fatura da transportadora com CT-es cobrados, para conciliacao de frete. Etapa 019.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 5 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `transportadora_id` | `uuid` | não |  |  |  |
| 3 | `numero` | `text` | não |  |  |  |
| 4 | `serie` | `text` | sim |  |  |  |
| 5 | `emissao` | `date` | sim |  |  |  |
| 6 | `vencimento` | `date` | sim |  |  |  |
| 7 | `valor_total` | `numeric(14,2)` | sim |  |  |  |
| 8 | `boleto_url` | `text` | sim |  |  |  |
| 9 | `linha_digitavel` | `text` | sim |  |  |  |
| 10 | `status` | `fatura_status` | não | `'recebida'::fatura_status` |  |  |
| 11 | `conciliacao_id` | `uuid` | sim |  |  |  |
| 12 | `arquivo_url` | `text` | sim |  |  |  |
| 13 | `observacoes` | `text` | sim |  |  |  |
| 14 | `deleted_at` | `timestamp with time zone` | sim |  |  |  |
| 15 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 16 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 17 | `motivo_cancelamento` | `text` | sim |  |  | E365: motivo informado por quem cancelou a fatura. Obrigatorio quando o status e cancelada. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| faturas_transportadora_conciliacao_id_fkey | FOREIGN KEY | `FOREIGN KEY (conciliacao_id) REFERENCES conciliacoes(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| faturas_transportadora_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| faturas_transportadora_transportadora_id_fkey | FOREIGN KEY | `FOREIGN KEY (transportadora_id) REFERENCES transportadoras(id)` | NO ACTION | NO ACTION | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.itens_fatura | itens_fatura_fatura_id_fkey | fatura_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| faturas_transportadora_numero_unico | btree | transportadora_id, numero | sim | sim | `(deleted_at IS NULL)` | `CREATE UNIQUE INDEX faturas_transportadora_numero_unico ON public.faturas_transportadora USING btree (transportadora_id, numero, COALESCE(serie, ''::text)) WHERE (deleted_at IS NULL)` |
| faturas_transportadora_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX faturas_transportadora_pkey ON public.faturas_transportadora USING btree (id)` |
| faturas_transportadora_vencimento_idx | btree | vencimento | não | sim | `((deleted_at IS NULL) AND (status = ANY (ARRAY['recebida'::fatura_status, 'em_conferencia'::fatura_status, 'contestada'::fatura_status])))` | `CREATE INDEX faturas_transportadora_vencimento_idx ON public.faturas_transportadora USING btree (vencimento) WHERE ((deleted_at IS NULL) AND (status = ANY (ARRAY['recebida'::fatura_status, 'em_conferencia'::fatura_status, 'contestada'::fatura_status])))` |


## Policies (RLS)

### `Admins can write faturas_transportadora`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Authenticated can read faturas_transportadora`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(deleted_at IS NULL)` |
| WITH CHECK |  |

### `Operadores atualizam faturas_transportadora`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_operar_logistica(auth.uid())` |
| WITH CHECK | `pode_operar_logistica(auth.uid())` |

### `Operadores inserem faturas_transportadora`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_operar_logistica(auth.uid())` |

### `Operadores leem faturas_transportadora`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_operar_logistica(auth.uid())` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| faturas_transportadora_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| tr_faturas_exige_motivo | BEFORE | INSERT OR UPDATE | ROW | enabled | public.exigir_motivo_cancelamento_fatura |
| tr_faturas_status_audit | AFTER | UPDATE | ROW | enabled | public.registrar_mudanca_status_fatura |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
