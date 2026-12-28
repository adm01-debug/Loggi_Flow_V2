# Política de versionamento dos contratos

Etapa 113 do `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`. Vale para as edge
functions que recebem webhook de terceiro e para as que o front chama.

## Duas gerações

| Versão | Formato | Status |
| --- | --- | --- |
| **v1** | o que cada parceiro manda hoje (camelCase, `dataOcorrencia`, `updatedAt`…) | congelado — nada novo entra em v1 |
| **v2** | `snake_case`, `occurred_at` ISO **com fuso** obrigatório, `version: "v2"`, envelope `{ ok, data, version }` / `ContractError` | é onde o código novo nasce |

O v1 não evolui. Correção de bug que muda payload só sai em v2.

## Como o cliente escolhe a versão

Nesta ordem:

1. cabeçalho `X-Contract-Version: v2`;
2. query `?v=2`;
3. nada informado → `v1` (o padrão de cada função está em `_shared/contracts/registry.ts`).

Versão que não existe no registro → `400 UNSUPPORTED_VERSION`. O corpo de erro v2
traz `fields` dizendo qual versão foi pedida.

## Webhooks de terceiro

| Parceiro | URL v1 | URL v2 | Segredo |
| --- | --- | --- | --- |
| carrier | `carrier-webhook-receiver` | mesma URL + `?v=2` | `CARRIER_WEBHOOK_SECRET` |
| Rodonaves | `rodonaves-webhook` | mesma URL + `?v=2` | `RODONAVES_WEBHOOK_SECRET` |
| Lalamove | `lalamove-webhook` | mesma URL + `?v=2` | `LALAMOVE_API_SECRET` |
| Nexus | `nexus-webhook-receiver` | mesma URL + `?v=2` | `NEXUS_WEBHOOK_SECRET` |
| Melhor Envio | `melhor-envio-api` (action `webhook`) | — (só v1) | — |

Um parceiro que precisa de segredo separado por versão usa
`<PARCEIRO>_WEBHOOK_SECRET_V2`; quando a variável não existe, vale a mesma do v1.

Todo evento, em qualquer versão, passa por `paraV2()` antes do processamento:
existe **um** caminho de processamento (o v2) e o v1 fica isolado em
`_shared/contracts/webhookV2.ts`.

## Depreciação e sunset

- Cada versão depreciada tem uma data `sunset` no registro.
- Enquanto a data não chega: a resposta **funciona** e vem com
  `Deprecation: true`, `Sunset: <data>` e `Link: <url-v2>; rel="successor-version"`.
- Passada a data: `410` para quem insiste na versão antiga. Nunca 200 com o
  evento descartado em silêncio.
- Janela mínima entre anunciar e aposentar: **90 dias**.
- Aposentar de vez (etapa 124) só quando nenhum parceiro mandar naquela versão
  há 30 dias, medido pelo painel de versões (`/gestao-webhooks`).

## Envelope v2

Sucesso:

```json
{ "ok": true, "version": "v2", "data": { } }
```

Erro:

```json
{
  "code": "VALIDATION_FAILED",
  "message": "Campo de data fora do formato ISO com fuso no contrato v2",
  "fields": [{ "path": "occurred_at", "code": "invalid_format", "message": "…" }],
  "version": "v2",
  "requestId": "…"
}
```

`code` decide o comportamento do cliente; `message` é para humano. Um evento
aceito responde `200` (ou `DUPLICATE_EVENT` para reenvio com o mesmo `event_id`).
