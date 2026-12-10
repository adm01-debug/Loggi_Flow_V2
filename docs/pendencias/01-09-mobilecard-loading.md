# 1.9 — MobileCardView e LoadingStates

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Componentes citados como 5.1 e 5.4; inexistentes.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Conferido em main @ 2850362: grep -rn 'MobileCardView\|LoadingStates' src/ não retorna nada. Em src/components/common/ existem só ResponsiveTable.tsx e LoadingSpinner.tsx, com outra API. O documento continua marcando os dois como entregues: docs/PLANO_MELHORIAS_2026.md:53 ('✅ 5.1 Mobile Responsiveness — Tabelas (`MobileCardView`)') e :62 ('✅ 5.4 ... (`LoadingStates` com spinners, progress bars, skeletons)'). O aviso genérico em :3 (PR #210, 08d5a13) não corrige esses dois itens. git log 99ca866..HEAD -- docs/PLANO_MELHORIAS_2026.md mostra só #210 e #330 (672bf2d), e nenhum dos dois mexe nas linhas 53 ou 62.
- **Falta (2026-11-29)**: Escolher um caminho: (a) criar MobileCardView e LoadingStates e usá-los nas telas; ou (b) corrigir docs/PLANO_MELHORIAS_2026.md:53 e :62 para apontar ResponsiveTable e LoadingSpinner, ou tirar o ✅.
- **Decisão (2026-12-02)**: caminho (b) da ficha. `MobileCardView` e `LoadingStates` nunca existiram;
  o que existe e cobre a mesma necessidade é `ResponsiveTable` (tabela que vira cartão no celular) e
  `LoadingSpinner`/`GlobalLoadingBar` mais os `Skeleton` do shadcn. `docs/PLANO_MELHORIAS_2026.md`
  (itens 5.1 e 5.4) passou a citar os componentes reais e a dizer explicitamente que os dois nomes
  antigos não existem. Criar componentes novos com esses nomes seria duplicar o que já funciona.

## Verificação (2026-12-10) — achado da auditoria 2026-12-05 já resolvido por outro agente

A re-auditoria de 2026-12-05 media `ResponsiveTable` como "só exportado em `components/common/index.ts`,
sem uso" — ou seja, a decisão de 2026-12-02 ainda não tinha sido aplicada às telas naquela data. Isso foi
corrigido **depois** da auditoria: os commits `d62a8a54` ("tabela vira cartao no celular, lote 3") e
`cb3d4b51` ("puxar a lista para atualizar no celular"), ambos de **2026-12-07**, já wireram `ResponsiveTable`
em 13 páginas (`Lixeira`, `ConciliacaoAutomatica`, `LogisticaReversa`, `PainelOTIF`, `ExportacaoDados`,
`CentralRastreamento`, `GerenciamentoUsuarios`, `DashboardCotacoes` e outras). Confirmado agora: nenhuma
página que importa a tabela crua do shadcn (`@/components/ui/table`) deixou de também usar
`ResponsiveTable`; `npx vitest run src/components/common/ResponsiveTable.test.tsx` → 9/9 passando.

Nenhum código foi alterado nesta verificação — só a confirmação de que o trabalho de outro agente
(2026-12-07) já fechou o que a auditoria tinha achado aberto em 2026-12-05.

**Status**: RESOLVIDO (confirmado em 2026-12-10).
