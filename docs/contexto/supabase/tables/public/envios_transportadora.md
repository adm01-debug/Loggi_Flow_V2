# public.envios_transportadora

> Cada despacho de uma entrega por uma transportadora (permite reentrega e redespacho). Etapa 014.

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
| 2 | `entrega_id` | `uuid` | não |  |  |  |
| 3 | `transportadora_id` | `uuid` | não |  |  |  |
| 4 | `protocolo` | `text` | sim |  |  |  |
| 5 | `numero_cte` | `text` | sim |  |  |  |
| 6 | `serie_cte` | `text` | sim |  |  |  |
| 7 | `chave_cte` | `text` | sim |  |  |  |
| 8 | `bill_of_lading_id` | `text` | sim |  |  | Identificador do conhecimento de transporte na API da transportadora (Rodonaves: billOfLadingId). |
| 9 | `unidade_emissora` | `text` | sim |  |  |  |
| 10 | `prazo_previsto` | `timestamp with time zone` | sim |  |  |  |
| 11 | `status_normalizado` | `text` | sim |  |  | Fase canonica da etapa 028 (cotado, coletado, em_transito, ...), independente do vocabulario da transportadora. |
| 12 | `ultimo_evento_em` | `timestamp with time zone` | sim |  |  |  |
| 13 | `ultimo_evento_descricao` | `text` | sim |  |  |  |
| 14 | `cancelado_em` | `timestamp with time zone` | sim |  |  |  |
| 15 | `motivo_cancelamento` | `text` | sim |  |  |  |
| 16 | `payload` | `jsonb` | sim |  |  |  |
| 17 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 18 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 19 | `deleted_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| envios_transportadora_entrega_id_fkey | FOREIGN KEY | `FOREIGN KEY (entrega_id) REFERENCES entregas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| envios_transportadora_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| envios_transportadora_transportadora_id_fkey | FOREIGN KEY | `FOREIGN KEY (transportadora_id) REFERENCES transportadoras(id)` | NO ACTION | NO ACTION | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.eventos_rastreio | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202611 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202612 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202701 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202702 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202703 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202704 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202705 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202706 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202707 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202708 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202709 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202710 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202711 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.eventos_rastreio_y202712 | eventos_rastreio_envio_id_fkey | envio_id | CASCADE |
| public.itens_fatura | itens_fatura_envio_id_fkey | envio_id | SET NULL |
| public.notificacoes_envio | notificacoes_envio_envio_id_fkey | envio_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| envios_transportadora_bol_idx | btree | bill_of_lading_id | não | sim | `(bill_of_lading_id IS NOT NULL)` | `CREATE INDEX envios_transportadora_bol_idx ON public.envios_transportadora USING btree (bill_of_lading_id) WHERE (bill_of_lading_id IS NOT NULL)` |
| envios_transportadora_chave_cte_unica | btree | chave_cte | sim | sim | `((chave_cte IS NOT NULL) AND (deleted_at IS NULL))` | `CREATE UNIQUE INDEX envios_transportadora_chave_cte_unica ON public.envios_transportadora USING btree (chave_cte) WHERE ((chave_cte IS NOT NULL) AND (deleted_at IS NULL))` |
| envios_transportadora_entrega_idx | btree | entrega_id | não | sim | `(deleted_at IS NULL)` | `CREATE INDEX envios_transportadora_entrega_idx ON public.envios_transportadora USING btree (entrega_id) WHERE (deleted_at IS NULL)` |
| envios_transportadora_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX envios_transportadora_pkey ON public.envios_transportadora USING btree (id)` |
| envios_transportadora_protocolo_unico | btree | transportadora_id, protocolo | sim | sim | `((protocolo IS NOT NULL) AND (deleted_at IS NULL))` | `CREATE UNIQUE INDEX envios_transportadora_protocolo_unico ON public.envios_transportadora USING btree (transportadora_id, protocolo) WHERE ((protocolo IS NOT NULL) AND (deleted_at IS NULL))` |


## Policies (RLS)

### `Admins can write envios_transportadora`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Authenticated can read envios_transportadora`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(deleted_at IS NULL)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| envios_transportadora_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
