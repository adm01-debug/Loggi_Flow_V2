# Contratos das Edge Functions

Documento da **etapa 036** do `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`. O código de referência
está em `supabase/functions/_shared/contracts/`; a especificação de rotas fica em `openapi.yaml`,
nesta mesma pasta.

## Por que existe

Antes da camada de contratos cada função devolvia um formato próprio de erro (`{ error }`,
`{ success: false, message }`, texto puro) e o status HTTP nem sempre correspondia ao problema. O
cliente precisava adivinhar o que deu errado. Com um envelope único, o front olha `code` e decide:
tentar de novo, pedir login, mostrar erro de campo ou avisar o suporte.

## Envelope de erro

```json
{
  "code": "VALIDATION_FAILED",
  "message": "payload invalido",
  "fields": [{ "path": "peso", "code": "too_small", "message": "minimo 1" }],
  "version": "v1",
  "requestId": "0f7d456e-d404-4f55-a097-2312b0f333e8"
}
```

- `code` — chave estável, do catálogo `errorCodes.ts`. É o campo que o front deve usar.
- `message` — texto para humano, **nunca** com detalhe interno em `INTERNAL_ERROR`.
- `fields` — vazio quando o erro não é de schema; cada item aponta o caminho exato do campo.
- `version` — versão de contrato negociada (header `X-Contract-Version` ou `?v=`); padrão `v1`.
- `requestId` — correlaciona com o log estruturado do servidor; é o que se manda ao suporte.

O tipo é `ContractError` em `_shared/contracts/errors.ts` e o componente homônimo em `openapi.yaml`.

## Catálogo de códigos

| Código               | HTTP | Quando o cliente recebe                                         |
| -------------------- | ---- | --------------------------------------------------------------- |
| `VALIDATION_FAILED`  | 422  | Corpo passou no JSON mas não no schema (`fields` preenchido)     |
| `INVALID_JSON`       | 400  | Corpo não é JSON válido                                         |
| `PAYLOAD_TOO_LARGE`  | 413  | Corpo acima de `maxBytes` (padrão 256 000 bytes)                |
| `METHOD_NOT_ALLOWED` | 405  | Método fora da lista; a resposta traz `Allow`                   |
| `UNSUPPORTED_VERSION`| 400  | `X-Contract-Version` pedido não existe na função                |
| `UNAUTHORIZED`       | 401  | Token/HMAC ausente, inválido ou fora da janela de timestamp     |
| `FORBIDDEN`          | 403  | Autenticado, sem permissão para a operação                      |
| `NOT_FOUND`          | 404  | Recurso citado não existe                                       |
| `CONFLICT`           | 409  | Estado atual impede a operação (ex.: já processado com outro dado) |
| `GONE`               | 410  | Recurso removido de propósito                                   |
| `RATE_LIMITED`       | 429  | Limite excedido; a resposta traz `Retry-After` quando conhecido |
| `UPSTREAM_ERROR`     | 502  | Terceiro respondeu erro (Rodonaves, Lalamove, Nexus…)           |
| `UPSTREAM_TIMEOUT`   | 504  | Terceiro não respondeu no prazo                                 |
| `INTERNAL_ERROR`     | 500  | Falha inesperada; a mensagem original fica só no log            |

O mapa código→status é único (`errorCodes.ts`). Nenhuma função migrada devolve status literal fora
dele.

## Headers que o servidor devolve

| Header                | Quando                                          |
| --------------------- | ----------------------------------------------- |
| `Allow`               | `405` — métodos aceitos pela função             |
| `Retry-After`         | `429` — segundos até liberar                    |
| `X-Contract-Version`  | Sempre que a função negocia versão              |
| `Deprecation`, `Sunset`, `Link` | Versão em descontinuação (`version.ts`) |

## HMAC de webhook

`verifyWebhookHmac(payload, signature, secretEnvVar)` compara a assinatura SHA-256 em hex de forma
constante e é **fail-closed**: sem o segredo no ambiente, recusa tudo. Para parceiro que reenvia
corpo antigo existe `verifyWebhookHmacWithTimestamp`, com janela de 300 s por padrão — carimbo velho
é replay e recebe `UNAUTHORIZED`.

## Como testar

```bash
deno test -A --no-check supabase/functions/_shared/contracts/
```

Os casos vivem em `_shared/contracts/contracts.test.ts` (etapas 020–032, mais `Retry-After` da 029).

> Nota medida em 2026-12-18: o Vitest/Vite 8 não resolve o código de `supabase/functions/` (o Vite
> exclui esse diretório da transformação), então o projeto Vitest de contratos da etapa 035 ficou
> fora. A prova dos contratos roda no Deno, que é o runtime real das funções — verde de Vitest sobre
> um shim não provaria nada em produção.