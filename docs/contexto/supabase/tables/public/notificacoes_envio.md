# public.notificacoes_envio

> Registro de cada aviso enviado por envio/coleta: canal, gatilho, destinatario e erro. Etapa 023.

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
| 2 | `envio_id` | `uuid` | sim |  |  |  |
| 3 | `entrega_id` | `uuid` | sim |  |  |  |
| 4 | `coleta_id` | `uuid` | sim |  |  |  |
| 5 | `canal` | `notificacao_canal` | não |  |  |  |
| 6 | `gatilho` | `text` | não |  |  |  |
| 7 | `destinatario` | `text` | não |  |  |  |
| 8 | `destinatario_tipo` | `text` | sim |  |  |  |
| 9 | `status` | `notificacao_status` | não | `'pendente'::notificacao_status` |  |  |
| 10 | `erro` | `text` | sim |  |  |  |
| 11 | `provider_id` | `text` | sim |  |  |  |
| 12 | `consentimento` | `boolean` | não | `false` |  |  |
| 13 | `consentimento_fonte` | `text` | sim |  |  |  |
| 14 | `tentativas` | `integer` | não | `0` |  |  |
| 15 | `proxima_tentativa_em` | `timestamp with time zone` | sim |  |  |  |
| 16 | `enviado_em` | `timestamp with time zone` | sim |  |  |  |
| 17 | `payload` | `jsonb` | sim |  |  |  |
| 18 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 19 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| notificacoes_envio_coleta_id_fkey | FOREIGN KEY | `FOREIGN KEY (coleta_id) REFERENCES coletas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| notificacoes_envio_destinatario_tipo | CHECK | `CHECK (destinatario_tipo IS NULL OR (destinatario_tipo = ANY (ARRAY['cliente'::text, 'destinatario'::text, 'interno'::text, 'transportadora'::text])))` |  |  | sim |
| notificacoes_envio_entrega_id_fkey | FOREIGN KEY | `FOREIGN KEY (entrega_id) REFERENCES entregas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| notificacoes_envio_envio_id_fkey | FOREIGN KEY | `FOREIGN KEY (envio_id) REFERENCES envios_transportadora(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| notificacoes_envio_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| notificacoes_envio_vinculo | CHECK | `CHECK (envio_id IS NOT NULL OR entrega_id IS NOT NULL OR coleta_id IS NOT NULL)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| notificacoes_envio_envio_idx | btree | envio_id, created_at | não | sim | `(envio_id IS NOT NULL)` | `CREATE INDEX notificacoes_envio_envio_idx ON public.notificacoes_envio USING btree (envio_id, created_at DESC) WHERE (envio_id IS NOT NULL)` |
| notificacoes_envio_marco_unico | btree | canal, gatilho, destinatario | sim | sim |  | `CREATE UNIQUE INDEX notificacoes_envio_marco_unico ON public.notificacoes_envio USING btree (COALESCE(envio_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(entrega_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(coleta_id, '00000000-0000-0000-0000-000000000000'::uuid), canal, gatilho, destinatario)` |
| notificacoes_envio_pendentes_idx | btree | proxima_tentativa_em | não | sim | `(status = ANY (ARRAY['pendente'::notificacao_status, 'falhou'::notificacao_status]))` | `CREATE INDEX notificacoes_envio_pendentes_idx ON public.notificacoes_envio USING btree (proxima_tentativa_em) WHERE (status = ANY (ARRAY['pendente'::notificacao_status, 'falhou'::notificacao_status]))` |
| notificacoes_envio_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX notificacoes_envio_pkey ON public.notificacoes_envio USING btree (id)` |


## Policies (RLS)

### `Admins can write notificacoes_envio`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `E123 leitura com papel`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_ler_dado_sensivel(auth.uid())` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| notificacoes_envio_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
