# public.transportadoras

> E107: authenticated le todas as colunas MENOS credentials e credentials_cifradas. O valor da credencial so sai para as edges por transportadora_credencial_para_servidor (service_role).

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
| usada por views | public.transportadoras_publicas |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `razao_social` | `text` | não |  |  |  |
| 3 | `cnpj` | `text` | sim |  |  |  |
| 4 | `nome_fantasia` | `text` | não |  |  |  |
| 5 | `contato_comercial` | `text` | não |  |  |  |
| 6 | `email_comercial` | `text` | não |  |  |  |
| 7 | `whatsapp_operacional` | `text` | sim |  |  |  |
| 8 | `regioes_atendidas` | `text[]` | sim | `'{}'::text[]` |  |  |
| 9 | `prazo_medio_dias` | `integer` | sim |  |  |  |
| 10 | `api_disponivel` | `boolean` | sim | `false` |  |  |
| 11 | `url_rastreamento` | `text` | sim |  |  |  |
| 12 | `homologada` | `boolean` | não | `false` |  | Copia de leitura. Dono: Singu V2 (carrier_homologations). Nasce false; so a rotina de sistema liga, com origem singu. |
| 13 | `data_homologacao` | `timestamp with time zone` | sim |  |  |  |
| 14 | `score_performance` | `integer` | sim | `0` |  |  |
| 15 | `observacoes` | `text` | sim |  |  |  |
| 16 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 17 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 18 | `deleted_at` | `timestamp with time zone` | sim |  |  |  |
| 19 | `version` | `integer` | sim | `1` |  |  |
| 20 | `credentials` | `jsonb` | sim | `'{}'::jsonb` |  |  |
| 21 | `coverage_details` | `jsonb` | sim | `'{}'::jsonb` |  |  |
| 22 | `non_api_config` | `jsonb` | sim | `'{}'::jsonb` |  |  |
| 23 | `codigo_integracao` | `text` | sim |  |  | Chave estavel usada pelo codigo para resolver a transportadora (rodonaves, lalamove, braspress, ...). |
| 24 | `filial` | `text` | sim |  |  | Codigo da filial emissora padrao (Rodonaves: 207). |
| 25 | `rank` | `text` | sim |  |  | Tier comercial negociado; nao confundir com score_performance (medicao). |
| 26 | `homologacao_origem` | `text` | sim |  |  | legado = homologada antes do RB-092 (migrada em 06/12/2026, sem checklist); singu = homologacao com checklist e avaliador no Singu. |
| 27 | `homologacao_singu_id` | `uuid` | sim |  |  | id de carrier_homologations no Singu V2 (sem FK: outro banco). |
| 28 | `homologacao_validade` | `date` | sim |  |  | Validade da homologacao no Singu (carrier_homologations.validade). |
| 29 | `modal_padrao` | `text` | sim |  |  | Modal usado na cotação quando o pedido não informa um (ex.: R rodoviário, A aéreo) |
| 30 | `tipo_frete_padrao` | `smallint` | sim |  |  | 1 = CIF, 2 = FOB, 3 = consignado; usado quando o pedido não informa |
| 31 | `fator_cubagem` | `numeric(10,4)` | sim |  |  | Divisor de cubagem da transportadora (ex.: 6000 kg/m³ para aéreo) |
| 32 | `limite_peso_modal` | `jsonb` | não | `'{}'::jsonb` |  | Peso máximo em kg por modal, chave = modal em minúsculas (ex.: {"a": 500, "r": 5000}) |
| 33 | `credentials_cifradas` | `bytea` | sim |  |  |  |
| 34 | `deleted_by` | `uuid` | sim |  |  |  |
| 35 | `delete_reason` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| transportadoras_cnpj_key | UNIQUE | `UNIQUE (cnpj)` |  |  | sim |
| transportadoras_deleted_by_fkey | FOREIGN KEY | `FOREIGN KEY (deleted_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| transportadoras_fator_cubagem_check | CHECK | `CHECK (fator_cubagem IS NULL OR fator_cubagem > 0::numeric)` |  |  | sim |
| transportadoras_homologacao_origem_chk | CHECK | `CHECK (homologacao_origem IS NULL OR (homologacao_origem = ANY (ARRAY['legado'::text, 'singu'::text])))` |  |  | sim |
| transportadoras_homologada_tem_origem_chk | CHECK | `CHECK (homologada IS NOT TRUE OR homologacao_origem IS NOT NULL)` |  |  | sim |
| transportadoras_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| transportadoras_rank_valido | CHECK | `CHECK (rank IS NULL OR (rank = ANY (ARRAY['diamond'::text, 'platinum'::text, 'gold'::text, 'silver'::text, 'bronze'::text])))` |  |  | sim |
| transportadoras_tipo_frete_padrao_check | CHECK | `CHECK (tipo_frete_padrao IS NULL OR (tipo_frete_padrao = ANY (ARRAY[1, 2, 3])))` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.alertas_custo | alertas_custo_transportadora_id_fkey | transportadora_id | CASCADE |
| public.carrier_rankings | carrier_rankings_transportadora_id_fkey | transportadora_id | CASCADE |
| public.coletas | fk_coletas_transportadora | transportadora_id | SET NULL |
| public.cotacoes_frete | cotacoes_frete_transportadora_id_fkey | transportadora_id | NO ACTION |
| public.cotacoes_multicanal | cotacoes_multicanal_transportadora_id_fkey | transportadora_id | CASCADE |
| public.entregas | entregas_transportadora_id_fkey | transportadora_id | NO ACTION |
| public.envios_transportadora | envios_transportadora_transportadora_id_fkey | transportadora_id | NO ACTION |
| public.faturas_transportadora | faturas_transportadora_transportadora_id_fkey | transportadora_id | NO ACTION |
| public.freight_decisions | freight_decisions_selected_carrier_id_fkey | selected_carrier_id | NO ACTION |
| public.freight_integration_mappings | freight_integration_mappings_transportadora_id_fkey | transportadora_id | NO ACTION |
| public.freight_webhooks | freight_webhooks_transportadora_id_fkey | transportadora_id | CASCADE |
| public.fretes_sem_pedido | fretes_sem_pedido_transportadora_id_fkey | transportadora_id | CASCADE |
| public.malha_cep | malha_cep_transportadora_id_fkey | transportadora_id | CASCADE |
| public.tabelas_frete | tabelas_frete_transportadora_id_fkey | transportadora_id | CASCADE |
| public.transportadora_rotas | transportadora_rotas_transportadora_id_fkey | transportadora_id | CASCADE |
| public.unidades_transportadora | unidades_transportadora_transportadora_id_fkey | transportadora_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_transportadoras_deleted_at | btree | deleted_at | não | sim | `(deleted_at IS NULL)` | `CREATE INDEX idx_transportadoras_deleted_at ON public.transportadoras USING btree (deleted_at) WHERE (deleted_at IS NULL)` |
| transportadoras_cnpj_key | btree | cnpj | sim | sim |  | `CREATE UNIQUE INDEX transportadoras_cnpj_key ON public.transportadoras USING btree (cnpj)` |
| transportadoras_codigo_integracao_key | btree | codigo_integracao | sim | sim | `((codigo_integracao IS NOT NULL) AND (deleted_at IS NULL))` | `CREATE UNIQUE INDEX transportadoras_codigo_integracao_key ON public.transportadoras USING btree (codigo_integracao) WHERE ((codigo_integracao IS NOT NULL) AND (deleted_at IS NULL))` |
| transportadoras_codigo_integracao_unico | btree | codigo_integracao | sim | sim | `((codigo_integracao IS NOT NULL) AND (deleted_at IS NULL))` | `CREATE UNIQUE INDEX transportadoras_codigo_integracao_unico ON public.transportadoras USING btree (codigo_integracao) WHERE ((codigo_integracao IS NOT NULL) AND (deleted_at IS NULL))` |
| transportadoras_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX transportadoras_pkey ON public.transportadoras USING btree (id)` |


## Policies (RLS)

### `Admins can delete transportadoras`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |

### `Admins can insert transportadoras`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Admins can update transportadoras`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Authenticated users can view transportadoras`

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
| a_guarda_homologacao_transportadora | BEFORE | INSERT OR UPDATE | ROW | enabled | public.fn_guarda_homologacao_transportadora |
| audit_log_trigger | AFTER | INSERT OR DELETE OR UPDATE | ROW | enabled | public.audit_log_trigger |
| tr_increment_version_transportadoras | BEFORE | UPDATE | ROW | enabled | public.increment_version_column |
| tr_transportadoras_optimistic_locking | BEFORE | UPDATE | ROW | enabled | public.handle_optimistic_locking |
| update_transportadoras_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |


Grants por coluna:

| coluna | role | privilégios |
|---|---|---|
| api_disponivel | authenticated | SELECT |
| cnpj | authenticated | SELECT |
| codigo_integracao | authenticated | SELECT |
| contato_comercial | authenticated | SELECT |
| coverage_details | authenticated | SELECT |
| created_at | authenticated | SELECT |
| data_homologacao | authenticated | SELECT |
| deleted_at | authenticated | SELECT |
| email_comercial | authenticated | SELECT |
| fator_cubagem | authenticated | SELECT |
| filial | authenticated | SELECT |
| homologacao_origem | authenticated | SELECT |
| homologacao_singu_id | authenticated | SELECT |
| homologacao_validade | authenticated | SELECT |
| homologada | authenticated | SELECT |
| id | authenticated | SELECT |
| limite_peso_modal | authenticated | SELECT |
| modal_padrao | authenticated | SELECT |
| nome_fantasia | authenticated | SELECT |
| non_api_config | authenticated | SELECT |
| observacoes | authenticated | SELECT |
| prazo_medio_dias | authenticated | SELECT |
| rank | authenticated | SELECT |
| razao_social | authenticated | SELECT |
| regioes_atendidas | authenticated | SELECT |
| score_performance | authenticated | SELECT |
| tipo_frete_padrao | authenticated | SELECT |
| updated_at | authenticated | SELECT |
| url_rastreamento | authenticated | SELECT |
| version | authenticated | SELECT |
| whatsapp_operacional | authenticated | SELECT |
