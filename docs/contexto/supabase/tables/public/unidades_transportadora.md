# public.unidades_transportadora

> Unidades (filiais, CDs, agencias) por transportadora. Etapa 021.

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
| 2 | `transportadora_id` | `uuid` | não |  |  |  |
| 3 | `codigo` | `text` | não |  |  |  |
| 4 | `nome` | `text` | sim |  |  |  |
| 5 | `sigla` | `text` | sim |  |  |  |
| 6 | `cidade` | `text` | sim |  |  |  |
| 7 | `uf` | `text` | sim |  |  |  |
| 8 | `codigo_ibge` | `text` | sim |  |  |  |
| 9 | `tipo` | `text` | sim |  |  |  |
| 10 | `ativa` | `boolean` | não | `true` |  |  |
| 11 | `observacoes` | `text` | sim |  |  |  |
| 12 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 14 | `logradouro` | `text` | sim |  |  | Rua/avenida da unidade, usada na mensagem de retirada ao cliente. Etapa 096. |
| 15 | `numero` | `text` | sim |  |  | Numero do imovel da unidade. Etapa 096. |
| 16 | `complemento` | `text` | sim |  |  | Complemento do endereco da unidade (sala, galpao). Etapa 096. |
| 17 | `bairro` | `text` | sim |  |  | Bairro da unidade. Etapa 096. |
| 18 | `cep` | `text` | sim |  |  | CEP da unidade, 8 digitos sem hifen. Etapa 096. |
| 19 | `telefone` | `text` | sim |  |  | Telefone do balcao de retirada, exibido ao cliente. Etapa 096. |
| 20 | `horario_funcionamento` | `text` | sim |  |  | Horario de atendimento do balcao, texto livre (ex.: seg-sex 8h-18h). Etapa 096. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| unidades_transportadora_cep_formato | CHECK | `CHECK (cep IS NULL OR cep ~ '^[0-9]{8}$'::text)` |  |  | sim |
| unidades_transportadora_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| unidades_transportadora_transportadora_id_fkey | FOREIGN KEY | `FOREIGN KEY (transportadora_id) REFERENCES transportadoras(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.malha_cep | malha_cep_unidade_id_fkey | unidade_id | SET NULL |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| unidades_transportadora_codigo_unico | btree | transportadora_id, codigo | sim | sim |  | `CREATE UNIQUE INDEX unidades_transportadora_codigo_unico ON public.unidades_transportadora USING btree (transportadora_id, codigo)` |
| unidades_transportadora_ibge_idx | btree | codigo_ibge | não | sim | `(codigo_ibge IS NOT NULL)` | `CREATE INDEX unidades_transportadora_ibge_idx ON public.unidades_transportadora USING btree (codigo_ibge) WHERE (codigo_ibge IS NOT NULL)` |
| unidades_transportadora_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX unidades_transportadora_pkey ON public.unidades_transportadora USING btree (id)` |


## Policies (RLS)

### `Admins can write unidades_transportadora`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK | `has_role(auth.uid(), 'admin'::app_role)` |

### `Authenticated can read unidades_transportadora`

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
| unidades_transportadora_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |


## Grants

| role | privilégios |
|---|---|
| anon | MAINTAIN, SELECT |
| authenticated | DELETE, INSERT, MAINTAIN, SELECT, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
