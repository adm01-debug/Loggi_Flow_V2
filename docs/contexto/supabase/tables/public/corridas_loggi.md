# public.corridas_loggi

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
| 2 | `loggi_corrida_id` | `uuid` | não |  |  |  |
| 3 | `loggi_coleta_id` | `uuid` | sim |  |  |  |
| 4 | `loggi_entrega_id` | `uuid` | sim |  |  |  |
| 5 | `champions_pedido_id` | `text` | sim |  |  |  |
| 6 | `supply_pedido_compra_id` | `text` | sim |  |  |  |
| 7 | `champions_devolucao_id` | `text` | sim |  |  |  |
| 8 | `tipo` | `text` | não |  |  |  |
| 9 | `veiculo` | `text` | sim |  |  |  |
| 10 | `volumes` | `integer` | sim |  |  |  |
| 11 | `peso_kg` | `numeric(10,3)` | sim |  |  |  |
| 12 | `valor_declarado` | `numeric(12,2)` | sim |  |  |  |
| 13 | `retirar_a_partir_de` | `timestamp with time zone` | sim |  |  |  |
| 14 | `concluir_ate` | `timestamp with time zone` | sim |  |  |  |
| 15 | `valor_maximo` | `numeric(12,2)` | não |  |  |  |
| 16 | `solicitada_em` | `timestamp with time zone` | não |  |  |  |
| 17 | `paradas` | `jsonb` | não |  |  |  |
| 18 | `situacao` | `text` | não | `'pedida'::text` |  |  |
| 19 | `lalamove_corrida_id` | `uuid` | sim |  |  |  |
| 20 | `lalamove_order_id` | `text` | sim |  |  |  |
| 21 | `motorista_primeiro_nome` | `text` | sim |  |  |  |
| 22 | `veiculo_placa` | `text` | sim |  |  |  |
| 23 | `custo` | `numeric(12,2)` | sim |  |  |  |
| 24 | `motivo` | `text` | sim |  |  |  |
| 25 | `atualizado_em` | `timestamp with time zone` | sim |  |  |  |
| 26 | `publicada_em` | `timestamp with time zone` | sim |  |  |  |
| 27 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 28 | `atualizado_registro_em` | `timestamp with time zone` | não | `now()` |  |  |
| 29 | `aprovado_por` | `uuid` | sim |  |  | E284: quem liberou a corrida acima do teto. Com aprovado_em, forma a trilha do dinheiro. |
| 30 | `aprovado_em` | `timestamp with time zone` | sim |  |  |  |
| 31 | `aprovacao_motivo` | `text` | sim |  |  |  |
| 32 | `recusado_por` | `uuid` | sim |  |  | E284: quem recusou a corrida. Recusada nao publica e encerra. |
| 33 | `recusado_em` | `timestamp with time zone` | sim |  |  |  |
| 34 | `recusa_motivo` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| corridas_loggi_decisao_exclusiva | CHECK | `CHECK (aprovado_em IS NULL OR recusado_em IS NULL)` |  |  | sim |
| corridas_loggi_loggi_corrida_id_key | UNIQUE | `UNIQUE (loggi_corrida_id)` |  |  | sim |
| corridas_loggi_paradas_check | CHECK | `CHECK (jsonb_typeof(paradas) = 'array'::text AND jsonb_array_length(paradas) >= 2)` |  |  | sim |
| corridas_loggi_peso_kg_check | CHECK | `CHECK (peso_kg IS NULL OR peso_kg > 0::numeric)` |  |  | sim |
| corridas_loggi_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| corridas_loggi_situacao_check | CHECK | `CHECK (situacao = ANY (ARRAY['pedida'::text, 'aguardando_aprovacao'::text, 'publicada'::text, 'procurando_motorista'::text, 'a_caminho'::text, 'coletada'::text, 'entregue'::text, 'devolvida'::text, 'sem_destino'::text]))` |  |  | sim |
| corridas_loggi_tipo_check | CHECK | `CHECK (tipo = ANY (ARRAY['coleta'::text, 'entrega'::text, 'devolucao'::text, 'transferencia'::text]))` |  |  | sim |
| corridas_loggi_valor_declarado_check | CHECK | `CHECK (valor_declarado IS NULL OR valor_declarado >= 0::numeric)` |  |  | sim |
| corridas_loggi_valor_maximo_check | CHECK | `CHECK (valor_maximo > 0::numeric)` |  |  | sim |
| corridas_loggi_veiculo_check | CHECK | `CHECK (veiculo IS NULL OR (veiculo = ANY (ARRAY['moto'::text, 'carro'::text, 'utilitario'::text, 'van'::text, 'caminhao'::text])))` |  |  | sim |
| corridas_loggi_volumes_check | CHECK | `CHECK (volumes IS NULL OR volumes > 0)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| corridas_loggi_loggi_corrida_id_key | btree | loggi_corrida_id | sim | sim |  | `CREATE UNIQUE INDEX corridas_loggi_loggi_corrida_id_key ON public.corridas_loggi USING btree (loggi_corrida_id)` |
| corridas_loggi_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX corridas_loggi_pkey ON public.corridas_loggi USING btree (id)` |


## Policies (RLS)

### `corridas_loggi_leitura_equipe`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((auth.uid() IS NOT NULL) AND (has_role(auth.uid(), 'admin'::app_role) OR pode_aprovar_corrida(auth.uid())))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
