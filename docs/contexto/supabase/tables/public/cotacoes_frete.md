# public.cotacoes_frete

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `entrega_id` | `uuid` | não |  |  |  |
| 3 | `transportadora_id` | `uuid` | não |  |  |  |
| 4 | `valor` | `numeric(10,2)` | não |  |  |  |
| 5 | `prazo_dias` | `integer` | sim |  |  |  |
| 6 | `selecionada` | `boolean` | sim | `false` |  |  |
| 7 | `observacoes` | `text` | sim |  |  |  |
| 8 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `version` | `integer` | sim | `1` |  |  |
| 10 | `protocolo` | `text` | sim |  |  | Protocolo devolvido pela transportadora ao gerar a cotacao; a coleta da etapa 076 usa. |
| 11 | `validade_em` | `timestamp with time zone` | sim |  |  |  |
| 12 | `cubado` | `boolean` | não | `false` |  | Cotacao feita com peso cubado (dimensoes da embalagem) em vez de peso real. |
| 13 | `distancia_km` | `numeric(10,2)` | sim |  |  |  |
| 14 | `prazo_pf_dias` | `integer` | sim |  |  |  |
| 15 | `prazo_pj_dias` | `integer` | sim |  |  |  |
| 16 | `unidade_origem` | `text` | sim |  |  |  |
| 17 | `unidade_destino` | `text` | sim |  |  |  |
| 18 | `status` | `cotacao_status` | não | `'simulada'::cotacao_status` |  |  |
| 19 | `origem` | `cotacao_origem` | não | `'manual'::cotacao_origem` |  |  |
| 20 | `payload` | `jsonb` | sim |  |  |  |
| 21 | `resposta` | `jsonb` | sim |  |  |  |
| 22 | `deleted_at` | `timestamp with time zone` | sim |  |  |  |
| 23 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| cotacoes_frete_entrega_id_fkey | FOREIGN KEY | `FOREIGN KEY (entrega_id) REFERENCES entregas(id)` | NO ACTION | NO ACTION | sim |
| cotacoes_frete_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| cotacoes_frete_transportadora_id_fkey | FOREIGN KEY | `FOREIGN KEY (transportadora_id) REFERENCES transportadoras(id)` | NO ACTION | NO ACTION | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.itens_fatura | itens_fatura_cotacao_id_fkey | cotacao_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| cotacoes_frete_entrega_idx | btree | entrega_id | não | sim | `(deleted_at IS NULL)` | `CREATE INDEX cotacoes_frete_entrega_idx ON public.cotacoes_frete USING btree (entrega_id) WHERE (deleted_at IS NULL)` |
| cotacoes_frete_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX cotacoes_frete_pkey ON public.cotacoes_frete USING btree (id)` |
| cotacoes_frete_protocolo_unico | btree | transportadora_id, protocolo | sim | sim | `((protocolo IS NOT NULL) AND (deleted_at IS NULL))` | `CREATE UNIQUE INDEX cotacoes_frete_protocolo_unico ON public.cotacoes_frete USING btree (transportadora_id, protocolo) WHERE ((protocolo IS NOT NULL) AND (deleted_at IS NULL))` |
| cotacoes_frete_status_idx | btree | status | não | sim | `(deleted_at IS NULL)` | `CREATE INDEX cotacoes_frete_status_idx ON public.cotacoes_frete USING btree (status) WHERE (deleted_at IS NULL)` |
| idx_cotacoes_frete_created_at | btree | created_at | não | sim |  | `CREATE INDEX idx_cotacoes_frete_created_at ON public.cotacoes_frete USING btree (created_at DESC)` |
| idx_cotacoes_frete_entrega_id | btree | entrega_id | não | sim |  | `CREATE INDEX idx_cotacoes_frete_entrega_id ON public.cotacoes_frete USING btree (entrega_id)` |
| idx_cotacoes_frete_transportadora_id | btree | transportadora_id | não | sim |  | `CREATE INDEX idx_cotacoes_frete_transportadora_id ON public.cotacoes_frete USING btree (transportadora_id)` |


## Policies (RLS)

### `Admins can delete cotacoes_frete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |

### `Admins can insert cotacoes_frete`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Admins can update cotacoes_frete`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Auth users can view cotacoes_frete`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(auth.uid() IS NOT NULL)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| audit_log_trigger | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.audit_log_trigger |
| cotacoes_frete_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| tr_cotacoes_frete_optimistic_locking | BEFORE | UPDATE | ROW | enabled | public.handle_optimistic_locking |
| tr_entregas_frete_estimado_cotacao | AFTER | INSERT OR UPDATE | ROW | enabled | public.loggi_frete_estimado_da_cotacao |
| tr_increment_cotacoes_frete_version | BEFORE | UPDATE | ROW | enabled | public.increment_version_column |
| update_cotacoes_frete_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
