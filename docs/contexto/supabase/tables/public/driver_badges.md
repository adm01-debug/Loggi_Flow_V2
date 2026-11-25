# public.driver_badges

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
| 2 | `driver_id` | `uuid` | não |  |  |  |
| 3 | `badge_type` | `text` | não |  |  |  |
| 4 | `level` | `integer` | sim | `1` |  |  |
| 5 | `unlocked_at` | `timestamp with time zone` | sim | `now()` |  |  |
| 6 | `metadata` | `jsonb` | sim | `'{}'::jsonb` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| driver_badges_driver_id_fkey | FOREIGN KEY | `FOREIGN KEY (driver_id) REFERENCES auth.users(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| driver_badges_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| driver_badges_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX driver_badges_pkey ON public.driver_badges USING btree (id)` |
| idx_driver_badges_driver_id | btree | driver_id | não | sim |  | `CREATE INDEX idx_driver_badges_driver_id ON public.driver_badges USING btree (driver_id)` |


## Policies (RLS)

### `Admins can manage driver badges`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM profiles   WHERE ((profiles.id = auth.uid()) AND (profiles.cargo = 'admin'::text))))` |
| WITH CHECK |  |

### `Drivers can view their own badges`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(auth.uid() = driver_id)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| anon | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
