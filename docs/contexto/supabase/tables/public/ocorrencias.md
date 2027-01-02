# public.ocorrencias

> Incident reports for pickups and deliveries

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 8 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `entrega_id` | `uuid` | sim |  |  |  |
| 3 | `coleta_id` | `uuid` | sim |  |  |  |
| 4 | `tipo_ocorrencia` | `text` | não |  |  |  |
| 5 | `descricao` | `text` | sim |  |  |  |
| 6 | `fotos_urls` | `text[]` | sim | `'{}'::text[]` |  |  |
| 7 | `acao_tomada` | `text` | sim |  |  |  |
| 8 | `resolvida` | `boolean` | sim | `false` |  |  |
| 9 | `data_resolucao` | `timestamp with time zone` | sim |  |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `responsavel_id` | `uuid` | sim |  |  | Quem acompanha a ocorrencia. Definido por admin; nao muda quem pode editar ou resolver. |
| 12 | `deleted_at` | `timestamp with time zone` | sim |  |  |  |
| 13 | `deleted_by` | `uuid` | sim |  |  |  |
| 14 | `delete_reason` | `text` | sim |  |  |  |
| 15 | `prazo_em` | `timestamp with time zone` | sim |  |  | Prazo para resolver a ocorrencia. Nasce da RPC ocorrencia_abrir_tarefa. |
| 16 | `aberta_por` | `uuid` | sim |  |  |  |
| 17 | `encerrada_em` | `timestamp with time zone` | sim |  |  | Quando a ocorrencia foi encerrada com solucao. NULL = em aberto. |
| 18 | `encerrada_por` | `uuid` | sim |  |  |  |
| 19 | `notificado_em` | `timestamp with time zone` | sim |  |  | Ultimo aviso ao responsavel de que o prazo estourou. |
| 20 | `avisos` | `integer` | não | `0` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ocorrencias_aberta_por_fkey | FOREIGN KEY | `FOREIGN KEY (aberta_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| ocorrencias_coleta_id_fkey | FOREIGN KEY | `FOREIGN KEY (coleta_id) REFERENCES coletas(id)` | NO ACTION | NO ACTION | sim |
| ocorrencias_deleted_by_fkey | FOREIGN KEY | `FOREIGN KEY (deleted_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| ocorrencias_encerrada_por_fkey | FOREIGN KEY | `FOREIGN KEY (encerrada_por) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| ocorrencias_entrega_id_fkey | FOREIGN KEY | `FOREIGN KEY (entrega_id) REFERENCES entregas(id)` | NO ACTION | NO ACTION | sim |
| ocorrencias_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| ocorrencias_responsavel_id_fkey | FOREIGN KEY | `FOREIGN KEY (responsavel_id) REFERENCES profiles(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_ocorrencias_coleta_id | btree | coleta_id | não | sim |  | `CREATE INDEX idx_ocorrencias_coleta_id ON public.ocorrencias USING btree (coleta_id)` |
| idx_ocorrencias_created_at | btree | created_at | não | sim |  | `CREATE INDEX idx_ocorrencias_created_at ON public.ocorrencias USING btree (created_at DESC)` |
| idx_ocorrencias_deleted_at | btree | deleted_at | não | sim | `(deleted_at IS NOT NULL)` | `CREATE INDEX idx_ocorrencias_deleted_at ON public.ocorrencias USING btree (deleted_at) WHERE (deleted_at IS NOT NULL)` |
| idx_ocorrencias_entrega_aberta | btree | entrega_id | não | sim | `(encerrada_em IS NULL)` | `CREATE INDEX idx_ocorrencias_entrega_aberta ON public.ocorrencias USING btree (entrega_id) WHERE (encerrada_em IS NULL)` |
| idx_ocorrencias_entrega_id | btree | entrega_id, created_at | não | sim |  | `CREATE INDEX idx_ocorrencias_entrega_id ON public.ocorrencias USING btree (entrega_id, created_at DESC)` |
| idx_ocorrencias_prazo_aberto | btree | prazo_em | não | sim | `((encerrada_em IS NULL) AND (resolvida IS NOT TRUE))` | `CREATE INDEX idx_ocorrencias_prazo_aberto ON public.ocorrencias USING btree (prazo_em) WHERE ((encerrada_em IS NULL) AND (resolvida IS NOT TRUE))` |
| idx_ocorrencias_resolvida | btree | resolvida | não | sim |  | `CREATE INDEX idx_ocorrencias_resolvida ON public.ocorrencias USING btree (resolvida)` |
| idx_ocorrencias_responsavel_id | btree | responsavel_id | não | sim | `(responsavel_id IS NOT NULL)` | `CREATE INDEX idx_ocorrencias_responsavel_id ON public.ocorrencias USING btree (responsavel_id) WHERE (responsavel_id IS NOT NULL)` |
| ocorrencias_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ocorrencias_pkey ON public.ocorrencias USING btree (id)` |


## Policies (RLS)

### `Admin delete ocorrencias`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |

### `Admins can update ocorrencias`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Insert ocorrencias`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(auth.uid() IS NOT NULL)` |

### `Logistica ve as ocorrencias`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((deleted_at IS NULL) AND (pode_operar_ocorrencia(auth.uid()) OR (responsavel_id = auth.uid())))` |
| WITH CHECK |  |

### `Operadores atualizam ocorrencias`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_operar_logistica(auth.uid())` |
| WITH CHECK | `pode_operar_logistica(auth.uid())` |

### `Operadores criam ocorrencias`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `pode_operar_logistica(auth.uid())` |

### `Responsavel no insert so por admin`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `((responsavel_id IS NULL) OR has_role(auth.uid(), 'admin'::app_role))` |

### `View ocorrencias`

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
| trigger_notify_ocorrencia | AFTER | INSERT | ROW | enabled | public.notify_ocorrencia_registrada |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
