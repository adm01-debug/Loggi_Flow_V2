# ADR 0017: Braspress — só cotação e rastreio pela API

## Status

Accepted (2026-12-12)

## Context

A Braspress é a transportadora de maior uso na Promo e a próxima a ser integrada por API
(`docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md`, Fase 1–3). O adaptador genérico
`_shared/genericRestCarrierAdapter.ts` (PR #962) permite registrar uma transportadora REST com
autenticação Basic/Bearer/header sem escrever edge function nova.

A documentação oficial (`https://api.braspress.com/home`) expõe, para o contrato da empresa,
apenas duas famílias de chamada:

- `POST /v1/cotacao/calcular/json` — cálculo de frete;
- `GET /v3/tracking/byNf/{cnpj}/{nf}/json` e `GET /v3/tracking/byNumPedido/{cnpj}/{pedido}/json` —
  rastreamento.

Coleta, comprovante de entrega, fatura e EDI não têm endpoint público; dependem de liberação
comercial da filial (marcas `[BRP]` no plano).

## Decision

A integração Braspress entra no `carrier-gateway` **apenas** com as operações `quote` e `track`,
implementadas por `braspressAdapter` (`_shared/carrierRegistry.ts`) sobre
`createRestCarrierAdapter`. As demais operações (`book`, `pickup`, `proof`, `cancel`, `coverage`)
continuam nos canais atuais — e-mail, portal e EDI — e **não** são simuladas por API.

Consequências diretas dessa escolha:

1. Coleta continua sendo agendada pelo portal da Braspress; o app só registra o que foi agendado.
2. Comprovante continua sendo anexado manualmente (`comprovanteNoStorage.ts`).
3. A tela da transportadora mostra "não faz esta operação" para o que a API não cobre, em vez de
   prometer um botão que falharia.
4. `total-express` e `frota` seguem registradas sem operação, mesmo padrão de transparência.

## Consequences

- Menos superfície de falha: só o que a API garante é automatizado.
- Se a Braspress liberar EDI/homologação (`[BRP]`), a operação nova vira mais uma entrada em
  `operations` do `braspressAdapter`, sem mudar o contrato do gateway.
- O front precisa consultar as operações de cada transportadora antes de mostrar o botão — o
  registro (`operations: []`) já responde essa pergunta.
