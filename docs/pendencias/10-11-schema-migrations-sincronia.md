# 10.11 — Sincronia de `supabase_migrations.schema_migrations`

- **Origem**: check `Supabase Preview` vermelho em toda PR (exigia `--admin` para mergear).
- **Status**: RESOLVIDO em produção (2026-12-05).
- **Sintoma**: `Supabase Preview` falhava em todo commit da `main` com
  `Remote migration versions not found in local migrations directory.`

## Causa raiz (medida, não suposta)

A tabela de controle `supabase_migrations.schema_migrations` estava corrompida em 27 linhas,
em dois formatos distintos:

1. **14 linhas com `.sql` grudado na versão** — `20261125093000_webhook_inbound_failures.sql`
   em vez de `20261125093000_webhook_inbound_failures`. Origem: aplicação manual em que o
   nome do arquivo foi colado inteiro na coluna `version`.
2. **13 linhas truncadas** — `20261125093000` sem o nome, para migrations cujo arquivo local
   é `20261125093000_webhook_inbound_failures.sql`. Origem: aplicação via SQL direto, que
   grava só o timestamp.

O comparador do Supabase casa `version` **literalmente** contra `supabase/migrations/*.sql`.
Qualquer das duas formas quebra o casamento e derruba o check.

## O que foi feito

1. **Normalizadas as 27 linhas** para o formato canônico `<versao>_<nome>`, com `name`
   preenchido a partir do nome real do arquivo no repositório.
2. **Aplicadas e registradas 3 migrations** que existiam no repositório mas não tinham
   registro em produção:
   - `20261203170000_alerta_db_colunas_reais` — já estava aplicada por SQL direto (as funções
     `check_and_alert_health_regression` e `check_and_alert_rollback_wal` existiam com a
     assinatura correta); faltava só o registro.
   - `20261203190000_webhook_saida_status` — idem: `fn_webhook_status_alterado`,
     `fn_tr_webhook_coletas`, `fn_tr_webhook_entregas` e os dois gatilhos em `coletas` e
     `entregas` já existiam.
   - `20261205000000_exigir_aal2_helper` — **não estava aplicada**. Aplicada nesta correção:
     `public.exigir_aal2()` existe, é `SECURITY DEFINER` com `search_path` fixo e devolve
     `false` sem sessão autenticada (testado em produção).

## Estado verificado

| Verificação | Resultado |
| --- | --- |
| Linhas em `schema_migrations` | 296 |
| Arquivos em `supabase/migrations/` | 296 |
| Versão remota sem arquivo local | 0 |
| Arquivo local sem versão remota | 0 |
| `select public.exigir_aal2()` sem sessão | `false` |

## Observação operacional

O registro de migrations é **estado do banco**, não do repositório: nenhum arquivo muda com
esta correção. Aplicar migration futura deve usar `npx supabase db push` (que grava
`<versao>_<nome>`) ou o workflow `aplicar-migration.yml`, nunca colar o nome do arquivo na
coluna `version`.

## Nota sobre o helper de MFA

`exigir_aal2()` entrega o mecanismo, **não** a adoção: nenhuma policy o usa ainda
(`pg_policies` com `exigir_aal2` = 0). Adotar exige decidir quais tabelas passam a exigir 2FA —
decisão de produto, registrada em `07-01`.
