# 3.21 — RastreamentoRealTime posição interpolada

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que era falso**: `src/pages/RastreamentoRealTime.tsx:145-160,712` posição do caminhão interpolada por fator fixo; velocidade 48 km/h e GPS EXCELENTE fixos.
- **Correção (PR #242)**: marker do truck só com coordenadas GPS reais (`entregas.latitude/longitude`), popup com número/status/previsao reais e rótulo honesto de telemetria; removidas velocidade inventada e GPS fixo.
- **Verificação**: `tsc --noEmit` 0 erros, `eslint` 0 erros, CI verde, merge em `main` (0f32426a), deploy de produção confirmado.
- **Status**: CONCLUÍDO (2026-11-21). ~~A correção acima deixou o popup do marker interpolando
  `shipment.destino`, `shipment.statusLabel` e `shipment.numero` direto na string HTML passada a
  `setHTML` (`mapboxMarkers.ts:104-105` usa `mk.popupHTML` sem escapar), sem o `escapeHtml` que o
  próprio arquivo já usa no rótulo de fallback — reportado pela auditoria de 2026-12-05 como XSS
  (achado #6).~~ **Corrigido em 2026-12-09**: os 4 pontos de interpolação em
  `RastreamentoRealTime.tsx` (destino, statusLabel ×2, numero, previsão formatada) passam por
  `escapeHtml` de `MapboxMap.helpers.ts`, o mesmo helper já usado pelo resto do componente de mapa.

## Execução (2026-12-10) — "botão sem ação" (segunda metade da linha 03-21 da auditoria)

A mesma linha da re-auditoria de 2026-12-05 também achava um botão sem ação em
`RastreamentoRealTime.tsx:739` (número da linha já deslocado pelo fix do XSS acima). Achado:
as linhas "Gestor Logístico" e `{shipment.transportadora}` (seção "Equipe Responsável") tinham
`cursor-pointer`, `group-hover:scale-110` e uma seta `ChevronRight` que reage ao hover — toda a
linguagem visual de botão clicável — mas nenhum `onClick`. Confirmado que não há telefone, e-mail
ou qualquer contato real associado a "Gestor Logístico" ou à transportadora neste componente
(`grep` no arquivo não acha campo de contato no `shipment`): não dava para wirear uma ação real
sem inventar dado.

**Feito:** removido `cursor-pointer`, os efeitos de hover (`group`, `group-hover:*`) e o ícone
`ChevronRight` das duas linhas — ficam como informação estática, sem fingir que reagem a clique.
Import `ChevronRight` removido (ficou sem uso no arquivo).

**Verificado**: `npx tsc --noEmit` e `npx eslint src/pages/RastreamentoRealTime.tsx` limpos;
nenhum teste referenciava essas classes ou o ícone.

**Status**: RESOLVIDO (2026-12-10) — os dois achados da linha 03-21 da re-auditoria (XSS e botão
sem ação) estão fechados.
