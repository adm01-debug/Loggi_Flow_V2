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

## Corpo da requisição v2

Até 2026-12-27 os quatro webhooks de parceiro anunciavam `v2` no registro mas
validavam todo corpo contra o schema v1 **antes** de resolver a versão, então um
envelope v2 legítimo voltava `422 VALIDATION_FAILED` apontando um campo que em v2
mora dentro de `payload`. Hoje o corpo que se declara v2 é validado pelo schema do
envelope (`supabase/functions/_shared/contracts/envelopeV2.ts`):

```json
{
  "version": "v2",
  "occurred_at": "2026-12-27T18:00:00-03:00",
  "event_id": "evt_123",
  "event_type": "carrier.status_updated",
  "payload": { }
}
```

| campo | obrigatório | regra |
|---|---|---|
| `version` | sim | exatamente `"v2"` — é ele que escolhe este schema |
| `occurred_at` | sim | ISO-8601 **com fuso**; sem fuso não dá para ordenar o barramento |
| `event_type` | sim | não vazio nem só espaço |
| `payload` | sim | objeto; os campos do parceiro ficam aqui, não na raiz |
| `event_id` | não | usado na idempotência quando vem |

Corpo inteiro limitado a 64 KB, como o v1 já fazia. O que o parceiro manda hoje
(corpo v1 cru, com ou sem `?v=2`) continua aceito e traduzido pelo adaptador —
nenhum parceiro precisa migrar para o envelope por causa desta mudança.

**Atenção a uma consequência:** os schemas v1 são `.passthrough()`, então um corpo
em forma v1 que mande a chave `version: "v2"` era aceito e agora recebe `422`
apontando os campos do envelope. Nenhum `contract.ts` declara `version`, mas não há
tráfego histórico que prove que parceiro nenhum a manda (medido em 2026-12-27:
`webhook_events_processed` vazia, `contract_test_logs` com 3 linhas).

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
