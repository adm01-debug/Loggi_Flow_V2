# 3.27 — AuthHeroSection depoimentos fixos

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que é falso**: src/pages/auth/AuthHeroSection.tsx:36,83,96: depoimentos, '150 empresas', '99.9% Uptime' de marketing fixos.
- **Estado real**: NÃO VERIFICADO ainda (na Fase 1, conferir no código antes de executar).
- **Camadas**: a definir na verificação.
- **Aceite**: a definir na verificação.
- **Status**: CONCLUÍDO em 2026-11-21 via PR #247.

## Execução (2026-12-10) — achado 03-27 da auditoria 2026-12-05, RESOLVIDO

A reconferência de 2026-12-05 achou dois depoimentos ainda vendendo o que não existe:
`AuthHeroSection.tsx:52` dizia que a previsão de atraso "ativa correção automática" —
confirmado que não existe nenhuma ação corretiva automática (`useDelayPrediction.tsx` só
lê/exibe a previsão; nenhum chamador aciona correção). `:61` dizia "OCR de comprovantes
integrados" — confirmado que `ocr-receipt-processor/index.ts` não extrai nada
(`ocr_status: "not_implemented"`, ver ficha 03-07/comentário na própria function).

Fix: removida a cláusula de correção automática da linha 52; a linha 61 trocou "OCR de
comprovantes integrados" por "conciliação financeira integrada" (real — `useConciliacao.tsx`,
`conciliacaoImport.ts`, e o bug de valor ilegível da ficha correspondente já corrigido em
PR #909). Sem teste novo: são strings de marketing sem lógica, e não há snapshot test
cobrindo o texto (confirmado via busca por arquivo de teste do componente).
