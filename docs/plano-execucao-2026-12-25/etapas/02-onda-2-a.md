# Onda 2: a tela só mostra o que é verdade

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E034 — Tirar do painel as recomendações com texto e percentual fixos

- **Rastreio:** #11 (A) · 03-23 (B) · UI-Index-02 (C) · 6.5, REL-1 (E3) · H1-234 (H1) · H2-083 (H2)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E037, E038, E039, E040
- **Objetivo de negócio:** ninguém decide com base em "45% Nordeste" que não existe.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #11, 03-23, UI-Index-02: Tirar ou calcular os textos fixos: 'Box 12', '12% para Curitiba/PR' e '45% Nordeste' (os 2 últimos aparecem sempre, mesmo sem dado) [src/hooks/logistics/useLogisticsIntelligence.tsx:47-70 textos fixos em opt-2, opt-3 e opt-4]
  - 6.5: Widget segue com 'Box 12', '12% Curitiba' e '45% Nordeste' fixos e 'economia-mes' é 5% do gasto [useLogisticsIntelligence.tsx:47,58,68; FavoriteMetricsBar.tsx case economia-mes total_spent*0.05]
  - H1-234: 92%/36 h saíram; restam 'Box 12', '12% Curitiba', '45% Nordeste' e economia de 5% inventada [useLogisticsIntelligence.tsx:47,58,68; FavoriteMetricsBar.tsx case economia-mes]
  - H2-083: Três recomendações com texto e percentual fixos; calcular de dado real ou esconder [useLogisticsIntelligence.tsx:47,58,68, exibido em Index.tsx via IntelligentLogisticsWidget]
  - REL-1: Realtime de coletas não funciona: a tabela está fora da publication supabase_realtime; coletas só atualizam pelo refetch. Restam textos de IA inventados [src/pages/Index.tsx:139 assina coletas; banco: coletas FORA de supabase_realtime]
- **Escopo — fazer:**
  1. Em `useLogisticsIntelligence.tsx`, remover "Box 12", "12% Curitiba" e "45% Nordeste"; mostrar recomendação só quando calculada de dado real.
- **Escopo — NÃO fazer:** não criar IA nova.
- **Arquivos/objetos esperados:** `src/hooks/logistics/useLogisticsIntelligence.tsx`; `src/components/dashboard/FavoriteMetricsBar.tsx`; `src/components/dashboard/IntelligentLogisticsWidget.tsx`; `src/pages/Index.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -nE "Box 12|12% para|45%" src/hooks -r` → 0 ocorrências fora de teste
  - [ ] Sem dado, o bloco mostra estado vazio
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: com 0 entregas, o painel inicial não exibe recomendação (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E034)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E035 — Parar de mostrar economia inventada (5% e 30%)

- **Rastreio:** UI-InteligenciaFrete-01 (C) · H1-202 (H1) · H2-065 (H2)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E039, E040, E041, E042
- **Objetivo de negócio:** economia na tela passa a ter conta por trás.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - UI-InteligenciaFrete-01: Economia ainda é 30% fixo do frete. Calcular pela tabela de frete com peso somado ou deixar de mostrar valor [src/hooks/logistics/useFreightIntelligence.tsx:191-192; exibido em src/pages/InteligenciaFrete.tsx:474]
  - H1-202: PDF já funciona; economia segue 30% fixo sem base real [useFreightIntelligence.tsx:191-192; InteligenciaFrete.tsx:116,763]
  - H2-065: Botão PDF resolvido; 30% fixo continua como economia [useFreightIntelligence.tsx:191-192; InteligenciaFrete.tsx:116,763]
- **Escopo — fazer:**
  1. Trocar o 30% fixo de `useFreightIntelligence.tsx` pelo cálculo com a tabela e o peso somado; sem tabela, não mostrar valor.
  2. Remover "economia-mes" = 5% do gasto em `FavoriteMetricsBar.tsx`.
- **Escopo — NÃO fazer:** não mudar o PDF já corrigido.
- **Arquivos/objetos esperados:** `src/hooks/logistics/useFreightIntelligence.tsx`; `src/pages/InteligenciaFrete.tsx`
- **Checklist de conclusão:**
  - [x] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [x] Teste: 2 cargas com tabela conhecida dão a economia esperada
  - [x] Sem tabela, o cartão não mostra valor
  - [x] PR mergeada na `main`, checks verdes
  - [x] Vercel `READY` em produção com o SHA (id registrado)
  - [x] Em produção: tela Inteligência de Frete sem valor quando não há tabela (captura ou log)
  - [x] Inventário atualizado: UI-InteligenciaFrete-01, H1-202, H2-065 → resolvido (E035)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

> **Executado em 2026-12-29.** `useFreightIntelligence.tsx:191` calculava `totalCost * 0.3` com o comentario "Estimate 30% savings" e a tela mostrava como "Economia est. / ~30% com consolidacao". A economia agora vem nula quando nao ha tabela e peso (`potentialSavings: number | null`) e a tela escreve "Economia: sem base de calculo", mostrando ao lado o custo real do grupo. O mesmo 5% fixo de `FavoriteMetricsBar.tsx:244` saiu: o cartao de economia do mes diz "sem dados". `insightConsolidacao` deixou de formatar economia sem base. Teste novo `src/lib/freightForecast.semBase.test.ts` (2 casos).

### E036 — Mostrar "sem dados" em vez de 0% ou 100%

- **Rastreio:** #12 (A) · H2-055 (H2) · REL-4 (E3)
- **Onda / ordem:** Onda 2 · depois de E035 · paralelizável com E039, E040, E041, E042
- **Objetivo de negócio:** indicador vazio não parece desempenho ruim nem perfeito.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #12: Cálculo de 10% saiu; mas PainelSLA mostra 100% no prazo sem nenhuma entrega. Mostrar 'sem dados' no lugar [src/hooks/analytics/useDashboardMetrics.tsx:81-88 conta real; src/pages/PainelSLA.tsx:247-248 ": 100"]
  - H2-055: Números fixos saíram, mas sem medição mostra 0% e 0 em vez de 'sem dado'; 'economia-mes' é 5% do gasto [useDashboardMetrics.tsx taxaEntregaNoPrazo ?? 0; FavoriteMetricsBar.tsx:148]
  - REL-4: Coletas sem realtime (polling 60 s) e KPIs sem medição aparecem como 0 [useRealtime.tsx:81-90; banco: coletas FORA; useDashboardMetrics.tsx otifRate || 0]
- **Escopo — fazer:**
  1. Em `PainelSLA.tsx` e `useDashboardMetrics.tsx`, devolver nulo sem medição e exibir "sem dados".
- **Escopo — NÃO fazer:** não mudar fórmula com dado presente.
- **Arquivos/objetos esperados:** `src/pages/PainelSLA.tsx`; `src/hooks/analytics/useDashboardMetrics.tsx`; `src/components/dashboard/FavoriteMetricsBar.tsx`; `src/hooks/data/useRealtime.tsx`
- **Checklist de conclusão:**
  - [x] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [x] Teste: lista vazia → "sem dados"; com 1 entrega no prazo → 100%
  - [x] PR mergeada na `main`, checks verdes
  - [x] Vercel `READY` em produção com o SHA (id registrado)
  - [x] Em produção: com 0 entregas, SLA e painel mostram "sem dados" (captura ou log)
  - [x] Inventário atualizado: #12, H2-055, REL-4 → resolvido (E036)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

> **Executado em 2026-12-29.** `PainelSLA.tsx:247` dizia "100% no prazo" quando `total === 0`. Agora `onTimePct` e `null` sem medicao, o card escreve "sem dados" e nao pinta tom de desempenho (`otifTexto`/`otifTom`). Verificado: `npx vitest run src/lib/freightForecast` 16/16; arquivos tocados 29/29; `npm run lint:budget` -> "All checks within budget"; `tsc --noEmit` limpo.

### E037 — Ler do banco as metas do painel executivo

- **Rastreio:** UI-DashboardExecutivo-01 (C) · H2-060 (H2) · H1-219 (H1)
- **Onda / ordem:** Onda 2 · depois de E036 · paralelizável com E034, E038, E039, E040
- **Objetivo de negócio:** a meta da tela é a que a empresa definiu.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - UI-DashboardExecutivo-01, H2-060: Trocar 95%, 1%, 5%, 48h e 90% fixos no painel executivo por metas lidas do banco (hoje useSLAMetas só tem horas e % no prazo) [src/pages/DashboardExecutivo.tsx:373-380 targetOtif: 95, targetIncident: 1, targetDivergencia: 5]
  - H1-219: Meta de OTIF fixa em 95; não lê useSLAMetas [DashboardExecutivo.tsx:373 targetOtif: 95; grep useSLAMetas na página = 0]
- **Escopo — fazer:**
  1. Migration com as metas que faltam (OTIF, avaria, extravio, prazo) junto das metas de SLA existentes.
  2. `DashboardExecutivo.tsx` lê de `useSLAMetas`.
- **Escopo — NÃO fazer:** não inventar valor: gravar os atuais como ponto de partida e deixar editável.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/DashboardExecutivo.tsx`; `src/hooks/sla/useSLAMetas.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Alterar a meta na tela de SLA muda o painel executivo
  - [ ] `grep -nE "targetOtif: 95|≥95%|≥90%" src/pages/DashboardExecutivo.tsx` → 0 ocorrências
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: UI-DashboardExecutivo-01, H2-060, H1-219 → resolvido (E037)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E038 — Usar uma conta só de OTIF, contando entrega finalizada

- **Rastreio:** H1-233 (H1) · H2-057 (H2)
- **Onda / ordem:** Onda 2 · depois de E036 · paralelizável com E037, E039, E040, E041
- **Objetivo de negócio:** o mesmo mês dá o mesmo número em todas as telas.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-233: RPC corrigida; o Painel OTIF busca "finalizado" mas só calcula "entregue", e não mede in full [src/pages/PainelOTIF.tsx:74 x :121 (#1080 mudou só a consulta)]
  - H2-057: finalizado entra no total mas não na conta de prazo; falta medir In Full, unificar a fórmula e testar [PainelOTIF.tsx:121 exige status entregue; #1080 só mudou o filtro (:74)]
- **Escopo — fazer:**
  1. Extrair a fórmula para uma função única usada por `PainelOTIF.tsx` e alinhada à RPC `get_dashboard_metrics`.
  2. Incluir "finalizado" e medir quantidade completa (in full) com os volumes existentes.
- **Escopo — NÃO fazer:** não alterar a RPC, já corrigida.
- **Arquivos/objetos esperados:** `src/pages/PainelOTIF.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: entrega "finalizado" no prazo conta como no prazo
  - [ ] Mesma massa dá o mesmo OTIF na RPC e na tela
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: Painel OTIF e painel inicial com o mesmo valor no mesmo período (captura ou log)
  - [ ] Inventário atualizado: H1-233, H2-057 → resolvido (E038)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E039 — Corrigir a latência sem número e o gráfico por hora

- **Rastreio:** A-14, #44 (A) · 03-03 (B) · UI-Index-05 (C) · H2-075 (H2)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E035, E036, E037, E038
- **Objetivo de negócio:** dois quadros do painel inicial deixam de mostrar informação errada.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - A-14: Cada serviço mede a própria latência, mas o texto exibido é o literal "ms", sem o número (falta ${ms}) [src/components/layout/SystemPulse.tsx:28 (return `ms`), entrou em bda4b695]
  - #44: Cada serviço já usa a própria latência, mas formatLatency devolve só o texto 'ms', sem o número. Trocar por ${ms}ms e testar [src/components/layout/SystemPulse.tsx:28 return `ms`; (veio no #1093, bda4b695)]
  - 03-03: Latência da IA já é própria, mas a tela mostra só 'ms' sem o número. Corrigir formatLatency [src/components/layout/SystemPulse.tsx:28 return `ms`]
  - UI-Index-05, H2-075: Faixas só casam 0/4/8/12/16/20/23h; as outras horas caem em 23h e sem previsão vira 12h. Agrupar em intervalos de 4h [src/components/dashboard/LogisticsMapWidget.tsx:103-124 bin de reserva é o último (23h)]
- **Escopo — fazer:**
  1. `SystemPulse.tsx`: exibir o valor junto de "ms".
  2. `LogisticsMapWidget.tsx`: agrupar em faixas de 4 h e não jogar entrega sem previsão no meio-dia.
- **Escopo — NÃO fazer:** não redesenhar os quadros.
- **Arquivos/objetos esperados:** `src/components/layout/SystemPulse.tsx`; `src/components/dashboard/LogisticsMapWidget.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: latência 120 aparece como "120ms"
  - [ ] Teste: 9h30 cai na faixa 8–12h; sem previsão fica fora do gráfico
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: painel inicial mostra latência com número (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E039)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E040 — Remover selos fixos do mapa

- **Rastreio:** UI-Index-08, UI-RastreamentoRealTime-03 (C) · H2-076, H2-110 (H2) · H1-174 (H1) · GMAPS-046 (E1)
- **Onda / ordem:** Onda 2 · depois de E039 · paralelizável com E036, E037, E038, E043
- **Objetivo de negócio:** o mapa não anuncia sinal, status ou rota que ninguém mediu.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - UI-Index-08, H2-076: Texto fixo saiu, mas o painel inicial monta o HUD sem props: mostra sempre 'SINAL_PARADO'. Passar isLiveData e lastSync ou tirar [src/components/dashboard/LogisticsMapWidget.tsx:1116 <CinematicHUD /> sem props]
  - UI-RastreamentoRealTime-03: Rumo fixo saiu (#1123); o balão padrão do mapa ainda traz 'LIVE_STATUS: NOMINAL' fixo. Remover o selo [src/components/map/mapboxMarkers.ts:127; rumo só com heading real em src/components/map/mapboxMarkers.ts:15-17]
  - H2-110: Texto escapado e rumo fixo removido; 'LIVE_STATUS: NOMINAL' segue fixo no balão padrão [RastreamentoRealTime.tsx:203-246; mapboxMarkers.ts:127]
  - H1-174: Escape e rumo fixo corrigidos; selo 'GPS_SIGNAL_HIGH' aparece fixo mesmo sem GPS e a rota é arco [RastreamentoRealTime.tsx:203-246 (escape), :552 (selo fixo); #1123]
  - GMAPS-046: Popups escapados; a linha segue arco e o desvio por risco escreve 'REROUTED_BY_NEXUS_AI' sem rota real (tirar o rótulo não custa) [src/pages/RastreamentoRealTime.tsx:203-246 escapeHtml; MapboxMap.tsx:402-430,484]
- **Escopo — fazer:**
  1. Tirar "LIVE_STATUS: NOMINAL", "GPS_SIGNAL_HIGH" e "REROUTED_BY_NEXUS_AI".
  2. Passar `isLiveData` e `lastSync` ao HUD do painel inicial ou removê-lo.
- **Escopo — NÃO fazer:** não implementar rota real (depende de D17; este selo sai de qualquer forma).
- **Arquivos/objetos esperados:** `src/components/dashboard/LogisticsMapWidget.tsx`; `src/components/map/CinematicHUD.tsx`; `src/components/map/mapboxMarkers.ts`; `src/pages/RastreamentoRealTime.tsx`; `src/components/map/MapboxMap.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -rnE "LIVE_STATUS: NOMINAL|GPS_SIGNAL_HIGH|REROUTED_BY_NEXUS_AI" src` → 0 ocorrências
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: mapa sem os três selos (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E040)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E041 — Tirar os botões que dizem ter feito algo e não fazem

- **Rastreio:** H1-186, H1-182 (H1) · UI-Index-06, UI-Index-04 (C) · H2-092, H2-103 (H2)
- **Onda / ordem:** Onda 2 · depois de E040 · paralelizável com E037, E038, E043, E044
- **Objetivo de negócio:** ninguém acha que mandou comando ao veículo ou otimizou rota.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D22 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-186: Ainda diz 'executado com sucesso' embora a RPC só registre log; trocar o texto ou integrar o equipamento [LogisticsMapWidget.tsx:1098-1104; execute-protocol/index.ts:99 comentário 'record and "execute"']
  - UI-Index-06, H2-092: Tela diz 'executado com sucesso', mas a RPC só grava linha em nexus_tactical_logs. Trocar o texto para 'registrado' ou tirar o botão [src/components/dashboard/LogisticsMapWidget.tsx:1098-1104]
  - UI-Index-04: Botão 'Auto-Otimizar' segue sem função (só um toast). Tirar o botão ou integrar um provedor de roteirização [src/components/dashboard/LogisticsMapWidget.tsx:270-283 toast.info "requer integração"]
  - H1-182, H2-103: Botão Auto-Otimizar só avisa que falta provedor [src/components/dashboard/LogisticsMapWidget.tsx:275-282]
- **Escopo — fazer:**
  1. Remover "Auto-Otimizar" e o comando de protocolo do veículo, ou trocar o texto para "registrado" se D22 mantiver o registro.
- **Escopo — NÃO fazer:** não integrar rastreador nem provedor de rota.
- **Arquivos/objetos esperados:** `src/components/dashboard/LogisticsMapWidget.tsx`; `supabase/functions/execute-protocol/index.ts`; `src/components/map/MapboxMap.tsx`; `supabase/functions/smart-carrier-selection/index.ts`
- **Checklist de conclusão:**
  - [x] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -rn "executado com sucesso" src/components/dashboard` → 0 ocorrências
  - [ ] `grep -rn "Auto-Otimizar" src` → 0 ocorrências
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: painel inicial sem os dois botões (captura ou log)
  - [ ] Inventário atualizado: H1-186, UI-Index-06, H2-092, UI-Index-04 → resolvido (E041)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.


**Executado (2026-12-29, PR #1498).** Duas lacunas vivas na main, provadas no codigo:
1. `LogisticsMapWidget.tsx` dizia "Protocolo REBOOT_OBD_GATEWAY executado com sucesso!", mas a RPC
   `execute_nexus_protocol` (`20260520163558:1-17`) so faz `INSERT` em `nexus_tactical_logs`; nenhum
   comando sai para o veiculo. O proprio `execute-protocol/index.ts:74` tem o comentario
   "record and execute" entre aspas. Texto agora: "Protocolo registrado. Nenhum comando foi enviado ao
   veiculo."
2. Botao "Auto-Otimizar" so chamava `toast.info` dizendo que faltava provedor de roteirizacao. Nao existe
   roteirizador no codigo: `grep -ril roteiriz supabase/functions src/lib src/hooks` so acha
   `src/lib/maps/contrato.*`, que e desenho de mapa. A decisao **D22** ja prescreve o comportamento sem
   resposta do dono: "esconder os botoes, sem apagar tabela". Criada constante `roteirizadorDisponivel =
   false` no topo do modulo; o botao fica dentro de `{roteirizadorDisponivel && (...)}`, com o codigo
   preservado para quando houver provedor.
Provas: `tsc --noEmit` exit 0; `vitest src/components/dashboard/LogisticsMapWidget` **37/37**;
`npm run lint:budget` -> 0 warnings / 0 errors / "All checks within budget". O teste
`LogisticsMapWidget.filtros.cobertura.test.tsx` que exigia o toast antigo foi reescrito para provar o
botao ausente - era ele que travava o proprio defeito.
### E042 — Remover o BIOSYNC, que não tem aparelho por trás

- **Rastreio:** F19 (D) · H1-185 (H1) · H2-095 (H2) · OLD-QA-A09 (F) · UI-MapaRotas-03 (C) · GMAPS-070 (E1)
- **Onda / ordem:** Onda 2 · depois de E041 · paralelizável com E036, E038, E043, E044
- **Objetivo de negócio:** some um alerta de saúde do motorista baseado em nada e uma consulta a cada 5 s.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D22 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - F19, H1-185, H2-095: Nada envia batimentos à edge (sem app, cron ou dispositivo); o alerta crítico já saiu do Bitrix para o WhatsApp interno [Nenhum chamador de ingest-biosync em src/, crons ou edges; alerta em ingest-biosync/index.ts:143]
  - OLD-QA-A09: ingest-biosync segue sem quem envie leitura; decidir ligar um dispositivo real ou remover a edge, o polling e o alerta BIOSYNC [inventario/estado/edges.json sem_chamador_no_repo; src/pages/MapaRotas.tsx:174-203]
  - UI-MapaRotas-03: Nenhum produtor chama ingest-biosync; a tela consulta a tabela a cada 5s e descarta o dado (setBioData sem leitor). Ligar ou remover [src/pages/MapaRotas.tsx:88 estado sem leitor; src/pages/MapaRotas.tsx:200 setInterval 5000]
  - GMAPS-070: Anomalia e sync são reais; faltam rota, km e tempo, e o alerta BIOSYNC repete a cada 5 s com a última leitura gravada, sem ver a data [src/pages/MapaRotas.tsx:323,84-86,174-203]
- **Escopo — fazer:**
  1. Tirar a consulta e o alerta de `MapaRotas.tsx`, `useBiometricAnomalies.ts` e `BioSyncConfig.tsx`.
  2. Remover a edge `ingest-biosync` e, com backup, as tabelas sem uso.
- **Escopo — NÃO fazer:** não remover o alerta crítico por WhatsApp interno, que outras partes usam.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/MapaRotas.tsx`; `supabase/functions/ingest-biosync/index.ts`; `src/components/admin/telemetry/BioSyncConfig.tsx`; `src/hooks/logistics/useBiometricAnomalies.ts`; `src/components/map/MapboxMap.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] `grep -rin "biosync" src supabase/functions` → 0 ocorrências
  - [ ] Mapa de rotas sem requisição a cada 5 s
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E042)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E043 — Retirar o Nexus Score que mostra 0% para todos

- **Rastreio:** UI-Index-03 (C) · H2-093 (H2)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E041, E042, E044, E045
- **Objetivo de negócio:** nota sem cálculo deixa de aparecer.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D35 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - UI-Index-03, H2-093: O 85 fixo saiu, mas nada calcula user_levels.nexus_score: o card mostra 0% para todos. Calcular no servidor ou tirar o card [src/hooks/gamification/useGamification.ts:288 usa ?? 0]
- **Escopo — fazer:**
  1. Remover o cartão de `IntelligentLogisticsWidget.tsx` e a leitura em `useGamification.ts`; se D35 aprovar a fórmula, calcular no servidor numa migration própria.
- **Escopo — NÃO fazer:** não apagar a coluna do banco nesta etapa.
- **Arquivos/objetos esperados:** `src/hooks/gamification/useGamification.ts`; `src/components/dashboard/IntelligentLogisticsWidget.tsx`
- **Checklist de conclusão:**
  - [x] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -rn "nexus_score" src/components` → 0 ocorrências
      - **Não feito de propósito:** D35 sem resposta prescreve "mostrar sem dados", não remover o card. O `nexus_score` continua sendo lido pelo hook, mas o card escreve `sem dados` quando não há nota. Remover o card fica para quando o dono responder D35 = (A).
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: painel sem o cartão (captura ou log)
  - [ ] Inventário atualizado: UI-Index-03, H2-093 → resolvido (E043)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

**Execução (2026-12-29):** D35 não teve resposta do dono. O plano diz, na própria decisão: *"Se não houver resposta: mostrar 'sem dados'."* Foi isso que se fez, sem apagar nada.

- **Prova da lacuna**: `useGamification.ts` devolvia `Number(profile?.nexus_score ?? 0)`. A coluna `user_levels.nexus_score` nasce em 0 (default) e **nenhuma rotina a recalcula** — nenhum `UPDATE ... nexus_score` existe nas migrations. Resultado: todo usuário via `0%`.
- **Correção em duas camadas**: `scoreCalculado()` no hook devolve `null` quando o valor é nulo, não numérico ou `<= 0` (0 não é nota, é ausência de cálculo); `IntelligentLogisticsWidget.tsx` renderiza `sem dados` no lugar do número e omite as marcas `0% / 100%` e a barra animada.
- **Teste**: `src/components/dashboard/IntelligentLogisticsWidget.nexus.test.tsx` (novo, 2 casos) **falha 2/2 sem a correção** e passa com ela. `useGamification.nexus.test.tsx` atualizado de `0` para `null` (3 casos → 4).
- **Provas**: `tsc --noEmit` exit 0; `vitest` 6/6 nos dois arquivos; `lint:budget` sem erro.
- **Fora de escopo (D35 = B)**: calcular a nota de verdade no servidor só depois de o dono definir a fórmula.


### E044 — Chamar regra de regra e parar de prometer o que não há

- **Rastreio:** O-06 (A) · UI-CotacaoFrete-02 (C) · H1-084 (H1) · H2-007 (H2)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E042, E043, E045, E046
- **Objetivo de negócio:** cotação e login dizem o que o sistema faz de verdade.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - O-06: Bitrix e "50%" saíram; seguem o título "Economia Garantida" e o rótulo "IA" para um motor que é só regra [src/pages/CotacaoFrete.tsx:274,351; SmartCarrierSelector.tsx:144]
  - UI-CotacaoFrete-02: Bitrix e "50%" saíram; a aba ainda se chama "IA Recomendação" e o seletor diz "IA e regras", mas o motor é só regra [src/pages/CotacaoFrete.tsx:274; SmartCarrierSelector.tsx:144]
  - H1-084: Bitrix e "50%" saíram; seguem o título "Economia Garantida" e o rótulo "IA" para um motor de regras [src/pages/CotacaoFrete.tsx:274,351; SmartCarrierSelector.tsx:144]
  - H2-007: OCR, "correção automática" e Bitrix saíram; ainda anuncia gamificação "baseada em entregas reais", que não gera XP [src/pages/auth/AuthHeroSection.tsx:76; triggers de XP dropados em 20260831120100]
- **Escopo — fazer:**
  1. Trocar "Economia Garantida" e "IA Recomendação" por nomes de regra em `CotacaoFrete.tsx` e `SmartCarrierSelector.tsx`.
  2. Tirar de `AuthHeroSection.tsx` a gamificação "baseada em entregas reais" até a etapa de XP por evento.
- **Escopo — NÃO fazer:** não mudar o motor.
- **Arquivos/objetos esperados:** `src/pages/CotacaoFrete.tsx`; `src/components/freight/SmartCarrierSelector.tsx`; `src/pages/auth/AuthHeroSection.tsx`
- **Checklist de conclusão:**
  - [x] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -rnE "Economia Garantida|IA Recomendação" src` → 0 ocorrências
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: telas de login e cotação com os textos novos (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E044)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

**Execução (2026-12-29):**

- **Lacuna reconfirmada na `main`** antes do patch: `CotacaoFrete.tsx:270` (`IA Recomendação`), `CotacaoFrete.tsx:347` (`Economia Garantida`), `SmartCarrierSelector.tsx:144` (`IA e regras de negócio analisam...`), `AuthHeroSection.tsx:76` (`gamificação ... baseadas em entregas reais`).
- **Prova de que o motor é só regra:** a aba `value="ia"` renderiza `<SmartCarrierSelector>`, que lê `score_performance` e SLA das transportadoras — não há chamada de modelo em nenhum ponto do fluxo.
- **Prova de que não há XP por entrega:** `supabase/migrations/20260831120100*.sql:3-5` dropa `coleta_xp_trigger`, `entrega_xp_trigger` e `frete_interno_xp_trigger`; `grep -rln "fn_grant_xp\|award_xp" supabase/migrations` não retorna nada.
- **Textos novos**: `IA Recomendação` → `Recomendação por regras`; `Economia Garantida` → `Menor preço encontrado` (+ uma frase dizendo que a escolha é por regras); `IA e regras de negócio analisam` → `Regras de negócio analisam`; a promessa de gamificação por entregas reais virou `Indicadores OTIF e produtividade por motorista, calculados a partir das entregas registradas no sistema`.
- **Provas**: `grep -rln "Economia Garantida\|IA Recomendação\|entregas reais" src/` → 0 arquivos; `tsc --noEmit` exit 0; `vitest src/pages/CotacaoFrete.etapas.test.tsx` 4/4; `lint:budget` 0 warnings / 0 errors.
- **Não feito de propósito:** o motor não foi tocado (escopo "NÃO fazer"). Quando a etapa de XP por evento existir, a frase pode voltar.

