# 6.3 — Relatórios agendados — envio real

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: PLANO:35 ✅.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Lido supabase/functions/scheduled-reports/index.ts integralmente: requireUser dá userId pelas claims (:27-35); git log confirma PR #290 (5bfd696, IDOR), fd419b1 (allowlist/campos), PR #370 (8b872ab, não devolve erro do Postgres) e PR #275 (b9ee6d1, safeFetch). `grep -n 'frequency\|time_of_day\|day_of_week\|day_of_month\|last_sent_at\|next_send_at' index.ts` não retorna nada — a função não lê essas colunas, embora existam na tabela (origin/contexto docs/contexto/supabase/tables/public/scheduled_reports.md:5-7: frequency, time_of_day, day_of_week). O case 'generate' (:123-155) só gera e manda e-mail manualmente, sem tocar last_sent_at/next_send_at. O default de generateReportData continua `{ type: reportType, error: 'Tipo de relatório não suportado' }` (:298-299). O snapshot do cron (origin/contexto docs/contexto/supabase/cron.md) não tem nenhum job citando scheduled-reports. docs/PLANO_MELHORIAS_2026.md:40 confirmado com '✅ 3.5 Relatórios Agendados — Envio Real'.
- **Falta (2026-11-29)**: 1) Criar uma ação interna (x-internal-secret) que busque is_active + next_send_at <= now(), gere, envie e atualize last_sent_at/next_send_at conforme frequency/time_of_day/day_of_week/day_of_month. 2) Agendar via pg_cron — migration, decisão do dono. 3) Enquanto isso não existir, tirar o ✅ de docs/PLANO_MELHORIAS_2026.md:40.
