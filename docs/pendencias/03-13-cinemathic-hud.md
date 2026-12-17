# 3.13 — CinematicHUD telemetria fixa

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que era falso**: `src/components/map/CinematicHUD.tsx` telemetria e coordenadas fixas (SAT_LOCK: 14_FIXED, HDOP: 0.82, Grid_Reference_X_245).
- **Resolução**: commit `84f200d7` (PR #228) removeu a telemetria e as coordenadas fixas; HUD agora exibe apenas estados honestos (GPS_ATIVO/RESTORED, SINAL_OK ou horário do último sync) sem números inventados.
- **Evidência**: PR #228 mergeada (`84f200d7`); deploy em produção confirmado.
- **Status**: CONCLUÍDO

## Execução (2026-12-10) — achado da auditoria 2026-12-05, RESOLVIDO

A reauditoria de 2026-12-05 encontrou uma regressão: `src/pages/MapaRotas.tsx:79` tinha
`const [lastSync] = useState<Date>(new Date())` — congelado no instante da montagem, nunca atualiza — e
`:80` tinha `const [isLiveData] = useState<boolean>(true)` — sempre `true`, mesmo com o slider de
"Temporal_Shift" voltado no tempo. O HUD (`CinematicHUD.tsx`) então sempre mostrava "GPS_ATIVO"/"SINAL_OK"
e nunca o horário real do último sync.

Fix: `lastSync` passou a vir de `deliveryRoutes.dataUpdatedAt` (timestamp real do React Query de quando os
dados de rota foram buscados pela última vez); `isLiveData` passou a ser `timeTravelValue === 100` (o
próprio valor do slider que já existia — ninguém precisa de estado novo, já que "live" sempre significou
"slider no 100%"). Nenhuma funcionalidade nova inventada, só os dois valores passaram a refletir o estado
real em vez de ficarem congelados.

**Verificado**: `npx tsc --noEmit` 0 erros; `npx eslint src/pages/MapaRotas.tsx` 0 erros/warnings; sem
teste existente para este arquivo.
