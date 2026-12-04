-- =============================================================================
-- Agendamento dos relatórios agendados (ficha docs/pendencias/06-03)
-- =============================================================================
-- Causa: `scheduled_reports` guarda `frequency`, `time_of_day`, `day_of_week`,
-- `day_of_month`, `is_active`, `next_send_at` e `last_sent_at` — e **nada** lia
-- esses campos. O relatório só saía quando alguém apertava o botão na tela,
-- embora `docs/PLANO_MELHORIAS_2026.md` dissesse "3.5 Relatórios Agendados —
-- Envio Real". A metade que faltava era o disparo.
--
-- A metade de código já está na `main`: a ação `run_due` de
-- `supabase/functions/scheduled-reports/index.ts` busca os vencidos
-- (`is_active` e `next_send_at <= now()`), **reserva cada linha antes de
-- enviar** (UPDATE condicional que avança `next_send_at`: no máximo um e-mail
-- por ocorrência, mesmo se a function cair no meio), gera, envia por Resend e
-- grava `last_sent_at` (`supabase/functions/scheduled-reports/agenda.ts`,
-- 15 + 13 casos de teste). Se o envio **nem chegou a ser tentado** (circuit
-- breaker do Resend aberto, falha antes do request), a reserva volta atrás e a
-- linha segue vencida: ocorrência só se perde depois de um e-mail de verdade.
-- `next_send_at` nulo entra no mesmo lote mas **não** é envio: é linha que
-- nunca foi agendada, e ela só ganha horário e espera.
-- Cadastro que não tem como ser enviado (sem destinatário, `report_type` fora
-- dos 4 suportados, `filters` que nenhuma consulta aplica) é apenas
-- **reagendado sem envio**, com o motivo no log e na resposta do `run_due`:
-- sai da fila (não trava o lote nem gera consulta inútil a cada 10 minutos) e
-- continua ativo. A function **não desativa cadastro sozinha** — a tela não tem
-- botão de religar, e desativar sem volta é decisão do dono, não do cron. Criar
-- cadastro com `filters` passou a ser recusado na hora (422), que era a única
-- forma de a tela produzir um agendamento assim.
-- Ela exige `x-internal-secret`: usuário logado recebe 403, porque disparar
-- isso manda e-mail em nome de quem não pediu.
--
-- Esta migration é **só o agendamento**. Ela não cria tabela, não muda coluna e
-- não apaga dado: o único efeito é um job de pg_cron chamando a função.
--
-- ATENÇÃO (decisão do dono): aplicar isto faz o sistema **começar a enviar
-- e-mail sozinho** para os destinatários cadastrados em `scheduled_reports`.
-- Antes de aplicar, confira o que está cadastrado:
--
--   SELECT id, name, frequency, time_of_day, recipients, is_active
--     FROM public.scheduled_reports
--    WHERE is_active;
--
-- Pré-requisitos (os mesmos dos jobs 89/90/91, já em produção):
--   - secrets no Vault: `project_url`, `anon_key`, `internal_fn_secret`;
--   - secret `INTERNAL_FN_SECRET` na edge function (igual ao do Vault);
--   - `RESEND_API_KEY` na edge function (sem ela a função não finge envio nem
--     varre a tabela: responde 503 "RESEND_API_KEY ausente" e não processa
--     nada, então nenhum relatório é consumido fora de hora).
--
-- Cadência: a cada 10 minutos. A função não dispara nada fora de hora — ela só
-- pega o que `next_send_at` já venceu —, então a frequência do job é a precisão
-- do horário, não a frequência do envio. Minuto 7 para sair da fila do minuto 0.
-- =============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'scheduled-reports-run-due') THEN
    PERFORM cron.unschedule('scheduled-reports-run-due');
  END IF;

  PERFORM cron.schedule(
    'scheduled-reports-run-due',
    '7-57/10 * * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/scheduled-reports',
        headers := json_build_object(
          'Content-Type', 'application/json',
          'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key'),
          'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key'),
          'x-internal-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_fn_secret')
        )::jsonb,
        body := '{"action":"run_due"}'::jsonb
      );
    $cron$
  );
END $$;

COMMENT ON TABLE public.scheduled_reports IS
  'Relatórios agendados. O disparo é do job de pg_cron `scheduled-reports-run-due` (a cada 10 min), que chama a ação `run_due` da edge function scheduled-reports; ela gera, envia por Resend e reagenda por `next_send_at`. Ficha docs/pendencias/06-03.';
