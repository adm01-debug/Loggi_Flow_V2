# 1.4 — Tabelas documentadas e inexistentes

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: saved_filters, entity_versions, activity_logs, n8n_workflows, n8n_execution_logs, lalamove_orders, lalamove_stops, lalamove_status_history.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (doc 2026-12-02) — os 4 documentos dizem que as tabelas não existem
- **Evidência (2026-11-29)**: Banco: o snapshot origin/contexto docs/contexto/supabase/tables/ (manifest gerado_em 2026-11-28T16:14:05Z, README: 134 tabelas) não tem nenhuma das 8 da ficha nem as 5 de gamificação que o item 1.4 da auditoria (linha 59) também lista: user_gamification, rewards, reward_redemptions, rank_badges, task_gifts. Só existem achievements, user_achievements, reward_items e reward_purchases. Os arquivos em docs/contexto/supabase/migrations/ com esses nomes são cópia do histórico e não do estado vivo. src/integrations/supabase/types.ts dá 0 para as 13. Nenhum .from('<tabela>') aponta para elas em src/ ou supabase/functions/. src/hooks/gamification/useGamification.ts:95 e :130 mantêm só as queryKey 'rank_badges'/'task_gifts' e consultam achievements (:98) e reward_items (:135). As Lalamove foram dropadas em supabase/migrations/20260831120100_drop_legacy_objects_d2.sql:13-15. O banner de docs/MELHORIAS.md:55-62 admite só saved_filters, entity_versions e activity_logs. Ainda prometem as tabelas: docs/MIGRATION-GUIDE.md:66-77 ('Migrations Necessárias', todas ✅), docs/README-CRUD.md:88-93 (sem banner) e docs/ARCHITECTURE.md:151 (rewards) e :154 (activity_logs), que também não tem banner. Seguem também docs/MELHORIAS.md:13 ('Migrations SQL 8 100%'), :41-45 e :171.
- **Falta (2026-11-29)**: Corrigir docs/MIGRATION-GUIDE.md:66-77, docs/README-CRUD.md:88-93, docs/ARCHITECTURE.md:151,154 e docs/MELHORIAS.md:13,41-45,171 para dizer que essas tabelas não existem no banco oficial (a gamificação real usa achievements, user_achievements, reward_items e reward_purchases). Criar as tabelas seria DDL em produção, e isso é decisão do dono, só se o produto quiser filtros salvos, versionamento ou log de atividade. A ficha precisa passar a listar as 5 tabelas de gamificação do item original.

## Execução (2026-12-02) — RESOLVIDO (lado do documento)

| Arquivo                   | Correção                                                                                                                                                 |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/MIGRATION-GUIDE.md` | a tabela "Migrations Necessárias" (5 arquivos ✅) virou tabela de existência: nenhum dos arquivos existe no repo; diz o que existe no banco em cada caso |
| `docs/README-CRUD.md`     | a seção "Migrations SQL" diz que `saved_filters`, `entity_versions` e `activity_logs` não existem e o que faz o papel hoje                               |
| `docs/ARCHITECTURE.md`    | `rewards` → `reward_items` + `reward_purchases` (nomes reais do catálogo)                                                                                |
| `docs/MELHORIAS.md`       | reescrito                                                                                                                                                |

Criar as tabelas segue sendo DDL em produção, ou seja, decisão do dono — e só se o produto quiser
filtros salvos, versionamento ou log de atividade.

## Execução (2026-12-10) — achado da auditoria 2026-12-05, RESOLVIDO

A reauditoria de 2026-12-05 encontrou um resíduo da rodada de 2026-12-02: `docs/ARCHITECTURE.md:159`
ainda listava `activity_logs` como tabela existente ("Logs de atividades"). Confirmado no catálogo
(`information_schema.tables`) que `activity_logs` não existe — mas quem cumpre esse papel hoje é a
tabela real `audit_logs` (particionada por mês: `audit_logs_y2026m07`...`y2027m07`), com colunas
`table_name`, `record_id`, `action`, `old_data`, `new_data`, `user_id` etc. — exatamente o "log de
atividades" que a linha descrevia, só com outro nome. Trocado `activity_logs` por `audit_logs` na
tabela, com nota do nome inexistente. Verificado só a tabela em questão (mudança de doc, sem código).
