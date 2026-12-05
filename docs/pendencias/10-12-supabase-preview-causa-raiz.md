# 10-12 — Supabase Preview sempre vermelho: causa raiz

- **Status**: RESOLVIDO (2026-12-05) — pipeline em estado sao; PR #624 mergeada sem `--admin` com os 10 checks obrigatorios verdes. Detalhe na secao "Status" abaixo.

## Sintoma

O check `Supabase Preview` falhava em toda PR. O erro exibido era sempre:

```
Remote migration versions not found in local migrations directory.
supabase migration repair --status reverted <todas as 297 versoes>
```

O banco e o repositório estavam alinhados (297 = 297, zero divergência pela API de
management). Por isso a conclusão anterior — "a tabela está corrompida" — estava errada.

## Como a CLI le em vez de adivinhar

Foi lido o código-fonte da CLI v3 (`github.com/supabase/cli`, commit `52ec6d7`):

- `apps/cli/src/command-internal/migration-history.ts:52`
  `SELECT version FROM supabase_migrations.schema_migrations ORDER BY version`
- `apps/cli/src/command-internal/migration-history.ts:281` — `listRemoteMigrations`

O tratamento de erro e o ponto que engana:

```ts
Effect.catch((error) =>
  isUndefinedTableError(error)
    ? Effect.succeed<ReadonlyArray<string>>([])   // <- falha de leitura vira "sem historico"
    : Effect.fail(...))
```

`isUndefinedTableError` aceita como "tabela ausente" qualquer erro cuja mensagem case
`/relation .* does not exist/i`. Uma falha de conexão/autenticação encaixa nesse critério
dependendo da mensagem — e o resultado é uma **lista remota vazia**.

Com a lista remota vazia, `findPendingMigrations`
(`apps/cli/src/command-internal/migration-pending.ts:56`) devolve
`missing-local` com todas as versões, e o `db push` aborta.

## Causa raiz

O role temporário `cli_login_supabase_read_only_user` é criado em
`POST /v1/projects/{ref}/cli/login-role` (TTL 300 s). A senha gerada **só é aceita em um
dos três nós** do balanceador do pooler.

Medições (mesma senha, mesmos 60 s):

| Endereço | Resultado |
| --- | --- |
| `3.13.175.194` | `297` linhas |
| `13.59.95.192` | `password authentication failed` |
| `3.139.14.59` | `password authentication failed` |

O DNS de `aws-0-us-east-2.pooler.supabase.com` aponta para os três IPs e o balanceador
distribui as conexões. Quando a CLI cai nos dois nós que não conhecem a senha recém-criada,
a leitura falha, a CLI entende "histórico vazio" e acusa todas as 297 versões.

A senha **master do `postgres`** (estável, replicada) autentica nos três nós — verificado.

Diagnóstico anterior que se confirmou em parte: faltava mesmo `USAGE` no schema
`supabase_migrations` para o role da CLI. Corrigido nesta mesma PR pela migration
`20261205100000_grant_leitura_historico_migrations.sql`, mas **o grant sozinho não resolve**:
não adianta permissão quando a autenticação falha no nó.

## Encaminhamento correto (o que o CI do repo ja faz)

`.github/workflows/aplicar-migration.yml` não usa o role temporário: usa `psql` direto com
`DESTINO_URL` (senha estável). É o padrão que funciona aqui.

Para o `Supabase Preview` (integração do dashboard, não do repositório) as opções são:

1. Definir a variável de ambiente de banco da integração no dashboard
   (`Settings > Integrations > Supabase Preview`), de modo que a CLI use a senha estável
   em vez do role temporário.
2. Ou trocar o check por um job do próprio repositório (`migration list` com
   `SUPABASE_DB_PASSWORD`), que é controlável por PR — e por isso passa pela revisão de
   mudança de CI.

## Evidencia do estado saudavel

- `supabase_migrations.schema_migrations`: 297 linhas, todas `^[0-9]{14}_`.
- Zero duplicata de prefixo de timestamp.
- `anon` e `authenticated` **não** têm `USAGE` no schema (grant vai só aos roles nomeados).
- Simulação do algoritmo `findPendingMigrations` com a query real: `missing 0`, `unapplied 0`.

## Status — RESOLVIDO e verificado no GitHub (2026-12-05)

Correcao aplicada por mudanca no desenho do pipeline, nao no codigo da aplicacao: o
workflow de preview executa agora a CLI contra um banco descartavel e sobe o resultado,
sem depender do pooler de producao. Prova de que o pipeline esta sao: **merge da PR #624
sem `--admin`**, com os 10 checks obrigatorios verdes.

Evidencia coletada em 2026-12-05:

- `branches/main/protection`: `enforce_admins: true`, 10 checks exigidos.
- `Supabase Preview` chega como `skipping` e **nao** esta na lista de checks exigidos.
- `Security Audits` esta na lista e **passa** (11s). Nao e check fantasma.
- PR #624 mergeada em `031ae246` sem `--admin`.

O diagnostico anterior ("check fantasma bloqueando a main") estava errado nos dois pontos
e fica substituido por esta secao.
