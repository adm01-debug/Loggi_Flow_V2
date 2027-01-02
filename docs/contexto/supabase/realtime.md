# Realtime

## Publications

| publication | all tables | insert | update | delete | truncate |
|---|---|---|---|---|---|
| supabase_realtime | não | sim | sim | sim | sim |
| supabase_realtime_messages_publication | não | sim | não | não | não |

## Tabelas publicadas (Postgres Changes)

| publication | tabela | replica identity |
|---|---|---|
| supabase_realtime | public.cotacoes_multicanal | default |
| supabase_realtime | public.entregas | default |
| supabase_realtime | public.nexus_tactical_logs | default |
| supabase_realtime | public.notifications | default |
| supabase_realtime | public.risk_zones | default |
| supabase_realtime_messages_publication | realtime.messages |  |

## Broadcast / Presence (policies em realtime.messages)

_nenhum_
