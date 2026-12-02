# 1.16 — Roteirização/Directions Mapbox

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Documentada; sem implementação.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: grep -iE 'directions|optimized-trips|optimization|osrm|roteiriz' em src/ e supabase/functions/ só encontra três coisas. (1) Sugestões calculadas localmente com useMemo em src/hooks/logistics/useLogisticsIntelligence.tsx:24 e em IntelligentLogisticsWidget. (2) Uma variável de custo em StrategySimulator.tsx:49. (3) O toast de src/components/dashboard/LogisticsMapWidget.tsx:268-271: 'Otimização automática de rotas requer integração com provedor de roteirização.'. Não há chamada a api.mapbox.com, OSRM, GraphHopper, ORS ou Google Routes; a única ocorrência de api.mapbox.com é um exemplo em comentário em supabase/functions/_shared/safeFetch.ts:10. Não existe edge function de rota, e o snapshot do banco (origin/contexto docs/contexto/supabase/) não tem função de roteirização, só a tabela transportadora_rotas. O package.json:107 tem só maplibre-gl, sem mapbox-gl. O PR 2968937 (#516) removeu os resíduos do token Mapbox, e get-mapbox-token não existe mais em supabase/functions nem em src/. Os documentos continuam prometendo: docs/INVENTARIO_FUNCIONALIDADES.md:77 ('Mapbox | Telemetria, roteirização e visualização de frotas.') e DOCUMENTATION.md:235-250 ('Configuração Mapbox', com supabase.functions.invoke('get-mapbox-token') e mapboxgl). As linhas 226-232 de DOCUMENTATION.md também dão 'Mapbox GL' como biblioteca dos mapas.
- **Falta (2026-11-29)**: Corrigir docs/INVENTARIO_FUNCIONALIDADES.md:77 para dizer que os mapas usam MapLibre e que não há roteirização. Reescrever ou remover a seção 'Configuração Mapbox' de DOCUMENTATION.md:235-250, que cita a edge removida e o mapbox-gl, e trocar 'Mapbox GL' por MapLibre nas linhas 226-232. Implementar roteirização de verdade depende de o dono decidir provedor e custo.
- **Resolução (2026-12-02)**: a documentação parou de prometer Mapbox e roteirização.
  - `docs/INVENTARIO_FUNCIONALIDADES.md`: a linha "Mapbox — Telemetria, roteirização e visualização"
    virou **MapLibre GL** com estilos **gratuitos e sem token** (CARTO/OpenStreetMap e ESRI,
    `src/lib/mapStyles.ts`), e registra explicitamente que **não há roteirização**.
  - `DOCUMENTATION.md`: as 5 linhas que diziam "Mapbox GL" viraram "MapLibre GL", e a seção
    "Configuração Mapbox" virou "Configuração de mapas (MapLibre, sem token)", com exemplo real — a
    anterior mandava chamar a edge `get-mapbox-token`, que **não existe mais**, e usar `mapbox-gl`, que
    não está no `package.json` (só `maplibre-gl@^6.19.0`).
  - Implementar roteirização de verdade depende de o dono escolher provedor e custo.
