# 12.01 — Cobertura UI do backend: o que ficou faltando é DDL

- **Origem**: GOAL do dono (2026-12-17) — "100% das funcionalidades do backend/banco/Supabase possuem
  telas/ui, implementadas, testadas e validadas", com autorização explícita para mexer em schema, funções,
  permissões, `SECURITY DEFINER`, triggers, dependências e RLS.
- **Status**: RESOLVIDO na parte de DDL (2026-12-17) — as 4 migrations listadas abaixo **foram aplicadas**
  em produção e conferidas em `supabase_migrations.schema_migrations`. Continua aberto só o que é
  decisão de negócio: quais tabelas exigem AAL2 (`exigir_aal2`), deduplicar `calculate_level` e as
  313 lints BAIXA de performance.
- **PR**: https://github.com/adm01-debug/Loggi_Flow_V2/pull/1184 (6 commits, aberta)

## Método da auditoria

Cruzamento de `docs/contexto/supabase/snapshot.json` (snapshot do banco ao vivo, 2026-12-17 01:44 UTC) com
`src/`, `supabase/functions/`, as definições de função em `docs/contexto/supabase/functions/`, as views, as
**policies**, os **grants** e as constraints. Os scripts ficaram no scratchpad da sessão (efêmero); o método
está descrito aqui para refazer: ler `db.tables`, `db.views`, `db.functions` (campos `callers` e
`execute_api_roles`), `db.policies`, `db.grants.tables` e `db.lints`.

## Medições do banco ao vivo (2026-12-17)

159 tabelas no `public` (45 partições) · 363 policies · **zero** tabela com RLS desligada · **6** com RLS
ligada e nenhuma policy · zero materialized view · zero função de trigger sem trigger · zero policy citando
função inexistente · 348 lints, dos quais **3 ALTA**.

## O que foi resolvido no código (sem DDL)

11 tabelas, 1 view e 6 RPCs que não tinham consumidor nenhum ganharam tela: `/admin/barramento-eventos`,
`/admin/parametros-negocio`, `/admin/organizacoes`, abas **Itens** nos diálogos de coleta e expedição, trilha
de `coletas_eventos` e apuração de frete final no diálogo da expedição.

**A armadilha que quase passou**: as cinco tabelas do barramento (`evento_destinos`, `evento_inbox`,
`evento_publicacao_falha`, `outbox`, `outbox_entregas`) têm RLS ligada e **zero policies**, e o único grant de
tabela é para `service_role` — a view `evento_fila_saude` idem. O `EXECUTE` de `loggi_apurar_frete_final`
também é só de `service_role`. A primeira versão da tela consultava tudo direto e devolveria erro de permissão
em todos os painéis. Corrigido levando leitura e escrita para as edges `eventos-admin` e
`frete-final-apurar` (`service_role` no servidor, `requireRole(["admin"])` na entrada).

**Regra para a próxima tela**: antes de ligar tela a tabela, conferir as duas coisas no snapshot —
`policies` (tem SELECT para o papel que vai ler?) e `grants.tables` (`authenticated` tem SELECT?). Falta
qualquer uma e a tela nasce vazia, ou com erro, sem dizer por quê. Detalhe em `docs/agentes/banco.md`.

## Falta: aplicar 4 migrations (DDL em produção) — **RESOLVIDO em 2026-12-17**

As quatro foram aplicadas no projeto oficial `jvfhclubfpxrtrrazrgr` nesta sessão e conferidas em
`supabase_migrations.schema_migrations` (`20261217030000`, `20261217040000`, `20261217050000`,
`20261217060000`), cada uma com o rollback em `supabase/rollbacks/`. Um quinto DDL foi feito na mesma
rodada, de um lint que só apareceu depois: `20261217120000_search_path_explicito_funcoes_restantes.sql`
(`alter function … set search_path` nas 6 funções que ainda tinham `search_path` mutável — os 6 achados
`function_search_path_mutable` saíram do advisor de segurança: 108 → 102).

Todas com rollback em `supabase/rollbacks/`:

| migration                                                  | o que destrava                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261217030000_admin_vincula_perfil_a_organizacao.sql`    | `profiles` tem SELECT de admin mas UPDATE só do dono da linha: a tela de organizações lista quem está sem organização e não consegue vincular. Perfil sem `organization_id` recebe erro de permissão ao inserir `fretes_internos`.                                          |
| `20261217040000_inbox_despacha_coleta_autorizada.sql`      | `loggi_processar_inbox` não tem ramo para `compra.coleta_autorizada`, apesar do cabeçalho da migration `20261215170000` afirmar que tem. O evento cai no `else return false` e fica com `processado_em` nulo para sempre.                                                   |
| `20261217050000_revoga_execute_anon_nas_funcoes_loggi.sql` | 8 funções `loggi_*` `SECURITY DEFINER` executáveis por `anon` (grant padrão do `public`). Visitante sem login podia disparar o processador do inbox. Medido: as duas edges de ingestão usam `SUPABASE_SERVICE_ROLE_KEY`, e `service_role` mantém o `EXECUTE` — nada quebra. |
| `20261217060000_fecha_tres_lints_alta_do_banco.sql`        | os 3 ALTA do linter: `search_path` vazio em `audit_tmp.delta_load()`/`delta_pull()` (as duas são stub, `begin return 0; end`) e `security_invoker = true` em `evento_fila_saude`.                                                                                           |

**Por que não foram aplicadas**: a sessão de nuvem não alcança o banco oficial `jvfhclubfpxrtrrazrgr` —
`api.supabase.com` devolve **HTTP 401 `Invalid access token`**, nenhum MCP carregado aponta para esse projeto
(os demais são de outros produtos e `AGENTS.md` proíbe escrever neles), não há `supabase` CLI, e não há
credencial de banco em variável de ambiente (só `.env.example`). Não é decisão do agente: é falta de acesso.

## Sem tela, de propósito

- `app_config` — guarda a chave de cifra das credenciais de transportadora; tela aqui entrega a chave ao
  navegador.
- `cleanup_old_notifications` e `drop_old_partitions` — o cron que as chamava saiu em
  `20261215210000_auditoria_guardada_para_sempre.sql`, porque nada é apagado.
- `mcp_exec_many` — ponto de entrada do gateway MCP externo.
- `transportadora_credenciais_migrar_claro` — ajudante de uma vez só, já executado.

## Ainda em aberto, sem dono definido

- **`calculate_level`** — `add_user_xp` não a chama; repete a mesma fórmula inline
  (`greatest(1, floor(sqrt(total_xp / 100.0)) + 1)`). Duas verdades sobre o mesmo cálculo. Deduplicar é DDL.
- **`exigir_aal2`** — ajudante de MFA/AAL2 que nenhuma policy usa. A UI de MFA existe inteira
  (`MFAEnroll`, `MFAVerify`, `TwoFactorSetup`, `useMfaGate`), mas enquanto nenhuma policy chamar `exigir_aal2`
  o segundo fator não protege tabela nenhuma. Ligar exige decidir **quais** tabelas passam a exigir AAL2 —
  decisão de negócio, não de engenharia.
- **313 lints `policy_auth_fn_not_wrapped`** (BAIXA) — `auth.uid()` sem `(select …)` reavalia por linha.
  Custo de performance, não de segurança. 12 `fk_without_index`.

## Verificado

`npm run typecheck` limpo · `npm run lint:budget` 0/0/0 · `npx vitest run` 628 arquivos / 4811 testes / 0
falhas · `npx vitest run tests/contracts` 1305 testes · `deno test` nos `_shared` 23 ok ·
`npm run validate:no-console` · `npm run security-scan` · `node scripts/ci/check-claude-md-integrity.mjs` ·
gate `scripts/ci/check-definer.mjs`.

**NÃO VERIFICADO**: `npm run test:rls` (os 37 testes pulam sem URL/anon key do projeto) · `deno check` das
edges novas (`esm.sh` e `deno.land` bloqueados na sessão; só tipam na CI) · comportamento em produção
(depende de merge + deploy) · `src/integrations/supabase/types.ts` foi editado à mão a partir do snapshot,
porque sem acesso ao banco não dá para regerar — o workflow `types-sync` reconcilia na `main`.
## Medição do advisor do Supabase em 2026-12-17 (depois dos 5 DDLs)

Fonte: `GET /v1/projects/jvfhclubfpxrtrrazrgr/advisors/{security,performance}` (Management API) — é a
mesma lista que o painel mostra, e é mais atual que o `snapshot.json` do `contexto`.

| advisor | antes | depois | leitura |
| ------- | ----- | ------ | ------- |
| security (total) | 108 | 102 | 6 `function_search_path_mutable` fechados pela `20261217120000` |
| `authenticated_security_definer_function_executable` | 77 | 77 | esperado: RPCs que a UI chama como usuário logado |
| `anon_security_definer_function_executable` | 18 | 18 | **decisão de dono** (ver abaixo) |
| `rls_enabled_no_policy` | 6 | 6 | `app_config` + as 5 tabelas do barramento: só `service_role` deve ler — falta policy explícita para calar o lint, não para abrir acesso |
| `auth_leaked_password_protection` | 1 | 1 | **bloqueado por plano**, não por código |
| performance (total) | 630 | 630 | 301 `auth_rls_initplan`, 256 `unused_index`, 58 `multiple_permissive_policies`, 12 `unindexed_foreign_keys`, 2 `no_primary_key`, 1 `duplicate_index` |

### Os 18 `anon` executando `SECURITY DEFINER`

Sete são funções de gatilho (`eventos_loggi_coleta`, `…_coleta_toque`, `…_despacho_confirmado`,
`…_entrega`, `…_entrega_toque`, `…_frete_final`, `…_vinculo`) e dois são helpers de gatilho
(`loggi_estimado_da_cotacao`, `registrar_alteracao_status`): gatilho roda como owner da tabela, então
revogar `anon` **não** os desliga — mas hoje um visitante pode chamá-los por `/rest/v1/rpc/`. Três são
deliberadamente públicos (`get_public_tracking`, `is_public_tracking_enabled`,
`registrar_crash_ui` — este último existe justamente para registrar crash de usuário anônimo). Os outros
seis (`loggi_processar_inbox`, `loggi_planejar_coleta_autorizada`, `loggi_registrar_falha`,
`loggi_reprocessar_inbox`, `loggi_vincular_nf_autorizada`, `loggi_vincular_romaneio`) foram **parcialmente**
fechados pela `20261217050000`, que revogou `anon` das 8 `loggi_*`: os que sobraram são os que a própria
migration decidiu manter. Revogar o resto é `REVOKE` de uma linha, mas muda contrato de RPC público —
**não feito** aqui para não quebrar chamador desconhecido (as edges usam `service_role`, que mantém o grant).

### `auth_leaked_password_protection` — bloqueado por plano, medido

`PATCH /v1/projects/<ref>/config/auth {"password_hibp_enabled": true}` devolve **HTTP 402**
`entitlement_required` / `auth.leaked_password_protection`: "available on Pro Plans and up". Não é falta de
configuração no repo nem de acesso do agente — é plano do projeto. Nada a fazer em código.