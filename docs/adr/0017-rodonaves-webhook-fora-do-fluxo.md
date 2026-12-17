# ADR 0017: Rodonaves por consulta ativa e webhook fora do fluxo

## Status
Accepted

## Context

A Rodonaves não publica webhook de rastreio: a integração oficial é por consulta
ativa (`/api/v1/tracking` e as ações de sincronização em `rodonaves-api`). Ainda
assim o repositório tem a função `rodonaves-webhook`, que aceita um payload
próprio (`nf_numero`, `status_code`, HMAC `x-rodonaves-signature`) e atualiza
`entregas.status` direto pela tabela.

Dois problemas vinham dessa função:

1. O mapa de código era inventado. Marcava `1` como **entregue** — no dicionário
   canônico (`supabase/functions/_shared/rodonaves-events.ts`) `1` é
   *transferência*, e a entrega é `6`. Também lia `6` como *em trânsito*.
2. A série `80–85` (extravio total/parcial) caía no mesmo balde de "ocorrência",
   mas o tipo gravado era sempre `atraso`, então extravio aparecia na tela como
   atraso.

O webhook também não é chamado por nenhum fluxo do sistema hoje — quem move o
status é `sync-tracking` (consulta ativa + `ocorrencias` + `entregas`).

## Decision

- **Manter a função**, porque EDI/integrador futuro e outros transportadores já
  usam o mesmo contrato de webhook (`webhook_events_processed`, HMAC, rate
  limit). Apagar agora perderia essa base sem ganho.
- **Toda tradução de código passa pelo dicionário canônico**, em
  `supabase/functions/_shared/rodonaves-webhook-status.ts`. O webhook deixa de
  ter mapa próprio.
- **Nenhum código de ocorrência resulta em `entregue`.** Só `phase = entregue`
  sem exceção (código `6`) grava entrega; a série `80–85` é exceção de extravio
  e vira `ocorrencia` com o tipo correto.
- **O tipo da ocorrência vem da categoria de exceção** (`tentativa` → `ausente`,
  `endereco_nao_localizado` → `endereco_incorreto`, `extravio` → `extravio`, …),
  dentro da lista `TIPOS_OCORRENCIA` (`src/lib/constants.ts`).
- **Código desconhecido é ignorado**, não chutado: a função responde 200 com
  `"Status code não mapeado, ignorado"`, sem marcar a entrega.

## Consequences

- Uma entrega só muda para `entregue` pelo código de entrega real — nem
  extravio nem transferência podem fechar a entrega.
- O status vindo de webhook fica consistente com o que `sync-tracking` grava,
  porque os dois usam o mesmo dicionário.
- A função continua existindo para EDI/integrador, mas não é o caminho principal
  e não precisa de cron nem de configuração no portal da Rodonaves.
- Se a Rodonaves lançar webhook oficial, só os nomes de campo do payload mudam:
  a tradução de código já está pronta e testada.