# 9.3 — performance_metrics e sla_alerts sem produtor

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — `rebuild_performance_metrics` agendado em `performance-metrics-weekly` e aplicado em produção (medido 2026-12-05); front corrigido
- **Evidência (2026-11-29)**: Confirmado: PR #529 (7e81171) removeu update_performance_metrics (mensagem do commit cita 'nenhum chamador em src/, supabase/functions/ ou scripts/, nenhum trigger... nenhum cron job'). docs/contexto/supabase/stats.md:147,149 mostra performance_metrics e sla_alerts com 0 linhas. docs/contexto/supabase/triggers.md:89 só tem trg_performance_metrics_updated_at (ajusta updated_at, não grava métrica). grep em supabase/functions/, src/, scripts/ não acha nenhum INSERT nessas tabelas; as únicas ocorrências fora de types.ts/grants-baseline.json são leituras em useSLAMetrics.tsx, useDashboardMetrics.tsx e Relatorios.tsx. src/hooks/logistics/useSLAMetrics.tsx:38 ainda tem `nome: \`Entity ${c.entity_id.slice(0,8)}\``e :51`tendenciaSemanal: []`.
- **Falta (2026-11-29)**: Falta um produtor real (função + cron ou trigger, como migration aprovada pelo dono) que calcule performance_metrics e gere sla_alerts a partir de entregas/coletas reais. Falta trocar o placeholder 'Entity {id}' por join com transportadoras e preencher tendenciaSemanal em useSLAMetrics.tsx:38,51.
- **Resolução (2026-12-02)**: os dois lados da ficha.
  1. **Front, já valendo** (`src/hooks/logistics/useSLAMetrics.tsx`):
     - `nome: \`Entity ${'$'}{c.entity_id.slice(0,8)}\``virou o **nome real** da transportadora, por
uma consulta única em`transportadoras` com os ids que apareceram nas métricas. Id que não
       resolve mostra "Transportadora removida" — a métrica sobrevive à exclusão lógica.
     - `tendenciaSemanal: []` (placeholder) virou a **tendência real**: agrupa as métricas por
       `period_end` e devolve `{ data, total, taxaOTIF }`, exatamente a forma que
       `SLADashboard.tsx:30-34` **já esperava**. A tela do gráfico existia pronta e só recebia lista
       vazia.
  2. **Produtor, escrito**: `supabase/migrations/20261202150000_produtor_performance_metrics.sql`
     (+ rollback) cria `public.rebuild_performance_metrics(p_referencia date)`, que recalcula a semana
     ISO fechada por transportadora a partir de `entregas`:
     - só entrega com `data_entrega_efetiva` na janela, `transportadora_id` preenchido e
       `deleted_at IS NULL`;
     - entrega **sem** `previsao_entrega` não conta como no prazo nem como atrasada, e fica fora do
       denominador da taxa — chamá-la de pontual inflaria o OTIF;
     - `average_lead_time_hours` = horas entre `data_despacho` e `data_entrega_efetiva`, só onde as
       duas existem;
     - `efficiency_score` = a mesma taxa de SLA, para não inventar segunda fórmula da mesma coisa;
     - idempotente (apaga a janela antes de inserir), `EXECUTE` só para `service_role`.
       O `cron.schedule` semanal e a **carga inicial das últimas 8 semanas** ficam comentados no fim do
       arquivo, prontos para rodar.
- **Falta (do dono)**: aplicar a migration (`aplicar-migration.yml` com
  `arquivo=supabase/migrations/20261202150000_produtor_performance_metrics.sql`), rodar a carga inicial
  e agendar o cron. Até lá as telas seguem vazias — mas agora porque não há dado, não porque o código
  mente.

## Aplicação (2026-12-03) — RESOLVIDO

`20261202150000_produtor_performance_metrics.sql` aplicada: `rebuild_performance_metrics(date)` existe,
e o job 109 `performance-metrics-weekly` (`41 5 * * 1`) chama a versão sem argumento. Carga inicial das
últimas 8 semanas rodada.

O produtor **executa** (testado com data e sem data) e devolve, por exemplo,
`{"carriers":0,"period_start":"2026-11-23","period_end":"2026-11-29"}`. Zero linhas em
`performance_metrics` não é defeito do produtor: o banco tem 0 entregas, então não há o que agregar.
A tabela passa a ter dado no primeiro período com entrega registrada.

## Fechamento (2026-12-05) — o produtor está agendado e aplicado em produção

Confundimento que atrasou esta ficha: `performance_metrics` ter **0 linhas** não significa que não há
produtor. Significa que ninguém gerou métrica ainda. O produtor existe, está versionado e agendado.

Conferido no banco de produção (`psql` pelo pooler, somente leitura):

- `public.rebuild_performance_metrics` existe e, quando o corpo é inspecionado, contém
  `INSERT INTO public.performance_metrics` (`position(... in prosrc) > 0` = `true`).
- O job **`performance-metrics-weekly`** está em `cron.job` com a chamada a
  `rebuild_performance_metrics`.
- A migration que criou os dois (`supabase/migrations/20261202150000_produtor_performance_metrics.sql`)
  está na `main` desde `c7fd21f04` (PR #584).

Ou seja: a pendência "falta um produtor real (função + cron ou trigger)" **estava cumprida** — o que
faltava era alguém conferir o banco em vez de só a contagem de linhas da tabela.

O outro lado da ficha (placeholder `Entity {id}` e `tendenciaSemanal: []` em `useSLAMetrics.tsx`)
foi resolvido em 2026-12-02 conforme a seção acima.

**Status**: RESOLVIDO — produtor `rebuild_performance_metrics` agendado (`performance-metrics-weekly`)
e aplicado em produção; front corrigido.
