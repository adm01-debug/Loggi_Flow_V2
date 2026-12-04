-- Nada a reverter: a migration so remove agendamentos orfaos. Recriar os jobs exigiria as funcoes
-- nexus_heartbeat()/nexus_notifications_ttl()/nexus_telemetry_cleanup(), que nao existem mais.
SELECT 1;