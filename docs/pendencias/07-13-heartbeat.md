# 7.13 — Heartbeat não sonda nada

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: SystemHealthWidget.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Banco ao vivo (origin/contexto docs/contexto/supabase/functions/public/record_heartbeat__12ae32cb1ec02d01.sql): corpo é só `UPDATE public.system_heartbeat SET last_check = now() WHERE service_name IN ('database','edge_functions','storage','auth')`, SECURITY DEFINER. cron.md:16 confirma job 55 `system-heartbeat-1m` (`* * * * *`, role postgres) chamando `public.record_heartbeat()`. src/components/dashboard/SystemHealthWidget.tsx:8-20 consulta a tabela mas só usa `status`/`version`/`latency_ms` (nunca `last_check`); :124-127 tem o texto fixo 'System Integrity: 10/10'. supabase/functions/nexus-auto-healing/index.ts:71-72 grava `service_name: 'database', status: 'operational'` de forma fixa, sem sondar nada. Nenhum commit em SystemHealthWidget.tsx nem em record_heartbeat desde 99ca866 (git log vazio para ambos).
- **Falta (2026-11-29)**: (1) Uma sonda real precisa gravar status/latência dos 4 serviços — o caminho natural é o cron passar a chamar health-check (que já sonda db/storage/auth) em vez de só renovar o carimbo de hora. (2) SystemHealthWidget.tsx precisa usar `last_check` para marcar serviço 'stale' sem atualização recente, e remover o texto fixo '10/10' (:126). Mudar record_heartbeat é DDL em produção — decisão do dono.
