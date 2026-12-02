# 5.8 — Mapbox/mapas parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: PARCIAL — docs corrigidos (2026-12-02); confirmar no painel que get-mapbox-token saiu de produção segue com o dono
- **Evidência (2026-11-29)**: Confirmado: `ls supabase/functions/` não lista get-mapbox-token (removida). package.json:107 só tem `maplibre-gl`, sem `mapbox-gl`. src/lib/mapStyles.ts:1-40 usa estilos CARTO/ESRI sem token, com comentário explícito sobre a revogação do token Mapbox herdado do Lovable. docs/agentes/integracoes.md:64 já diz 'o token Mapbox foi revogado e get-mapbox-token removida (etapa 295/S-08)'. Ainda desatualizados, confirmado por grep: DOCUMENTATION.md:239,242-246 ensina `supabase.functions.invoke('get-mapbox-token')` + `mapboxgl`/`mapbox://styles`; DOCUMENTATION.md:651 lista dependência `mapbox-gl ^3.17.0` (não existe no package.json); DOCUMENTATION.md:750 e docs/INTEGRACAO_CONFIG.md:52,57,70,79,162,182 pedem MAPBOX_ACCESS_TOKEN e citam get-mapbox-token. Roteirização/Directions: `grep -rn directions src/ supabase/functions/` só retorna `micro-interactions.tsx` (animação de UI, nada a ver com mapas) — confirma ausência total, coerente com docs/pendencias/01-16 e com a linha 1.16 do audit original ('Mapbox foi trocado por MapLibre #180', sem Directions).
- **Falta (2026-11-29)**: 1) Corrigir DOCUMENTATION.md:235-250,651,749-750 e docs/INTEGRACAO_CONFIG.md:40-70,162,182 para MapLibre + estilos sem token, removendo get-mapbox-token e MAPBOX_ACCESS_TOKEN. 2) Confirmar (decisão do dono / painel) que get-mapbox-token não está mais publicada em produção. 3) Roteirização segue aberta na ficha 01-16.

## Execução (2026-12-02) — item 1 RESOLVIDO

`docs/INTEGRACAO_CONFIG.md` e `DOCUMENTATION.md` não prometem mais Mapbox: a seção de configuração
virou um aviso de "não configure", `MAPBOX_ACCESS_TOKEN` saiu da tabela de variáveis, do checklist e do
bloco `.env`, e o troubleshooting de mapa passou a apontar CSP e estilo (MapLibre), não token.

**Falta (do dono)**: item 2 — confirmar no painel do Supabase que `get-mapbox-token` não está mais
publicada em produção (a função não existe no repo; o que não dá para ver daqui é se sobrou um deploy
antigo). Item 3 (roteirização) segue na ficha 01-16.
