# 9.3 — performance_metrics e sla_alerts sem produtor

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado: PR #529 (7e81171) removeu update_performance_metrics (mensagem do commit cita 'nenhum chamador em src/, supabase/functions/ ou scripts/, nenhum trigger... nenhum cron job'). docs/contexto/supabase/stats.md:147,149 mostra performance_metrics e sla_alerts com 0 linhas. docs/contexto/supabase/triggers.md:89 só tem trg_performance_metrics_updated_at (ajusta updated_at, não grava métrica). grep em supabase/functions/, src/, scripts/ não acha nenhum INSERT nessas tabelas; as únicas ocorrências fora de types.ts/grants-baseline.json são leituras em useSLAMetrics.tsx, useDashboardMetrics.tsx e Relatorios.tsx. src/hooks/logistics/useSLAMetrics.tsx:38 ainda tem `nome: \`Entity ${c.entity_id.slice(0,8)}\``e :51`tendenciaSemanal: []`.
- **Falta (2026-11-29)**: Falta um produtor real (função + cron ou trigger, como migration aprovada pelo dono) que calcule performance_metrics e gere sla_alerts a partir de entregas/coletas reais. Falta trocar o placeholder 'Entity {id}' por join com transportadoras e preencher tendenciaSemanal em useSLAMetrics.tsx:38,51.
