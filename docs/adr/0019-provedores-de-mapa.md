# 0019 — Provedores de mapa alternativos

- **Data:** 2026-12-29
- **Estado:** aceito
- **Etapa:** 008 do `docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md`
- **Relaciona-se com:** ADR 0011 (contrato de provedor), etapa 018 (guarda de licença)

## Contexto

O Loggi Flow desenha rotas e endereços no front. Hoje isso é feito com **MapLibre GL** sobre
estilos sem token (`src/lib/mapStyles.ts`), e a geocodificação passa pela edge
`geocode-address` (**Nominatim + Photon**, com apoio do ViaCEP). Não há Google Maps nem
Mapbox em uso: o token Mapbox foi revogado e a edge `get-mapbox-token` foi removida
(etapa 295 / S-08).

O plano de 150 etapas (2026-11-22) prevê incorporar os produtos do Google Maps Platform.
Antes de ligar qualquer um deles é preciso fixar as regras de licença, porque os termos do
Google Maps Platform restringem combinar o resultado com outros provedores de mapa. Este ADR
registra a regra que o código já aplica em `src/lib/maps/licenca.ts` (etapa 018).

## Decisão 1 — O provedor é do pacote inteiro, nunca por função

A troca de provedor acontece **toda de uma vez**, não função a função. Não existe um estado em
que a rota vem do Google e o mapa é MapLibre, ou o inverso.

Motivo: as licenças falam do **resultado** (coordenada, endereço normalizado, geometria de rota)
e do **mapa onde ele aparece**, não da função que o produziu. Trocar só uma função misturaria
origens e é exatamente o que os termos proíbem. `ContratoDeProvedorDeMapa`
(`src/lib/maps/contrato.ts`) cobre as seis operações — geocodificar, validar endereço, rota,
matriz, roteirizar, mapa estático — com o mesmo enum de provedor, e todo resultado carrega
`provedor`, `obtido_em` e `expira_em` para que a origem seja rastreável até a tela.

## Decisão 2 — Resultado Google não aparece em mapa não-Google

`podeDesenharNoMapa(origem, mapa)` (**etapa 018**, `src/lib/maps/licenca.ts`) recusa desenhar
dado de origem `google` em mapa `mapbox`, `maplibre` ou `osm`, devolvendo o motivo com a
referência aos termos. O teste falha se alguém misturar provedores, então a regra não regride
em silêncio.

## Decisão 3 — Coordenada do Google não é reaproveitada fora do Google

`precisaRegeocodificar(origem, destino)` marca a regeocodificação ao **entrar e ao sair** do
Google: coordenada obtida lá não pode ser guardada e reusada em outro provedor. Por isso o
resultado tem `expira_em`, e não só cache em memória.

## O que é proibido

- Desenhar geometria, marcador, polígono de área de risco ou cluster de origem Google em um
  `MapCanvas`/`MapboxMap` cujo provedor não seja Google.
- Reusar coordenada ou endereço normalizado do Google para alimentar rota, matriz ou outro
  provedor de mapa.
- Chamar Google ou Mapbox direto de uma tela. Toda tela fala com `ContratoDeProvedorDeMapa`;
  quem lê segredo é a edge, nunca o bundle.
- Guardar chave de provedor no front. `VITE_*` é público e vai para o bundle.

## Pendência registrada

Falta **ligar a guarda no renderizador** — depende do `MapCanvas` da etapa 019, que ainda não
existe. Até lá, `licenca.ts` está testado mas não chamado pela renderização; isso é dívida
conhecida, não regra nova.