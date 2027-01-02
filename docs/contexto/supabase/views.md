# Views


## audit_tmp.diff (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | audit_tmp.manifest |
| populada | n/a |
| comentário |  |


```sql
SELECT COALESCE(s.section, d.section) AS section,
    COALESCE(s.key, d.key) AS key,
        CASE
            WHEN s.key IS NULL THEN 'ONLY_DST'::text
            WHEN d.key IS NULL THEN 'ONLY_SRC'::text
            WHEN s.def = d.def THEN 'SAME'::text
            ELSE 'DIFF'::text
        END AS status,
    s.def AS src_def,
    d.def AS dst_def
   FROM ( SELECT manifest.section,
            manifest.key,
            manifest.def
           FROM audit_tmp.manifest
          WHERE manifest.side = 'src'::text) s
     FULL JOIN ( SELECT manifest.section,
            manifest.key,
            manifest.def
           FROM audit_tmp.manifest
          WHERE manifest.side = 'dst'::text) d ON s.section = d.section AND s.key = d.key;
```

## audit_tmp.v_migration_status (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções |  |
| depende de | audit_tmp.diff, audit_tmp.load_log, auth.users, cron.job, cron.job_run_details, pg_catalog.pg_publication_tables, supabase_migrations.migration_log, vault.secrets |
| populada | n/a |
| comentário |  |


```sql
SELECT 'data_tables_same'::text AS metric,
    count(*)::text AS value
   FROM audit_tmp.diff
  WHERE diff.section = 'data'::text AND diff.status = 'SAME'::text
UNION ALL
 SELECT 'data_tables_differ'::text AS metric,
    count(*)::text AS value
   FROM audit_tmp.diff
  WHERE diff.section = 'data'::text AND diff.status <> 'SAME'::text
UNION ALL
 SELECT 'auth_users'::text AS metric,
    string_agg(users.email::text, ','::text) AS value
   FROM auth.users
UNION ALL
 SELECT 'cron_jobs_active'::text AS metric,
    count(*)::text AS value
   FROM cron.job
  WHERE job.active
UNION ALL
 SELECT 'cron_failures_24h'::text AS metric,
    count(*)::text AS value
   FROM cron.job_run_details
  WHERE job_run_details.status = 'failed'::text AND job_run_details.start_time > (now() - '24:00:00'::interval)
UNION ALL
 SELECT 'cron_failing_jobs_24h'::text AS metric,
    COALESCE(string_agg(DISTINCT j.jobname, ','::text), '-'::text) AS value
   FROM cron.job_run_details d
     JOIN cron.job j ON j.jobid = d.jobid
  WHERE d.status = 'failed'::text AND d.start_time > (now() - '24:00:00'::interval)
UNION ALL
 SELECT 'delta_last_load'::text AS metric,
    COALESCE(max(load_log.at)::text, '-'::text) AS value
   FROM audit_tmp.load_log
  WHERE load_log.name ~~ 'd:%'::text
UNION ALL
 SELECT 'vault_secrets'::text AS metric,
    string_agg(secrets.name, ','::text) AS value
   FROM vault.secrets
UNION ALL
 SELECT 'duplicate_index_pairs'::text AS metric,
    count(*)::text AS value
   FROM ( SELECT 1 AS "?column?"
           FROM pg_index i
             JOIN pg_class ic ON ic.oid = i.indexrelid
             JOIN pg_class c ON c.oid = i.indrelid
             JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public'::name AND NOT c.relispartition
          GROUP BY c.relname, i.indkey, i.indclass, i.indpred, i.indexprs, ic.relam
         HAVING count(*) > 1) x
UNION ALL
 SELECT 'realtime_tables'::text AS metric,
    string_agg(pg_publication_tables.tablename::text, ','::text) AS value
   FROM pg_publication_tables
  WHERE pg_publication_tables.pubname = 'supabase_realtime'::name
UNION ALL
 SELECT 'migration_log_ok'::text AS metric,
    count(*)::text AS value
   FROM supabase_migrations.migration_log
  WHERE migration_log.status = 'ok'::text;
```

## public.evento_fila_motivos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox, public.evento_inbox_erros, public.evento_publicacao_falha, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT 'sem_destino'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(f.criado_em) AS mais_antiga
   FROM evento_publicacao_falha f
  WHERE f.motivo = 'sem_destino'::text AND f.republicado_em IS NULL
  GROUP BY 'sem_destino'::text
UNION ALL
 SELECT 'entrega_morta'::text AS motivo,
    e.destino,
    count(*) AS quantidade,
    min(e.proxima_tentativa_em) AS mais_antiga
   FROM outbox_entregas e
  WHERE e.status = 'morto'::text
  GROUP BY e.destino
UNION ALL
 SELECT 'entrega_com_erro'::text AS motivo,
    e.destino,
    count(*) AS quantidade,
    min(e.proxima_tentativa_em) AS mais_antiga
   FROM outbox_entregas e
  WHERE e.status = 'erro'::text
  GROUP BY e.destino
UNION ALL
 SELECT 'inbox_com_erro'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(x.primeiro_em) AS mais_antiga
   FROM evento_inbox_erros x
  WHERE x.resolvido_em IS NULL
 HAVING count(*) > 0
UNION ALL
 SELECT 'sem_tratador'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(i.recebido_em) AS mais_antiga
   FROM evento_inbox i
  WHERE i.processado_em IS NULL AND i.motivo = 'sem_tratador'::text
 HAVING count(*) > 0;
```

## public.evento_fila_saude (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_destinos, public.evento_publicacao_falha, public.outbox, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT d.nome AS destino,
    d.ativo,
    count(*) FILTER (WHERE e.status = 'pendente'::text) AS pendentes,
    count(*) FILTER (WHERE (e.status = ANY (ARRAY['erro'::text, 'enviando'::text])) AND e.ultimo_erro IS NOT NULL) AS com_erro,
    count(*) FILTER (WHERE e.status = 'morto'::text) AS mortos,
    ( SELECT count(*) AS count
           FROM evento_publicacao_falha f
          WHERE f.motivo = 'sem_destino'::text AND f.republicado_em IS NULL) AS sem_destino,
    COALESCE(round(EXTRACT(epoch FROM now() - min(o.ocorrido_em) FILTER (WHERE e.status = ANY (ARRAY['pendente'::text, 'erro'::text, 'enviando'::text]))) / 60.0, 2), 0::numeric) AS idade_minutos
   FROM evento_destinos d
     LEFT JOIN outbox_entregas e ON e.destino = d.nome
     LEFT JOIN outbox o ON o.evento_id = e.evento_id
  GROUP BY d.nome, d.ativo;
```

## public.evento_inbox_sem_tratador (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox, public.evento_inbox_erros |
| populada | n/a |
| comentário |  |


```sql
SELECT tipo,
    origem,
    count(*) AS quantidade,
    min(recebido_em) AS mais_antigo,
    max(recebido_em) AS mais_recente
   FROM evento_inbox i
  WHERE processado_em IS NULL AND (motivo = 'sem_tratador'::text OR (EXISTS ( SELECT 1
           FROM evento_inbox_erros x
          WHERE x.evento_id = i.evento_id AND x.resolvido_em IS NULL AND x.erro ~~ 'tipo_nao_tratado%'::text)))
  GROUP BY tipo, origem;
```

## public.evento_rota_entrada (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox |
| populada | n/a |
| comentário |  |


```sql
SELECT origem,
    max(recebido_em) AS ultimo_teste_recebido_em,
    count(*) AS testes_recebidos
   FROM evento_inbox i
  WHERE tipo = 'kit.rota.teste'::text
  GROUP BY origem;
```

## public.evento_rota_saude (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_destinos, public.outbox, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT d.nome AS destino,
    d.ativo,
        CASE
            WHEN NOT d.ativo THEN 'desligado'::text
            WHEN t.status IS NULL THEN 'sem_teste'::text
            WHEN t.status = 'entregue'::text THEN 'ok'::text
            WHEN (t.status = ANY (ARRAY['pendente'::text, 'enviando'::text])) AND t.ultimo_erro IS NULL THEN 'aguardando'::text
            ELSE 'falhando'::text
        END AS situacao,
    t.pedido_em AS ultimo_teste_em,
    t.status AS ultimo_teste_status,
    t.entregue_em AS ultimo_teste_entregue_em,
    t.ultimo_erro AS ultimo_teste_erro,
    r.ultima_entrega_real_em
   FROM evento_destinos d
     LEFT JOIN LATERAL ( SELECT o.ocorrido_em AS pedido_em,
            e.status,
            e.entregue_em,
            e.ultimo_erro
           FROM outbox_entregas e
             JOIN outbox o ON o.evento_id = e.evento_id
          WHERE e.destino = d.nome AND o.tipo = 'kit.rota.teste'::text
          ORDER BY o.ocorrido_em DESC
         LIMIT 1) t ON true
     LEFT JOIN LATERAL ( SELECT max(e.entregue_em) AS ultima_entrega_real_em
           FROM outbox_entregas e
             JOIN outbox o ON o.evento_id = e.evento_id
          WHERE e.destino = d.nome AND e.status = 'entregue'::text AND o.tipo <> 'kit.rota.teste'::text) r ON true;
```

## public.freight_webhooks_sem_segredo (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false |
| depende de | public.freight_webhooks |
| populada | n/a |
| comentário | E106: freight_webhooks sem `secret_key`, para a tela listar o webhook sem expor o segredo que assina o disparo. |


```sql
SELECT id,
    transportadora_id,
    endpoint_url,
    event_type,
    is_active,
    last_called_at,
    created_at,
    updated_at
   FROM freight_webhooks;
```

## public.indicadores_360_chaves_publicas (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false |
| depende de | public.indicadores_360_chaves |
| populada | n/a |
| comentário | Cadastro de chaves da porta indicadores-360 sem o hash. Visivel apenas para admin. |


```sql
SELECT id,
    nome,
    ativo,
    criado_em,
    revogado_em,
    ultimo_acesso_em
   FROM indicadores_360_chaves
  WHERE has_role(auth.uid(), 'admin'::app_role);
```

## public.transportadoras_publicas (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false, security_barrier=true |
| depende de | public.transportadoras |
| populada | n/a |
| comentário |  |


```sql
SELECT id,
    razao_social,
    cnpj,
    nome_fantasia,
    contato_comercial,
    email_comercial,
    whatsapp_operacional,
    regioes_atendidas,
    prazo_medio_dias,
    api_disponivel,
    url_rastreamento,
    homologada,
    data_homologacao,
    score_performance,
    observacoes,
    created_at,
    updated_at,
    deleted_at,
    version,
    coverage_details,
    non_api_config,
    codigo_integracao,
    filial,
    rank,
    homologacao_origem,
    homologacao_singu_id,
    homologacao_validade,
    modal_padrao,
    tipo_frete_padrao,
    fator_cubagem,
    limite_peso_modal
   FROM transportadoras;
```

## public.v_prediction_accuracy (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.delay_predictions_history |
| populada | n/a |
| comentário |  |


```sql
SELECT date_trunc('day'::text, predicted_at)::date AS dia,
    risco,
    count(*) FILTER (WHERE confirmed_at IS NOT NULL) AS total_confirmadas,
    count(*) FILTER (WHERE was_accurate = true) AS total_acertos,
    round(count(*) FILTER (WHERE was_accurate = true)::numeric / NULLIF(count(*) FILTER (WHERE confirmed_at IS NOT NULL), 0)::numeric * 100::numeric, 2) AS acuracia_percentual,
    count(*) AS total_predicoes
   FROM delay_predictions_history
  GROUP BY (date_trunc('day'::text, predicted_at)::date), risco;
```

## public.v_prediction_accuracy_by_carrier (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.delay_predictions_history |
| populada | n/a |
| comentário |  |


```sql
SELECT COALESCE(transportadora, 'Sem transportadora'::text) AS transportadora,
    risco,
    count(*) AS total_predicoes,
    count(*) FILTER (WHERE confirmed_at IS NOT NULL) AS total_confirmadas,
    count(*) FILTER (WHERE was_accurate = true) AS total_acertos,
    round(100.0 * count(*) FILTER (WHERE was_accurate = true)::numeric / NULLIF(count(*) FILTER (WHERE confirmed_at IS NOT NULL), 0)::numeric, 1) AS acuracia_percentual,
    round(avg(abs(actual_delay_hours - horas_estimadas_atraso)) FILTER (WHERE confirmed_at IS NOT NULL), 2) AS desvio_medio_horas,
    max(predicted_at) AS ultima_predicao
   FROM delay_predictions_history
  WHERE predicted_at > (now() - '30 days'::interval)
  GROUP BY (COALESCE(transportadora, 'Sem transportadora'::text)), risco;
```

## public.v_prediction_accuracy_daily (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.delay_predictions_history |
| populada | n/a |
| comentário |  |


```sql
SELECT date_trunc('day'::text, predicted_at)::date AS dia,
    count(*) FILTER (WHERE confirmed_at IS NOT NULL) AS total_confirmadas,
    count(*) FILTER (WHERE was_accurate = true) AS acertos,
    round(100.0 * count(*) FILTER (WHERE was_accurate = true)::numeric / NULLIF(count(*) FILTER (WHERE confirmed_at IS NOT NULL), 0)::numeric, 2) AS acuracia_pct
   FROM delay_predictions_history
  WHERE predicted_at > (now() - '30 days'::interval)
  GROUP BY (date_trunc('day'::text, predicted_at)::date)
  ORDER BY (date_trunc('day'::text, predicted_at)::date);
```

## public.v_prediction_accuracy_daily_carrier (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.delay_predictions_history |
| populada | n/a |
| comentário |  |


```sql
SELECT date_trunc('day'::text, predicted_at)::date AS dia,
    COALESCE(NULLIF(transportadora, ''::text), 'Sem transportadora'::text) AS transportadora,
    count(*) FILTER (WHERE confirmed_at IS NOT NULL) AS total_confirmadas,
    count(*) FILTER (WHERE was_accurate = true) AS acertos,
    round(100.0 * count(*) FILTER (WHERE was_accurate = true)::numeric / NULLIF(count(*) FILTER (WHERE confirmed_at IS NOT NULL), 0)::numeric, 2) AS acuracia_pct
   FROM delay_predictions_history
  WHERE predicted_at > (now() - '30 days'::interval)
  GROUP BY (date_trunc('day'::text, predicted_at)::date), (COALESCE(NULLIF(transportadora, ''::text), 'Sem transportadora'::text))
  ORDER BY (date_trunc('day'::text, predicted_at)::date), (COALESCE(NULLIF(transportadora, ''::text), 'Sem transportadora'::text));
```
