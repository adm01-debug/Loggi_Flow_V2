# 1.23 — MAPBOX_ACCESS_TOKEN e LALAMOVE_ENV como secrets

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Documentados como secrets; verificar existência/uso.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (2026-12-02) — doc e código alinhados: sem Mapbox, ambiente Lalamove no servidor
- **Evidência (2026-11-29)**: Conferido por mim. Resolvido no código e no catálogo: supabase/functions/ não tem mais get-mapbox-token (removido no #516, 2968937). O package.json:107 usa maplibre-gl, e nenhum .ts em src/ ou supabase/functions/ lê MAPBOX_* (a única menção é uma asserção negativa em geocode-address/index_test.ts:16). O #535 (09ae937) alinhou scripts/ops/set_missing_secrets.sh a LALAMOVE_API_KEY, LALAMOVE_API_SECRET e LALAMOVE_BASE_URL. Continua aberto no documento: docs/INTEGRACAO_CONFIG.md:25 e :69 mandam setar LALAMOVE_ENV, e :52, :70 e :162 mandam setar MAPBOX_ACCESS_TOKEN. O outro agente não viu que o mesmo documento ainda manda usar a function apagada get-mapbox-token em :57, :79 e :182. Nenhuma function lê LALAMOVE_ENV: as leituras são lalamove-api/index.ts:10-12 e lalamove-tracking/index.ts:50-51. lalamove-tracking/index.ts:48 e :96 usam useSandbox=true por padrão, e a URL vem de :10/:58. Além disso, o único consumidor real, src/pages/RastreamentoMotorista.tsx:40, chama useLalamoveTracking(selectedOrder || null) sem passar useSandbox, e o padrão em src/hooks/logistics/useLalamoveTracking.tsx:65 é true. Ou seja, o rastreio em produção consulta o sandbox da Lalamove.
- **Falta (2026-11-29)**: 1) Corrigir docs/INTEGRACAO_CONFIG.md:25, 52, 57, 69, 70, 79, 162 e 182: trocar LALAMOVE_ENV por LALAMOVE_BASE_URL e remover MAPBOX_ACCESS_TOKEN e as menções a get-mapbox-token. 2) Corrigir o sandbox fixo do rastreio: o padrão de supabase/functions/lalamove-tracking/index.ts:48,96 e de src/hooks/logistics/useLalamoveTracking.tsx:65 deve passar a ser produção, ou LALAMOVE_BASE_URL como em lalamove-api/index.ts:12. Hoje src/pages/RastreamentoMotorista.tsx:40 cai no sandbox.

## Execução (2026-12-02) — RESOLVIDO

**Item 1 (doc)**: `docs/INTEGRACAO_CONFIG.md` teve a seção de Mapbox substituída por um "NÃO configure
Mapbox" com o motivo (token revogado, `get-mapbox-token` removida na etapa 295 / S-08, mapas em MapLibre
com estilos sem token), `MAPBOX_ACCESS_TOKEN` saiu da tabela de variáveis e do checklist, o troubleshooting
de "mapas não carregam" passou a falar de CSP e do estilo, e o exemplo de `curl` virou `geocode-address`.
`LALAMOVE_ENV` saiu (nenhuma function a lê) e entraram `LALAMOVE_BASE_URL` e `LALAMOVE_SANDBOX`.
`DOCUMENTATION.md` perdeu o bloco `MAPBOX_ACCESS_TOKEN=pk.xxx` do `.env`.

**Item 2 (código)**: resolvido no mesmo dia pela ficha 05-02 — `_shared/lalamoveAmbiente.ts` decide o
ambiente **no servidor** (produção por padrão; sandbox só com `LALAMOVE_SANDBOX=true` **e** fora do
projeto oficial), `lalamove-tracking` ignora `useSandbox` do corpo da request e
`useLalamoveTracking.tsx` perdeu o parâmetro.
