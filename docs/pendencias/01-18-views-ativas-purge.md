# 1.18 — Views v_active_<tabela> e purge 365 dias

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Documentadas; inexistentes.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO no documento (2026-12-02); purge = decisão do dono
- **Evidência (2026-11-29)**: docs/SOFT_DELETE_POLICY.md:31 exige a view v_active_<tabela>, a :32 promete RLS que filtra deleted_at e a :35 promete um purge mensal após 365 dias. O #430 (7c2e9c3), único commit no arquivo depois de 99ca866, só corrigiu a lista (:19-24) e criou o gate de .delete() (:26-28). Snapshot origin/contexto docs/contexto/supabase/views.md: as únicas views são audit_tmp.diff, audit_tmp.v_migration_status e public.v_prediction_accuracy, _by_carrier, _daily e *daily_carrier; não há nenhuma v_active**. src/integrations/supabase/types.ts tem 0 ocorrências de 'v_active_'. Em cron.md nenhum job toca deleted_at: há só limpezas de logs, notificações, telemetria, partições e RTE. Em policies.md há 0 ocorrências de 'deleted_at' em todas as policies; a de SELECT de entregas, na :107, é `(auth.uid() IS NOT NULL)`.
- **Falta (2026-11-29)**: Há dois caminhos. (a) Uma migration com as views v_active_ das 6 tabelas (entregas, coletas, clientes, fornecedores, transportadoras, fretes_internos), mais uma função de purge (deleted_at < now() - 365 dias) agendada no pg_cron, mais o filtro de deleted_at nas policies de SELECT. Isso é DDL em produção e decisão do dono. (b) Reescrever docs/SOFT_DELETE_POLICY.md:30-35 para dizer que não há view, filtro na RLS nem purge, e que o filtro deleted_at IS NULL é feito nas consultas do front.
- **Decisão (2026-12-02)**: caminho (b) da ficha, com o purge escalado ao dono por ser exclusão de dado.
  `docs/SOFT_DELETE_POLICY.md` (seções "Regras de Consulta" e "Purge Policy") passou a descrever o que
  existe, medido no banco oficial:
  - **não há** view `v_active_<tabela>` para as 6 tabelas (a única view com `deleted_at` é
    `v_entregas_ativas`); o filtro é feito na consulta, com `.is("deleted_at", null)`;
  - a RLS **não** filtra `deleted_at`, e isso é intencional — é o que permite a lixeira e o `restore`;
    mudar quebraria a restauração;
  - **não existe** função de purge nem job de pg_cron apagando registro antigo.
    Não foram criadas views nem função de purge: view sem consumidor é objeto morto (o repo já removeu
    objetos assim na migration `20261126170000`), e purge apaga dado sem volta — prazo de retenção,
    impedimento legal/financeiro e ordem entre FKs são decisão de negócio. A ficha fica como registro
    dessa decisão pendente.
