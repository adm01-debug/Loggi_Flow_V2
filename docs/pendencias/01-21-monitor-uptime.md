# 1.21 — Monitor de uptime externo

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: UptimeRobot/Better Stack; client-side heartbeats de realtime.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO no documento (2026-12-02); contratar monitor = decisão do dono
- **Evidência (2026-11-29)**: Conferido por mim em main @ 2850362. Os documentos ainda prometem o monitor: docs/SLO.md:9 diz 'App Uptime | 99.9% | Mensal | UptimeRobot / Better Stack', docs/SLO.md:11 diz 'Real-time Synchronization | 99.0% | Diária | Client-side heartbeats', docs/SRE_HANDBOOK.md:17 diz 'Monitoramento via UptimeRobot/Sentry' e docs/INCIDENT_RESPONSE.md:15 diz 'Via Sentry, UptimeRobot'. Nenhum commit em 99ca866..HEAD tocou esses três arquivos. Busca por uptimerobot, betterstack e 'better stack' em src/, scripts/, supabase/functions/ e .github/ não achou nada, e nenhum workflow cita vercel.app. No banco, origin/contexto cron.md:16 mostra o job 55 'system-heartbeat-1m' rodando SELECT public.record_heartbeat(). A função (functions/public/record_heartbeat__12ae32cb1ec02d01.sql) só faz UPDATE system_heartbeat SET last_check = now() para 4 serviços fixos e não testa nada. src/components/dashboard/SystemHealthWidget.tsx:12 apenas lê essa tabela. Se existe uma conta UptimeRobot fora do repo: NÃO VERIFICADO.
- **Falta (2026-11-29)**: O dono escolhe uma de duas saídas. (a) Contratar e configurar um monitor externo (UptimeRobot ou Better Stack apontando para https://loggi-flow-v2.vercel.app), que é decisão de custo e de painel, e implementar o heartbeat de realtime no cliente. (b) Corrigir docs/SLO.md:9-11, docs/SRE_HANDBOOK.md:17 e docs/INCIDENT_RESPONSE.md:15 para descrever o que existe hoje: Sentry e o cron system-heartbeat, que só grava o horário.
- **Decisão (2026-12-02)**: caminho (b) da ficha — os documentos passaram a descrever o que existe, e o
  monitor externo fica como decisão de custo do dono.
  - `docs/SLO.md`: "App Uptime" e "Real-time Synchronization" marcados **SEM MEDIÇÃO HOJE** (não há
    UptimeRobot nem Better Stack contratado; não existe heartbeat de realtime no cliente — o que existe
    é `public.system_heartbeat`, alimentado pelo cron 55, que só carimba `last_check`).
  - `docs/SRE_HANDBOOK.md`: L1 monitora por Sentry e painel do Supabase, sem monitor externo.
  - `docs/INCIDENT_RESPONSE.md`: detecção por Sentry, painel do Supabase e o `SystemHealthWidget`, que
    desde 2026-12-02 mostra "sem medição" quando o carimbo envelhece.
