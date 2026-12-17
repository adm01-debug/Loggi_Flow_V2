# Como adicionar uma transportadora nova

Criado em 2026-12-11, depois do adaptador genérico (`supabase/functions/_shared/genericRestCarrierAdapter.ts`)
tornar a maioria das integrações um trabalho de configuração, não de uma edge function nova por transportadora.

O `carrier-gateway` (etapa 026 do `PLANO_TRANSPORTADORAS_200_ETAPAS.md`) já cuida, para qualquer
transportadora registrada, de: autenticação do chamador, circuito (`circuitBreaker.ts`), retentativa
(`carrierRetry.ts`), idempotência de escrita (`carrierIdempotency.ts`), feature flags (`carrierFlags.ts`) e
catálogo "configurado/não configurado" (`carrierCredentials.ts`). Nada disso muda ao acrescentar uma
transportadora.

## Quando usar o adaptador genérico

A API da transportadora é REST + JSON com Basic Auth, Bearer token ou um header fixo (a maioria das APIs
brasileiras de frete, incluindo Braspress, Total Express e a maior parte das specs em
`00 - API - Transportadoras`). Nesse caso, siga a receita abaixo.

Fora desse padrão (SOAP, assinatura própria tipo HMAC por requisição, paginação exótica), escreva um
adaptador dedicado como os de Rodonaves (`rodonaves-api`) ou Lalamove (`lalamove-api`) e registre-o do mesmo
jeito no passo 4.

## Receita (REST simples)

1. **`supabase/functions/_shared/carrierAdapter.ts`** — acrescentar o slug em `CarrierSlug`.
2. **`supabase/functions/_shared/carrierRetry.ts`** — o compilador força completar `PERFIS_RETENTATIVA` para
   o slug novo. Escolher `attempts`/`timeoutMs` pelo comportamento real da API (cara e instável = menos
   tentativas com espera curta; agregador lento = timeout maior).
3. **`supabase/functions/_shared/carrierCredentials.ts`** — acrescentar as chaves de `Deno.env` da
   transportadora em `SEGREDOS_POR_TRANSPORTADORA`, para a tela mostrar "configurado" sem expor o valor.
4. **`supabase/functions/_shared/carrierRegistry.ts`** — chamar `createRestCarrierAdapter({ ... })` (ver
   exemplo documentado no próprio arquivo) e acrescentar o resultado em `DEFAULT_CARRIER_ADAPTERS`.
5. **Segredos no Supabase** — `{SLUG}_BASE_URL` e as chaves de autenticação como *secret* de Edge Function
   (nunca no front, nunca com valor padrão no código — isso foi o problema B1/B2 achado no MCP Braspress).
6. **Cadastro real** — linha em `transportadoras` com `codigo_integracao` igual ao slug (coluna livre, sem
   enum no banco) e `api_disponivel = true`.

Nenhum passo acima cria `Deno.serve` novo: o `carrier-gateway` já expõe a transportadora assim que ela entra
em `DEFAULT_CARRIER_ADAPTERS`.

## O que o adaptador genérico não resolve sozinho

- **Mapear a resposta real para o formato canônico** (`codigos_rastreio`, status de entrega) — cada
  transportadora descreve o evento à sua maneira; o `parseData`/`isBusinessError` da configuração é o lugar
  certo para essa tradução, mas o mapa em si precisa ser escrito olhando a resposta real da API.
- **Decisão de negócio/credencial** — o adaptador não resolve falta de contrato ou senha. Braspress e Total
  Express, por exemplo, têm planos prontos (`PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md`,
  `PLANO_TRANSPORTADORAS_200_ETAPAS.md` Fase 13) travados na primeira etapa por credencial real — isso é
  decisão do dono, não lacuna de código.
- **Fluxo sem API** (coleta por portal, comprovante por e-mail/SAC) continua manual; o adaptador só cobre o
  que a API da transportadora realmente oferece.
