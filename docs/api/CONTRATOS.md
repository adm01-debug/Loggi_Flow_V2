# Contratos das Edge Functions

Documento da **etapa 036** do `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`. O código de referência
está em `supabase/functions/_shared/contracts/`; a especificação de rotas fica em `openapi.yaml`,
nesta mesma pasta.

> **`openapi.yaml` é gerado (etapa 079).** A fonte manual é `openapi.manual.yaml` (resumo, respostas,
> segurança, descrição); o `requestBody` de cada rota sai do `contract.ts` da função
> (`z.toJSONSchema`, Zod 4). Regenerar: `npm run openapi:gen`. O gate `npm run openapi:check` reprova
> a CI se o gerado divergir do manual + contratos — não edite `openapi.yaml` à mão.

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

## Formato de sucesso por versao (etapas 077 e 078)

`v1` e o que os parceiros ja recebem: **nao muda**. Para versao nova o
`{ ok: true, data, version }` e o mapa de nomes abaixo sao o alvo; a troca e
feita versao por versao, com o adaptador de `_shared/contracts/webhookV2.ts`.

| Versao | Corpo de sucesso | Como sai do handler |
| --- | --- | --- |
| `v1` | `{ ok: true }` ou `{ success: true }`, conforme a funcao ja fazia | intocado |
| `v2` (alvo) | `{ ok: true, data: <corpo v1>, version: "v2" }` | `paraV2` + envelope |

| Campo v1 | Campo v2 | Observacao |
| --- | --- | --- |
| `carrier_id` | `transportadora_id` | o banco ja usa `transportadora_id`; v2 alinha com ele |
| `event_type`, `event` | `eventType` + `tipo` | v2 aceita qualquer grafia na entrada e grava uma so |
| `eventId` | `event_id` | v2 normaliza para snake_case |
| `userId` | `user_id` | idem |
| `createdAt`, `timestamp`, `occurredAt` | `ocorrido_em` | ISO-8601 com fuso obrigatorio em v2 |

Regra: nome novo so entra para quem esta em `v2`. Quem nao pede versao
continua na mais antiga aceita (`registry.padrao`), entao nenhum parceiro
quebra por causa desta tabela.

## Payload de saida do `webhook-status` (etapa 047)

O despachante envia `POST` ao endpoint do parceiro com estes headers:

| Header | Conteúdo |
| ------------------------- | -------------------------------------------------------------- |
| `X-Webhook-Event`         | Nome do evento (`entrega.status_alterado`, …)                  |
| `X-Webhook-Timestamp`    | ISO-8601 do envio — use na verificação anti-replay             |
| `X-Webhook-Signature`     | HMAC-SHA256 em hex de `"<timestamp>.<corpo>"`                   |
| `X-Webhook-Signature-256` | O mesmo valor no formato `sha256=<hex>`                        |
| `X-Webhook-Redelivery`    | Só no reenvio manual: id da entrega original                   |

Corpo (exemplo real, com `occurred_at` fixo para reproduzir a assinatura):

```json
{
  "event": "entrega.status_changed",
  "version": "v1",
  "occurred_at": "2026-12-19T12:00:00.000Z",
  "timestamp": "2026-12-19T12:00:00.000Z",
  "data": { "entrega_id": "e1", "numero_entrega": "N-1", "old_status": "coletada", "new_status": "em_transito", "codigo_rastreamento": "BR123" }
}
```

`occurred_at` é o nome de contrato; `timestamp` fica repetindo o mesmo valor porque é o campo que
as integrações já publicadas leem. Os nomes de evento são `entrega.status_changed` e
`coleta.status_changed`; para coleta o `data` traz `coleta_id`, `numero_coleta`, `old_status` e
`new_status`. Campos opcionais sem valor são omitidos do JSON. O schema do contrato v1 vive em
`supabase/functions/webhook-status/payload.ts` (`webhookStatusPayloadSchemaV1`) e é exercitado por
`supabase/functions/_shared/harnessContrato/etapa106.test.ts`.

Para validar no parceiro (exemplo com o segredo de exemplo `segredo-de-exemplo`; o segredo real é
o cadastrado em `client_webhooks.secret`, nunca este):

1. Recompute `HMAC_SHA256(secret, timestamp + "." + corpo)` (corpo compacto, como enviado) e compare
   em tempo constante com `X-Webhook-Signature`. Para o exemplo: o texto assinado é
   `2026-12-19T12:00:00.000Z.` seguido do corpo acima em uma linha, e o HMAC-SHA256 em hex é
   `638ba78384c5f6bd91391a5f643bfd0ec250668aedbda7d36cb73459010d1424`
   (o mesmo valor vai em `X-Webhook-Signature-256` como `sha256=638ba783…`).
2. Recuse carimbo fora da janela aceita (sugestão: 300 s), o que impede replay de um POST gravado.

Quem preferir o formato só do corpo — sem o prefixo de timestamp — continua coberto: é o que
`verifyWebhookHmac` faz. Para o mesmo exemplo, o HMAC do corpo puro é
`65bfd52ab7e349a27631b2704649ce937173c0793c6a88a6b5b41ef095cde51c`. O `redeliver` assina do mesmo
jeito, com timestamp novo a cada reenvio.

## Como testar

```bash
deno test -A --no-check supabase/functions/_shared/contracts/
```

Os casos vivem em `_shared/contracts/contracts.test.ts` (etapas 020–032, mais `Retry-After` da 029).

> Nota medida em 2026-12-18: o Vitest/Vite 8 não resolve o código de `supabase/functions/` (o Vite
> exclui esse diretório da transformação), então o projeto Vitest de contratos da etapa 035 ficou
> fora. A prova dos contratos roda no Deno, que é o runtime real das funções — verde de Vitest sobre
> um shim não provaria nada em produção.