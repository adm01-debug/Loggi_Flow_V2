# Banco de dados — referência para agentes

Ler quando for rodar SQL, criar/aplicar migration ou auditar estado de banco. Resumo no `AGENTS.md`; aqui
está o detalhe. Errar o banco neste projeto já custou retrabalho real (cutover de projeto, triggers
duplicados, policies fora de paridade).

## Onde se trabalha

| Situação                                          | Banco                             | Como                                                                                                                                             |
| ------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Diagnóstico                                       | **produção, só leitura**          | `SELECT` pelo MCP `SUPABASE - LOGGI FLOW V2 - MCP`; nunca escrita para "testar"                                                                  |
| Migration nova                                    | arquivo em `supabase/migrations/` | PR com o `.sql` → merge → **chame o dono** para disparar `aplicar-migration.yml` (`workflow_dispatch`, inputs `arquivo` + `confirmacao=APLICAR`) |
| Teste de comportamento                            | suíte do repo                     | `npm run test:rls` / `npm run test:security` batem no PostgREST de produção com a **anon key** (sem privilégio)                                  |
| Migration destrutiva, segredos, rotação de chaves | **só com o dono do projeto**      | —                                                                                                                                                |

**Não há staging.** O dev server aponta para o que estiver em `.env`
(`VITE_SUPABASE_URL=https://jvfhclubfpxrtrrazrgr.supabase.co`), isto é, **produção** — confira antes de
testar tela e nunca rode script de escrita "só para ver".

## Banco OFICIAL

| O que                 | Valor                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| Projeto Supabase      | **`jvfhclubfpxrtrrazrgr`** (Supabase Cloud) — `supabase/config.toml:1`, `.env`, `deploy-functions.yml`     |
| URL                   | `https://jvfhclubfpxrtrrazrgr.supabase.co`                                                                 |
| Dashboard             | https://supabase.com/dashboard/project/jvfhclubfpxrtrrazrgr                                                |
| PostgreSQL            | 17.6 (`docs/audit/2026-08-31_auditoria_pos_remediacao.md`)                                                 |
| MCP para SQL          | **`SUPABASE - LOGGI FLOW V2 - MCP`** — conecta como `postgres`/`service_role`, ignora RLS e **aceita DDL** |
| Ledger de migrations  | `supabase_migrations.schema_migrations`                                                                    |
| Arquivos de migration | 244 `.sql` em `supabase/migrations/`                                                                       |

### Projetos que NÃO são o destino (não escrever neles)

- **`hgicfqjayrjurivtygqf`** — Lovable Cloud, **origem** do cutover. Serve só como referência de paridade
  (policies, corpo de função, cron) e é a fonte de `scripts/historico/cleanup_triggers_source.sql`,
  `scripts/ops/backup_origem.sh` e `docs/ops/cron_jobs_origem.json`. Escrita ali não afeta o app.
- **`uwbpzfcysppwikfpnzok`** — ref **morto**, ainda citado em `index.html` (dns-prefetch/preconnect) e em
  `supabase/functions/send-password-reset/index.ts` (URL de fallback do e-mail de reset). É dívida a limpar,
  nunca destino de query.
- Há vários Supabase quase homônimos na conta do dono (Zapp Web V2, Gestão de Clientes, Gestão de Produtos).
  **Confirme qual MCP carregou antes de rodar SQL.**

### SQL avulso já aplicado (fora do ledger de migrations)

**Não há DDL avulso pendente.** Os dois scripts abaixo já rodaram e estão guardados em
`scripts/historico/` apenas como registro. Nenhum deles se reexecuta.

| Caminho                                              | Aplicado em             | Projeto                                                          | Situação                                                                                    |
| ---------------------------------------------------- | ----------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `scripts/historico/origem_remediacao_2026-08-31.sql` | 2026-08-31              | `hgicfqjayrjurivtygqf` (origem, somente leitura desde o cutover) | Já aplicado — **não reexecutar**                                                            |
| `scripts/historico/cleanup_triggers_source.sql`      | 2026-08-31 (blocos 1-2) | `hgicfqjayrjurivtygqf` (origem, somente leitura desde o cutover) | Já aplicado — **não reexecutar**; o bloco 3 foi substituído por `cron.unschedule` na origem |

Um agente que encontre um `.sql` chamado "remediação" ou "cleanup" e conclua que é
tarefa pendente está errado: o registro está aqui, com data e projeto.

**DDL novo não vira script avulso.** Vai para `supabase/migrations/` e segue a ordem
da primeira regra abaixo (arquivo → PR → merge → deploy do código → apply). Quem **autoriza** o
apply é o dono; quem aplica é `.github/workflows/aplicar-migration.yml` (`workflow_dispatch`), não o MCP.

## Regras de migration

1. **Ordem obrigatória: arquivo → PR → merge em `main` → deploy do código → apply no banco.** Nunca DDL a
   partir de branch aberta. `REVOKE`, `DROP`, rename ou mudança de contrato de função usada pelo front/edges
   só depois do deploy do código correspondente.
2. **Quem autoriza é o dono.** O apply passa por `.github/workflows/aplicar-migration.yml` (`workflow_dispatch`,
   inputs `arquivo` — já presente na `main` — e `confirmacao=APLICAR`), que roda em `--single-transaction` com
   `ON_ERROR_STOP=1` e registra no ledger; `deploy-functions.yml` publica edge function, não DDL. Por rodar em
   transação, `CONCURRENTLY` não funciona ali: índice assim vai por outro caminho.
3. **Nomes de arquivo:** o histórico tem dois padrões — `<timestamp>_<uuid>.sql` (gerado pelo Lovable) e
   `<timestamp>_<slug>.sql` (escrito à mão, ex. `20260901000000_cron_jobs_canonical.sql`). Para arquivo novo
   use **slug**; nunca reaproveite um timestamp já existente e nunca renomeie migration antiga "para
   organizar" (o ledger guarda a versão original).
4. **Migration é histórico, não estado.** A verdade é o banco ao vivo (ou a fonte `supabase/` da branch
   `contexto`). Antes de escrever DDL, leia a estrutura real — tabela/coluna/policy pode já ter sido criada
   fora do repo.
5. **Replay do zero não reproduz produção:** há migrations de remediação pós-cutover
   (`20260831120100_drop_legacy_objects_d2.sql`, `20260831120200_policy_parity_with_origin.sql`,
   `20260831130100_drop_legacy_columns.sql`) que pressupõem o estado da origem.
6. `CREATE INDEX CONCURRENTLY` e `VACUUM` não rodam dentro de transação — pelo MCP, use `CREATE INDEX`
   simples ou peça ao dono rodar no SQL Editor.
7. Toda mudança de DDL vem com: o `.sql` versionado, o efeito em RLS declarado na PR e, se mexer em tabela
   consumida pelo front, a regeneração de `src/integrations/supabase/types.ts` (**arquivo gerado — não
   editar à mão**).

### Índices: confira no banco, não nas migrations

`CREATE INDEX` em migration é histórico; o que existe hoje está em `pg_indexes` e o que é usado está em
`pg_stat_user_indexes`. Antes de propor `DROP INDEX`, rode as duas consultas na produção (somente leitura):

```sql
-- 1. o que existe de fato
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public' AND tablename IN ('entregas', 'coletas', 'telemetry_logs')
ORDER BY tablename, indexname;

-- 2. o que é usado e quanto pesa
SELECT relname AS tabela, indexrelname AS indice, idx_scan, idx_tup_read,
       pg_size_pretty(pg_relation_size(indexrelid)) AS tamanho
FROM pg_stat_user_indexes
WHERE schemaname = 'public' AND relname IN ('entregas', 'coletas', 'telemetry_logs')
ORDER BY idx_scan ASC, tabela;
```

- **`idx_scan = 0` não condena um índice sozinho:** estatística zerada por reinício, plano que não escolheu o índice
  na janela medida e índice de constraint aparecem assim. Cheque antes `SELECT conname, conindid::regclass
FROM pg_constraint WHERE conindid <> 0` — índice que sustenta `PK`/`UNIQUE`/`FK` **nunca** sai por "duplicidade".
- `CREATE`/`DROP INDEX CONCURRENTLY` não rodam no `aplicar-migration.yml` (ele aplica em `--single-transaction`)
  nem em tabela particionada: esse caminho é pelo SQL Editor, com o dono.
- **O caso que originou a regra:** em 2026-11, **7 dos 12 "índices duplicados"** lidos nas migrations já tinham sido
  removidos em produção por `20260831130000_index_dedupe_and_realtime.sql`. Ler o repositório teria produzido a
  proposta inteira para índices que não existiam mais.

## Fonte de contexto do banco (branch `contexto`)

O retrato versionado do banco oficial é `docs/contexto/supabase/` na branch `contexto`, publicado por
`.github/workflows/contexto-ia.yml` (`scripts/supabase_snapshot/`). Ele é gerado: **não edite essa branch nem
abra PR dela**.

- **Plano B:** se a pasta não existir ou o `manifest.json` acusar erro (`supabase/errors.md`, gerado pelo snapshot e nao existe no repo, traz o erro do
  produtor para uma seção), consulte o banco pelo MCP `SUPABASE - LOGGI FLOW V2 - MCP`, só leitura.
- **`docs/contexto/codigo/banco.json` não é fonte de banco.** Ele descreve o código que fala de banco; não
  modela índice, trigger criado fora do repo nem DDL dinâmico — foi dele o falso positivo "36 tabelas sem
  RLS" (ao menos 32 têm, criadas por DDL dinâmico). Para RLS, table/coluna e existência de objeto valem o
  MCP (agora) e `docs/contexto/supabase/` (histórico); quando os dois discordarem, vale o MCP.
- A idade de cada fonte está no `00-INDEX.md` da branch: fonte `desatualizada` se trata como ausente.

## RLS, exclusão e versionamento

- **RLS é construída sobre `SECURITY DEFINER`** (`docs/adr/0014-security-definer-rls-pattern.md`):
  `public.has_role(auth.uid(), 'admin')` é a base de toda policy que discrimina papel. Tornar essas funções
  `SECURITY INVOKER` causa recursão infinita em `user_roles`; revogar `EXECUTE` de `anon`/`authenticated`
  quebra o app. Os avisos `0028/0029` do linter do Supabase sobre elas são falso-positivo **conhecido e
  aceito** — não "corrija".
- **Exclusão é lógica:** coluna `deleted_at` e hook `useSoftDelete` (`docs/SOFT_DELETE_POLICY.md`). Query
  nova em tabela com histórico filtra `deleted_at IS NULL`.
- **Concorrência otimista** por coluna `version` + trigger `increment_version_column()`, conferida no
  cliente por `assertAtualizou` (`src/lib/conflitoVersao.ts`). Não há tabela `entity_versions`
  (conferido em 2026-12-02; ver `docs/pendencias/01-05-edicao-concorrente.md`).
- **Teste de RLS real:** `tests/security/rls-access.spec.ts` bate no PostgREST com a anon key do projeto
  **atual** e espera bloqueio nas tabelas sensíveis. Se você mudar policy, rode `npm run test:rls`. (Esse
  teste já esteve "viciado" usando a anon key do projeto antigo contra a URL nova — tudo dava 401 e passava
  sem testar nada; o arquivo hoje usa o ref correto, e qualquer troca de key ali tem que ser conferida.)

## Tabelas sem tela, de propósito

Medido em 2026-12-17 cruzando `docs/contexto/supabase/snapshot.json` (111 tabelas base no `public`, fora
partição) com `src/`, `supabase/functions/`, as definições de função em `docs/contexto/supabase/functions/`
e as views: **uma** tabela não tem consumidor nenhum por decisão, e ela não deve ganhar tela.

- **`app_config`** — guarda a chave de cifra das credenciais de transportadora
  (`SELECT valor FROM app_config WHERE chave = 'credenciais_transportadora_chave'`, lida por
  `transportadora_credenciais_chaves()`, `transportadora_credenciais_gravar()` e
  `transportadora_credenciais_migrar_claro()`, todas `SECURITY DEFINER`). Tela de leitura ou edição aqui
  entrega a chave ao navegador. Rotação é operação de banco, não de produto.

Para o resto, "sem leitor em `src/`" não quer dizer sem consumidor: `db_health_score_history` é lida pela
RPC `get_health_score_history_fast` (`src/features/db-observability/hooks/useHealthScoreHistory.ts:23`), e
tabelas de fila aparecem só dentro de função do banco. Antes de declarar tabela órfã, procure também em
`docs/contexto/supabase/functions/` e nas definições de view.

## RLS ligada e sem policy: a tabela some para o navegador

Medido em 2026-12-17 no snapshot do banco ao vivo: **159 tabelas no `public` (45 são partição), 363 policies,
zero tabela com RLS desligada** — e **6 tabelas com RLS ligada e nenhuma policy**: `app_config`,
`evento_destinos`, `evento_inbox`, `evento_publicacao_falha`, `outbox` e `outbox_entregas`. Nas cinco últimas,
o único grant de tabela também é para `service_role`, e a view `evento_fila_saude` idem.

RLS ligada sem policy quer dizer **nenhuma linha para ninguém**, exceto `service_role` (que passa por cima) e o
dono da tabela. Não é bug: foi assim que o barramento de eventos nasceu, escrito só por edge function. Mas é a
armadilha de quem for fazer tela: consulta direta do navegador devolve erro de permissão, não lista vazia, e o
painel parece quebrado sem dizer por quê.

Por isso a tela `/admin/barramento-eventos` **lê pela edge `eventos-admin`**, com `service_role` do lado do
servidor e `requireRole(["admin"])` na entrada, em vez de consultar as tabelas. A alternativa seria abrir
policy de SELECT para admin nas cinco — DDL em produção, decisão do dono, e mais superfície exposta ao
navegador do que a ponte. Mesmo caso em `loggi_apurar_frete_final`, cujo EXECUTE é só de `service_role`: a
tela chama a edge `frete-final-apurar`.

Antes de ligar uma tela a uma tabela, confira as duas coisas no snapshot: `policies` (tem policy de SELECT para
o papel que vai ler?) e `grants.tables` (`authenticated` tem SELECT?). Falta qualquer uma e a tela nasce vazia.

## RPCs expostas sem chamador

Mesmo cruzamento, mesma data: **8 funções do `public` com `EXECUTE` concedido e nenhum chamador** em `src/`,
`supabase/functions/`, cron, trigger, view, policy, constraint ou outra função. Três são decisão registrada,
três são ferramenta externa ou de uma vez só, e duas eram buraco de verdade:

- **`loggi_processar_inbox` não despachava `compra.coleta_autorizada`** — buraco corrigido em
  `supabase/migrations/20261217040000_inbox_despacha_coleta_autorizada.sql`. O cabeçalho da migration
  `20261215170000` afirma que o despachante passou a tratar o tipo, mas a função ao vivo não tem o ramo: o
  evento caía no `else return false` e ficava com `processado_em` nulo para sempre.
- **`loggi_apurar_frete_final`** — ganhou chamador na tela em
  `src/hooks/logistics/useApurarFreteFinal.ts` + `src/components/shipping/ApurarFreteFinal.tsx`, dentro do
  diálogo da expedição. Sem ele, `entregas.valor_frete` nunca era escrito pelo app e os relatórios de custo
  liam coluna vazia.
- **`cleanup_old_notifications`** e **`drop_old_partitions`** — o cron que as chamava saiu em
  `supabase/migrations/20261215210000_auditoria_guardada_para_sempre.sql`, porque nada é apagado. Ficam sem
  chamador de propósito; não religue sem decisão do dono.
- **`transportadora_credenciais_migrar_claro`** — ajudante de migração de uma vez só, já executado.
- **`mcp_exec_many`** — ponto de entrada do gateway MCP externo (`service_role`), por definição sem chamador
  no repo.
- **`calculate_level`** — não é chamada por `add_user_xp` (medido: `grep calculate_level` no dump de
  `add_user_xp` não devolve nada), apesar do que a doc antiga diz. Nível é calculado em outro lugar.
- **`exigir_aal2`** — ajudante de MFA/AAL2 que nenhuma policy usa. Enquanto nenhuma usar, MFA não protege
  tabela nenhuma; ligar exige decidir quais tabelas passam a exigir segundo fator.

## Lints do próprio snapshot

O snapshot traz o resultado do linter do banco em `db.lints` (348 achados em 2026-12-17). Leia antes de abrir
auditoria própria — ele já mede o que dói:

| nº  | severidade | código                       | o que é                                                                                            |
| --- | ---------- | ---------------------------- | -------------------------------------------------------------------------------------------------- |
| 313 | BAIXA      | `policy_auth_fn_not_wrapped` | `auth.uid()` sem `(select …)` na policy: reavalia por linha                                        |
| 12  | BAIXA      | `fk_without_index`           | FK sem índice                                                                                      |
| 9   | INFO       | `rpc_anon_executable`        | RPC executável por `anon`                                                                          |
| 6   | MÉDIA      | `rls_no_policies`            | as seis da seção acima                                                                             |
| 5   | INFO       | `realtime_replica_identity`  |                                                                                                    |
| 2   | **ALTA**   | `secdef_mutable_search_path` | `audit_tmp.delta_load()` e `audit_tmp.delta_pull()`: `SECURITY DEFINER` sem `SET search_path`      |
| 1   | **ALTA**   | `view_security_definer`      | `public.evento_fila_saude` sem `security_invoker`: roda como owner e ignora a RLS das tabelas base |

Os três ALTA estão escritos em
`supabase/migrations/20261217060000_fecha_tres_lints_alta_do_banco.sql`, **não aplicados** (DDL em produção).
As duas funções de `audit_tmp` são stub (`begin return 0; end`, sobra da auditoria do cutover): a migration só
fixa `search_path` vazio, porque apagar é decisão do dono — se preferir apagar, use
`drop function audit_tmp.delta_load(); drop function audit_tmp.delta_pull();` e ignore o rollback da ficha.
A view ganha `security_invoker = true`; medido antes: o único leitor dela é a edge `eventos-admin`, que usa
`service_role` e passa por cima de RLS, então a tela do barramento não muda.

### `EXECUTE` para `anon` nas funções `loggi_*`

Oito funções `loggi_*` `SECURITY DEFINER` têm `EXECUTE` para **`anon`** (`loggi_entrega_total`,
`loggi_frete_estimado_da_cotacao`, `loggi_planejar_coleta_autorizada`, `loggi_processar_inbox`,
`loggi_registrar_falha`, `loggi_reprocessar_inbox`, `loggi_vincular_nf_autorizada`,
`loggi_vincular_romaneio`) — grant padrão do `public`, não escolha das migrations, que não concedem nada.
Como são `SECURITY DEFINER`, visitante sem login podia disparar o processador do inbox.

Revogação escrita em `supabase/migrations/20261217050000_revoga_execute_anon_nas_funcoes_loggi.sql`,
**não aplicada** (DDL em produção). Medido antes de escrever: as duas edges que ingerem evento usam
`SUPABASE_SERVICE_ROLE_KEY`, e `service_role` mantém o `EXECUTE`, então nada quebra. `get_public_tracking`,
`is_public_tracking_enabled` e `registrar_crash_ui` continuam abertas para `anon` de propósito.

## Jobs agendados (pg_cron)

**29 jobs ativos no banco oficial** (medido em 2026-12-02 por
`SELECT jobid, jobname, schedule, active FROM cron.job`: 29 linhas, todas `active = true`; lista reconciliada em
`docs/qa/01-INVENTARIO.md`, seção 8.3). O catálogo histórico da origem tem 27 em
`docs/ops/cron_jobs_origem.json`; a versão canônica no destino está em
`supabase/migrations/20260901000000_cron_jobs_canonical.sql`. Famílias: observabilidade do banco
(`db-health-snapshot-hourly`, `db-regression-monitor-15m`, `compute-db-slo-daily`,
`check-health-score-regression-hourly`, `auto-revert-ineffective-indexes-daily`), limpeza/retenção
(`cleanup-telemetry-daily`, `cleanup-notifications-weekly`, `cleanup-old-delay-predictions`,
`nexus_partition_retention`), partições (`ensure-future-partitions-monthly`), previsão
(`predict-delays-every-30min`, `accuracy-meta-monitor-daily`, `accuracy-weekly-digest-monday`) e gateway RTE
(`rte-gateway-health-check`, `rte-slo-daily-rollup`).

**Risco se o banco for reconstruído pelas migrations (ficha `docs/pendencias/09-08-crons-duplicados.md`,
item (a)):** três jobs antigos — `nexus_heartbeat`, `nexus_notifications_ttl` e `nexus_telemetry_cleanup` —
são agendados por migrations anteriores (`20260711153319_*.sql:42-43` e `20260711152903_*.sql:88-98`) e **não
estão** no array de `cron.unschedule` da canônica (`20260901000000_cron_jobs_canonical.sql:10-23`, lido
inteiro). No banco de hoje eles não existem, então não há duplicata em produção; mas um rebuild a partir das
migrations os recria **ao lado** dos equivalentes atuais (`system-heartbeat-1m`,
`cleanup-notifications-weekly`, `cleanup-telemetry-daily`) e a limpeza passa a rodar em dobro. Fechar isso é
DDL em produção, decisão do dono: acrescentar os 3 nomes ao unschedule da canônica, em migration idempotente.

Vários desses jobs chamam **edge functions** por `pg_net`: mexer no nome, na rota ou na auth de uma função
dessas (`predict-delays-scheduled`, `db-health-snapshot`, `db-regression-monitor`, `accuracy-*`) quebra o job
em silêncio. `predict-delays-scheduled` roda com `verify_jwt = false` e valida `x-internal-secret`
(`INTERNAL_FN_SECRET`) ou `Bearer service_role` no código.

## Rollback de migration — convenção (registrada em 2026-12-02)

Toda migration nova vai acompanhada de um arquivo em `supabase/rollbacks/`, com o **mesmo timestamp** e
o prefixo `rollback_`:

```
supabase/migrations/20261202120000_streak_por_auth_uid.sql
supabase/rollbacks/20261202120000_rollback_streak_por_auth_uid.sql
```

- O rollback é aplicado pelo **mesmo** workflow (`aplicar-migration.yml`) apontando o arquivo de
  rollback, com `confirmacao=REVERTER` — não existe reversão automática. O workflow acha a versão pelo
  **timestamp** do arquivo (as 14 primeiras posições) em `supabase_migrations.schema_migrations`, roda o
  rollback e retira essa versão do tracking na mesma transação; por isso o slug do rollback pode diferir
  do slug da migration, mas o timestamp não pode. Se houver zero ou mais de uma versão com o timestamp,
  nada é revertido.
- Migration que **só adiciona** (função nova, coluna nullable, índice) tem rollback trivial (`DROP ...
IF EXISTS`). Migration que **remove ou altera** dado precisa dizer no comentário do topo o que **não**
  volta: dado apagado não retorna com `DROP`.
- As migrations anteriores a 2026-11-24 (244 arquivos) **não** têm rollback e não vale criá-los: são
  histórico já aplicado, e reverter qualquer uma delas hoje quebraria o schema em uso.
- Ficha: `docs/pendencias/09-07-migrations-sem-rollback.md`.

## Auditoria e manifestos

`scripts/audit/` guarda o SQL de inventário usado nas auditorias (`manifest_full.sql`, `manifest_summary.sql`,
`manifest_detail.sql`, `manifest_data.sql`, `content_hash.sql`) com `exceptions.json` e README próprio — todos
idempotentes e só leitura. Use-os antes de escrever auditoria nova; relatórios datados ficam em `docs/audit/`
e em `ESTADO_ATUAL*.md` (retrato de 2026-08/09, não o presente).
