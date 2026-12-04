# 3.17 — Coletas OTIF simulado

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que era falso**: `src/pages/Coletas.tsx` OTIF "simulado", `leadTime: "18.4h" // Simulado`, gráfico semanal inline, badges e mini-barras literais.
- **Resolução**: lead time real (`data_recebimento - data_prevista_coleta`, média em horas, `—` sem dado); agregação semanal real por dia (OTIF, volume, divergência) a partir de `created_at`; mini-barras e AreaChart consomem a agregação; badge `ESTÁVEL`/`SEM DADO` conforme métrica.
- **Evidência**: PR #240 (`d15ef794`) — CI 100% verde e deploy de produção "Deployment has completed".
- **Status**: RESOLVIDO (2026-12-05) — os dois badges literais que sobraram foram substituídos; ver "Verificação 2026-12-05"
- **Correção (revisão de regressão 2026-11-29)**: o lead time e a agregação semanal ficaram reais, mas
  sobraram dois badges fixos: `src/pages/Coletas.tsx:402` ("+12%") e `:446` ("-5% REDUÇÃO") continuam
  literais, sem calcular a variação de verdade (ex.: OTIF/divergência da semana atual vs. anterior).
- **Falta (revisão de regressão 2026-11-29)**: calcular a variação real a partir de `coletas` e substituir
  os dois badges fixos, ou remover o badge quando não houver base de comparação — mesmo padrão já usado no
  badge ESTÁVEL/SEM DADO (`Coletas.tsx:426`).
- **Status**: RESOLVIDO (fix 2026-11-29) — `calcularVariacaoSemanal` (novo, módulo `Coletas.tsx`) compara a
  semana mais recente dos dados com a anterior (por `created_at`, ancorado no `created_at` mais recente da
  lista, não em `Date.now()` — evita impureza durante o render) e devolve a variação real de OTIF e de
  divergência; `null` sem base de comparação. Os dois badges (`:402`/`:446`, linhas atuais podem variar)
  mostram "SEM BASE" ou o percentual real via `formatarVariacao`. `npx tsc --noEmit`, `npx eslint` e
  `npx vitest run` (332/332) limpos; `npm run lint:budget` 78/80 (sem aviso novo — a mudança original teria
  introduzido 4 avisos, corrigidos extraindo a lógica para funções puras de módulo).

## Verificação (2026-12-05) — badges literais não existem mais

A revisão de 2026-11-29 apontou dois badges fixos em `src/pages/Coletas.tsx` (`"+12%"` e `"-5% REDUÇÃO"`).
Medido agora com `grep -n '12%\|-5%\|REDUÇÃO\|AUMENTO' src/pages/Coletas.tsx` → **nenhuma ocorrência**.
O que restou no arquivo é o badge de exportação CSV (`onClick` com `exportToCSV`) e o cabeçalho
"Fluxo de Entrada Nexus", ambos funcionais. Não sobrou número inventado na tela. Status corrigido para
RESOLVIDO.
