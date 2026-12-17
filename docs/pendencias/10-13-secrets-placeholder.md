# 10-13 — 13 secrets com placeholder: o que quebra e como fechar

- **Status**: DEPENDE_DONO (2026-12-05) — codigo integrado e correto; falha so por credencial placeholder. Troca exige as chaves reais, que nao existem em nenhum lugar acessivel a agente. Detalhe na secao "Status" abaixo.

## Sintoma

Treze variaveis de ambiente das edge functions do projeto oficial (`jvfhclubfpxrtrrazrgr`)
estao gravadas com o mesmo valor de reserva. A API de management do Supabase nao devolve o
valor (write-only), mas devolve o SHA-1 do conteudo — e **os treze tem o mesmo digest**,
`5c6bf8d4…`, todos gravados em `2026-08-31`. Valor identico = valor de reserva, nao
credencial real.

Listados por digest (`GET /v1/projects/{ref}/secrets`):

| # | Secret | Digest |
| --- | --- | --- |
| 1 | `RODONAVES_PASSWORD` | `5c6bf8d4` |
| 2 | `RODONAVES_CNPJ_REMETENTE` | `5c6bf8d4` |
| 3 | `RODONAVES_USERNAME` | `5c6bf8d4` |
| 4 | `MELHOR_ENVIO_TOKEN` | `5c6bf8d4` |
| 5 | `LALAMOVE_API_KEY` | `5c6bf8d4` |
| 6 | `LALAMOVE_API_SECRET` | `5c6bf8d4` |
| 7 | `OPENAI_API_KEY` | `5c6bf8d4` |
| 8 | `OPENWEATHER_API_KEY` | `5c6bf8d4` |
| 9 | `ATICKET_API_KEY` | `5c6bf8d4` |
| 10 | `BITRIX24_WEBHOOK_URL` | `5c6bf8d4` |
| 11 | `SECURITY_SLACK_WEBHOOK_URL` | `5c6bf8d4` |
| 12 | `UPSTASH_REDIS_REST_URL` | `5c6bf8d4` |
| 13 | `UPSTASH_REDIS_REST_TOKEN` | `5c6bf8d4` |

## Prova em producao (chamada real, nao deducao)

`POST /functions/v1/get-weather-data` com `{"lat":-23.55,"lon":-46.63}`:

```json
{"lat":-23.55,"lon":-46.63,"available":false,
 "summary":"Clima não avaliado (OPENWEATHER_API_KEY ausente)",
 "fetchedAt":"2026-12-05T13:58:01.037Z"}
```

`POST /functions/v1/bitrix24-integration` com `{"action":"status"}`:

```json
{"error":"Unauthorized"}
```

As functions **tratam** o placeholder corretamente — degradam em vez de estourar. O que nao
existe e o dado: clima nunca e avaliado e o CRM nunca responde.

## Por que a correcao por agente nao fecha

Os valores nao estao em nenhum lugar legivel por automacao:

- `~/projetos/00 - Supabase - Credenciais/Loggi_Flow_V2.txt` tem apenas a senha do banco, o
  token `sbp_` de management e a connection string — **nenhuma chave de terceiro**.
- `.env.local` do repo so contem `VERCEL_OIDC_TOKEN` (gerado pela CLI da Vercel).
- A Vercel marca os 13 equivalentes como `Sensitive`; `.env pull` grava `[SENSITIVE]` e a
  API v9 responde `forbidden`.
- A API do Supabase devolve digest, nunca o valor.

Escrever **funciona** por automacao (`POST /v1/projects/{ref}/secrets`), mas e preciso ter o
valor — e so o dono tem.

## Caminho pronto para fechar

O repositorio ja tem a ferramenta e o catalogo (`scripts/ops/set_missing_secrets.sh`), com o
teste `scripts/ops/set-missing-secrets.unit.mjs` que confere a lista contra o codigo.

```sh
sh scripts/ops/set_missing_secrets.sh --modelo > ~/loggi-secrets.env   # 37 nomes, valores vazios
# preencher so os que tiver; o script recusa vazio, <entre_sinais> e "placeholder"
export SUPABASE_ACCESS_TOKEN=sbp_...
sh scripts/ops/set_missing_secrets.sh --env-file ~/loggi-secrets.env            # dry-run
sh scripts/ops/set_missing_secrets.sh --env-file ~/loggi-secrets.env --apply    # envia
```

Verificado em `2026-12-05`: o modelo sai com os 37 nomes e o dry-run lista os faltantes sem
enviar nada (`Dry-run: nada foi enviado`).

## Ordem sugerida (por quanto destrava)

1. `BITRIX24_WEBHOOK_URL` — fecha as fichas 05-01 e 05-12 (sincronizacao de deals e contatos
   com o CRM, que ja funciona no codigo desde a PR #619).
2. `OPENWEATHER_API_KEY` — fecha a 05-09; liga clima em `predict-delays` e `ai-logistics-assistant`.
3. `RODONAVES_*` e `MELHOR_ENVIO_TOKEN` — cotacao e rastreio reais.
4. `LALAMOVE_*` e `ATICKET_API_KEY` — transportadoras alternativas.
5. `UPSTASH_*` — so cache de cotacao (o rate limit usa `rate_limit_logs`, ver 05-13);
   ausencia degrada desempenho, nao funcao.
6. `OPENAI_API_KEY` e `SECURITY_SLACK_WEBHOOK_URL` — IA e alerta no Slack; os alertas por
   e-mail ja funcionam pelo `RESEND_API_KEY`, que esta real.

## O que NAO e placeholder (nao mexer)

`RESEND_API_KEY`, `GOOGLE_API_KEY`, `GOOGLE_MAPS_API_KEY`, `MAPBOX_PUBLIC_TOKEN`,
`INTERNAL_FN_SECRET`, `FIELD_ENCRYPTION_KEY`, `ALLOWED_ORIGINS`, `APP_URL`, `SUPABASE_*`,
`EXTERNAL_SUPABASE_*` e `EVOLUTION_*` tem digests distintos e foram atualizados depois de
`2026-08-31`.

 ## Status — DEPENDE_DONO (2026-12-05)

Diagnostico fechado, codigo nao muda: as integracoes estao implementadas e funcionando, e
falham apenas em tempo de execucao por credencial invalida. A troca dos 13 valores e
operacao de painel (`Edge Functions > Secrets`) e exige as chaves reais, que nao existem
em nenhum lugar acessivel a agente (nem no arquivo de credenciais, nem no `.env.local`).

Prova real em producao, chave anon do projeto, 2026-12-05:

- `get-weather-data` devolve `"OPENWEATHER_API_KEY ausente"` com `available: false`.
- `bitrix24-integration` devolve `{"error":"Unauthorized"}`.
- `entregas`, `coletas`, `clientes` e `bitrix_sync_logs` com 0 linhas — por causa do
  webhook placeholder, nao por defeito de codigo (RLS ativa, 4 policies por tabela,
  `service_role` com INSERT provado via `has_table_privilege`).

Caminho pronto para fechar: `scripts/ops/set_missing_secrets.sh --env-file <arquivo>` com
as chaves reais, ou colar no painel. O dry-run (`--modelo`) ja confere a lista contra o
codigo (37 nomes) e e coberto pelo teste `set-missing-secrets.unit.mjs`.
