# 1.1 — Hooks *Real documentados e inexistentes

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Documentados como prontos (INVENTARIO), inexistem: useAnalyticsReal, useDashboardMetricsReal, useSLAMetricsReal, useLogisticsCostsReal, useGamificationReal, useLalamoveTrackingReal, useBitrix24Real, useN8nReal, useEntregasReal, useColetasReal, useTransportadorasReal.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (doc 2026-12-02) — todo documento que prometia hook `Real` foi corrigido
- **Evidência (2026-11-29)**: Código: grep -rlw dos 11 nomes (useAnalyticsReal, useDashboardMetricsReal, useSLAMetricsReal, useLogisticsCostsReal, useGamificationReal, useLalamoveTrackingReal, useBitrix24Real, useN8nReal, useEntregasReal, useColetasReal, useTransportadorasReal) em src/ e supabase/functions/ dá 0 arquivos para cada um em main@2850362. Doc corrigido: docs/MELHORIAS.md:20-36 (tabela reescrita, 'Corrigido 2026-11-23') e o banner :55-62, ambos do PR #330 (672bf2d). Doc que ainda promete: docs/MIGRATION-GUIDE.md:13-19 (tabela Mock→Real) e :58 (import { useAnalyticsReal as useAnalytics }); docs/INVENTARIO_FUNCIONALIDADES.md:106,110,112 ('✅ Produção' com useDashboardMetricsReal/useLogisticsCostsReal/useGamificationReal); docs/MELHORIAS.md:11 ('Hooks Real (Produção) 15+ 100%'), :79-90 (árvore) e :167 ('[x] Hooks Real com Supabase'); docs/agentes/regras-dominio.md:50-53 ainda manda conferir 'se a tela está consumindo o hook Real'. MIGRATION-GUIDE e INVENTARIO só têm o banner genérico do PR #210 (08d5a13, linha 3). Achado novo: a própria correção em MELHORIAS.md:33 aponta src/hooks/gamification/useGamification.tsx, mas o arquivo real é useGamification.ts (ls src/hooks/gamification/).
- **Falta (2026-11-29)**: Corrigir docs/agentes/regras-dominio.md:50-53 (é uma regra ativa e aponta para um hook que não existe), docs/MIGRATION-GUIDE.md:13-19 e :56-58, docs/INVENTARIO_FUNCIONALIDADES.md:106,110,112, docs/MELHORIAS.md:11,79-90,167, e trocar a extensão em MELHORIAS.md:33 de .tsx para .ts. Quem mexer em docs/agentes/ precisa rodar node scripts/ci/check-claude-md-integrity.mjs.

## Execução (2026-12-02) — RESOLVIDO (lado do documento)

Os hooks `Real` nunca existiram; o que existia era documentação prometendo-os. Corrigido em todos os
pontos que a ficha listava:

| Arquivo                                              | O que dizia                                                                                            | O que diz agora                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `docs/agentes/regras-dominio.md` (seção Gamificação) | "confira se a tela está consumindo o hook `Real`" — regra **ativa** mandando procurar o que não existe | diz que não há sufixo `Real` e aponta os hooks reais por domínio |
| `docs/MIGRATION-GUIDE.md`                            | tabela de 7 pares mock→`Real` + exemplo `import { useAnalyticsReal as useAnalytics }`                  | tabela "nome citado → hook que existe" e o import correto        |
| `docs/INVENTARIO_FUNCIONALIDADES.md`                 | `useDashboardMetricsReal`, `useLogisticsCostsReal`, `useGamificationReal`                              | nome real + "**não existe** `...Real`"                           |
| `docs/MELHORIAS.md`                                  | 11 hooks `Real` numa árvore "completa"                                                                 | reescrito: números medidos e os hooks que existem                |

Medição: `find src -name "*Real*"` → vazio (2026-12-02).
