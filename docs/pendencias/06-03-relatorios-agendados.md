# 6.3 — Relatórios agendados — envio real

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: PLANO:35 ✅.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — cron aplicado e acao `run_due` executada em producao (2026-12-03)
- **Evidência (2026-11-29)**: Lido supabase/functions/scheduled-reports/index.ts integralmente: requireUser dá userId pelas claims (:27-35); git log confirma PR #290 (5bfd696, IDOR), fd419b1 (allowlist/campos), PR #370 (8b872ab, não devolve erro do Postgres) e PR #275 (b9ee6d1, safeFetch). `grep -n 'frequency\|time_of_day\|day_of_week\|day_of_month\|last_sent_at\|next_send_at' index.ts` não retorna nada — a função não lê essas colunas, embora existam na tabela (origin/contexto docs/contexto/supabase/tables/public/scheduled_reports.md:5-7: frequency, time_of_day, day_of_week). O case 'generate' (:123-155) só gera e manda e-mail manualmente, sem tocar last_sent_at/next_send_at. O default de generateReportData continua `{ type: reportType, error: 'Tipo de relatório não suportado' }` (:298-299). O snapshot do cron (origin/contexto docs/contexto/supabase/cron.md) não tem nenhum job citando scheduled-reports. docs/PLANO_MELHORIAS_2026.md:40 confirmado com '✅ 3.5 Relatórios Agendados — Envio Real'.
- **Falta (2026-11-29)**: 1) Criar uma ação interna (x-internal-secret) que busque is_active + next_send_at <= now(), gere, envie e atualize last_sent_at/next_send_at conforme frequency/time_of_day/day_of_week/day_of_month. 2) Agendar via pg_cron — migration, decisão do dono. 3) Enquanto isso não existir, tirar o ✅ de docs/PLANO_MELHORIAS_2026.md:40.

## Execução (2026-12-02) — item 3 RESOLVIDO

`docs/PLANO_MELHORIAS_2026.md` dizia "✅ 3.5 Relatórios Agendados — Envio Real". Medido: não há job de
pg_cron para `scheduled-reports` (`origin/contexto:docs/contexto/supabase/cron.md`) e nada lê
`next_send_at`/`is_active`. O item virou "⚠️" dizendo que a geração e o envio funcionam, mas o
"agendado" não: na prática o relatório sai quando um humano aperta o botão.

**Falta**: itens 1 e 2 — criar a ação interna (`x-internal-secret`) que busca `is_active` +
`next_send_at <= now()`, gera, envia e atualiza `last_sent_at`/`next_send_at` conforme
`frequency`/`time_of_day`/`day_of_week`/`day_of_month`; e agendar por pg_cron (migration = decisão do
dono). O item 1 é código e cabe numa execução futura; sem o item 2 ele não dispara sozinho.

## Execução (2026-12-02, segunda parte) — item 1 RESOLVIDO, item 2 PRONTO PARA APLICAR

**Item 1 (código, na `main`)**: nova ação `run_due` em
`supabase/functions/scheduled-reports/index.ts`:

- exige `x-internal-secret` (ou Bearer do `service_role`); usuário logado recebe **403** —
  disparar isso manda e-mail em nome de quem não pediu;
- busca os vencidos (`is_active` e `next_send_at <= now()`, **ou** `next_send_at` nulo, que é o
  caso de quem foi criado antes de existir agendamento), no máximo 25 por chamada;
- gera, envia por Resend e grava `last_sent_at` + o próximo `next_send_at`;
- **não finge envio**: sem destinatário ou sem `RESEND_API_KEY`, o relatório segue vencido e o
  motivo vai no log e na resposta;
- um relatório com erro não impede os outros de sair.

O cálculo do próximo envio é puro e testado: `supabase/functions/scheduled-reports/agenda.ts`
(`proximoEnvio`) com **9 casos** em `agenda_test.ts` — diária, semanal por `day_of_week`, mensal
com dia 31 em mês curto (cai no último dia, não vira o mês), default 08:00 da coluna,
frequência desconhecida tratada como diária, e a garantia de ser **estritamente depois** da
referência (senão o mesmo relatório sairia duas vezes no mesmo tique do cron).

**Fuso, dito em voz alta**: `time_of_day` é `time without time zone` e quem digita "08:00" na
tela é um operador no Brasil. O cálculo usa UTC-3 fixo (`OFFSET_BRASIL_HORAS`), correto hoje
porque o Brasil não tem horário de verão desde 2019. Se o horário de verão voltar, isto precisa
de cálculo com fuso de verdade — está escrito no arquivo.

**Item 2 (do dono)**: `supabase/migrations/20261202160000_cron_relatorios_agendados.sql` + o
rollback em `supabase/rollbacks/`. É só o `cron.schedule` (nenhuma tabela, coluna ou dado é
tocado), a cada 10 minutos no minuto 7-57/10.

> **Chamo o dono aqui:** aplicar essa migration faz o sistema **começar a enviar e-mail
> sozinho** para os destinatários já cadastrados em `scheduled_reports`. A migration traz a
> query para conferir o que está cadastrado antes. Aplicar pelo workflow
> `aplicar-migration.yml` (arquivo + `confirmacao=APLICAR`).

**Verificado**: `deno test --allow-net --allow-env --allow-read supabase/functions/` (com
checagem de tipos) → **116 passed | 0 failed**; `validate:agents-facts` OK com 277 migrations.

## Aplicação (2026-12-03) — RESOLVIDO

`20261202160000_cron_relatorios_agendados.sql` aplicada em produção: job 105
`scheduled-reports-run-due`, `7-57/10 * * * *`, com `apikey`/`Authorization` da anon key e
`x-internal-secret` do Vault (mesmo molde dos outros jobs internos).

Não foi só o agendamento: a ação `run_due` foi **executada de verdade**, com o corpo exato do cron:

```
HTTP 200 {"success":true,"vencidos":0,"enviados":0,"detalhe":[]}
```

`vencidos: 0` porque `scheduled_reports` está vazia — nenhum e-mail sai até alguém cadastrar um
relatório. O caminho até o envio está ligado: cron → `run_due` → geração → Resend.
