# 7.13 — Heartbeat não sonda nada

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: SystemHealthWidget.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL — lado da UI resolvido (2026-12-02); sonda real do banco segue pendente
- **Evidência (2026-11-29)**: Banco ao vivo (origin/contexto docs/contexto/supabase/functions/public/record_heartbeat__12ae32cb1ec02d01.sql): corpo é só `UPDATE public.system_heartbeat SET last_check = now() WHERE service_name IN ('database','edge_functions','storage','auth')`, SECURITY DEFINER. cron.md:16 confirma job 55 `system-heartbeat-1m` (`* * * * *`, role postgres) chamando `public.record_heartbeat()`. src/components/dashboard/SystemHealthWidget.tsx:8-20 consulta a tabela mas só usa `status`/`version`/`latency_ms` (nunca `last_check`); :124-127 tem o texto fixo 'System Integrity: 10/10'. supabase/functions/nexus-auto-healing/index.ts:71-72 grava `service_name: 'database', status: 'operational'` de forma fixa, sem sondar nada. Nenhum commit em SystemHealthWidget.tsx nem em record_heartbeat desde 99ca866 (git log vazio para ambos).
- **Falta (2026-11-29)**: (1) Uma sonda real precisa gravar status/latência dos 4 serviços — o caminho natural é o cron passar a chamar health-check (que já sonda db/storage/auth) em vez de só renovar o carimbo de hora. (2) SystemHealthWidget.tsx precisa usar `last_check` para marcar serviço 'stale' sem atualização recente, e remover o texto fixo '10/10' (:126). Mudar record_heartbeat é DDL em produção — decisão do dono.
- **Resolução parcial (2026-12-02)** — item (2) da ficha, inteiro:
  - `src/lib/systemHealth.ts` (novo): `resolveServiceState` marca o serviço como **`stale`** quando
    `last_check` tem mais de 3 min (3x o intervalo do cron `system-heartbeat-1m`) ou não existe —
    carimbo velho vence o `status` gravado, porque status antigo com sonda morta era justamente o que
    deixava o painel verde para sempre. `summarizeHealth` conta operacionais/velhos; `formatAge`
    formata a idade.
  - `src/components/dashboard/SystemHealthWidget.tsx`: cada serviço mostra o estado resolvido (com
    "Sem medição" em amarelo) e "medido há Xmin"; o texto fixo **`System Integrity: 10/10` virou
    `Serviços operacionais: N/M`** calculado, mais "N sem medição recente" quando houver; o selo
    `Shield_Active` deixou de ser verde fixo (fica "Atenção" em amarelo se algum serviço não estiver
    operacional e fresco); e entrou estado de lista vazia.
  - Teste: `src/lib/systemHealth.test.ts`, 12 casos (inclui o limite exato da tolerância, data
    inválida, carimbo no futuro e lista vazia).
- **Falta (continua)**: item (1) — a sonda real. Hoje `record_heartbeat()` só faz
  `UPDATE ... SET last_check = now()`, sem medir nada. O caminho é o cron 55 passar a chamar a edge
  `health-check` por `net.http_post` (padrão já usado pelos crons 89/90/91) e essa função gravar
  status+latência por serviço em `system_heartbeat`. É migration em produção + mudança de edge
  function. **Com a UI acima, a mentira acabou mesmo antes disso**: sem sonda, o painel agora diz
  "sem medição" em vez de "10/10 operacional".
