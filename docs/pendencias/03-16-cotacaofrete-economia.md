# 3.16 — CotacaoFrete 'Economia Garantida' fixa

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que era falso**: `src/pages/CotacaoFrete.tsx:231-256` card 'Economia Garantida' com `R$ 12.450,00` / `- R$ 3.120,00` fixos.
- **Resolução**: useMemo `quotationStats` derivado de `flow.quotationResults` (melhor, média e economia reais); card usa `formatCurrency`; sem resultado → estado honesto ("Faça uma cotação para ver a economia possível").
- **Evidência**: PR #239 (`73b5d8cc`) — CI 100% verde e deploy de produção "Deployment has completed".
- **Status**: CONCLUÍDO

## Execução (2026-12-10) — a vitrine ao lado do número real continuava inventada

A re-auditoria de 2026-12-05 achou que o PR #239 trocou o número fixo por `quotationStats` real, mas deixou
o parágrafo de abertura do mesmo card (`CotacaoFrete.tsx:266-270`, hoje `:285-288`) inalterado: "Nossa IA
compara automaticamente tabelas e histórico do Bitrix24 para encontrar discrepâncias de até 50%." Nenhuma
parte disso existe — `quotationStats` (linha 80) só calcula mínimo/média sobre `flow.quotationResults`
(as cotações desta consulta, entre transportadoras), sem IA, sem consulta ao histórico do Bitrix24
(`grep -rn "bitrix" src/components/freight/SmartCarrierSelector.tsx` = vazio) e sem o número "50%" vindo
de lugar nenhum.

**Feito:** o parágrafo passou a descrever o que o card faz de verdade: "Comparamos o preço de todas as
transportadoras cotadas para este envio e mostramos o menor valor encontrado." O resto do card (média,
menor preço, economia em R$) já era real desde o PR #239 — não foi tocado.

**Verificado**: `npx tsc --noEmit` e `npx eslint src/pages/CotacaoFrete.tsx` limpos; nenhum teste
referenciava o texto antigo.

**Status**: RESOLVIDO (2026-12-10).
