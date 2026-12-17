# ADR 0015 — Contratos de edge function com zod

- **Status**: aceito
- **Data**: 2026-12-18
- **Etapas**: 019–032 do `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`

## Contexto

As 51 edge functions respondiam em formatos diferentes: algumas `{ error: "..." }`,
outras `{ message }`, outras texto puro; o `requestId` aparecia em cabecalho em
algumas e em nenhuma em outras; payload invalido virava `500` em varias por falta
de schema. O front precisava de `if (resposta.ok)` e de adivinhar o formato do
erro, e o suporte nao conseguia correlacionar log do cliente com log do isolate.

## Decisao

Um pacote unico, `supabase/functions/_shared/contracts/`, com:

| Arquivo | Papel |
| --- | --- |
| `errorCodes.ts` | catalogo fechado de codigos e o status HTTP de cada um |
| `errors.ts` | `ContractFailure` — erro esperado, com `code` e `fields` |
| `respond.ts` | `ok()` / `fail()` — envelope `{ data, version, requestId }` / `{ error: { code, message, fields }, version, requestId }` |
| `version.ts` | negociacao por `X-Contract-Version` ou `?v=`; `Deprecation`/`Sunset`/`Link` |
| `parseBody.ts` | leitura crua com teto de bytes, `INVALID_JSON`, validacao zod |
| `withContract.ts` | wrapper: CORS, 405 com `Allow`, 400 de versao, `ContractFailure` → status, excecao → `INTERNAL_ERROR` sem stack |
| `webhookGuard.ts` | ordem fixa tamanho → assinatura → rate limit → schema → idempotencia |
| `idempotencyState.ts` | claim/concluir/liberar sobre `idempotency_keys.status` |
| `schemas/common.ts` | CNPJ/CPF com digito verificador, CEP, telefone E.164, dinheiro em centavos |

Regras que o pacote garante:

1. **Toda resposta tem `requestId`** (cabecalho `x-request-id` e corpo), vindo de
   `_shared/requestId.ts`, para correlacionar cliente ↔ log.
2. **Erro esperado nunca vira 500**: `ContractFailure` carrega o codigo e o
   status sai do catalogo.
3. **Excecao nao vaza mensagem** para o cliente; o log guarda a mensagem e o stack.
4. **Webhook falha fechado**: segredo ausente, assinatura invalida, carimbo fora
   da janela de 300 s ou banco de idempotencia fora (sem `failOpen`) recusam.
5. **Retentativa funciona**: `claim` grava `processing`; sucesso marca
   `completed`; excecao chama `liberar` e permite reprocessar.

## Consequencias

- Edges novas nascem com `withContract`; as antigas migram conforme forem tocadas.
- `zod` fica alinhado em `npm:zod@4` (a versao do `package.json`), sem o
  `deno.land/x/zod@v3` do `import_map.json`.
- `idempotency_keys` ganha `status` (migration
  `20261218120000_idempotency_status.sql`), com default `completed` para o
  historico existente.