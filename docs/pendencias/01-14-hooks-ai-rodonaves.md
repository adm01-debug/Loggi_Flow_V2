# 1.14 — Hooks useAIAssistant/useRodonaves/useShipping

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Documentados; inexistentes ou sem o nome documentado.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: find src não acha useAIAssistant, useShipping nem useRodonaves sem sufixo; só existem src/hooks/logistics/useRodonavesTracking.tsx e useRodonavesWebhook.tsx. grep -rn em src/ não encontra nenhum uso dos três nomes. docs/INVENTARIO_FUNCIONALIDADES.md continua listando os três como '✅ Produção': linha 107 (`KanbanEntregas.tsx`, `useShipping`), linha 109 (`CotacaoFrete.tsx`, `useRodonaves`) e linha 111 (`AIAssistant.tsx`, `useAIAssistant`). Dois commits do intervalo 99ca866..HEAD mexeram nesse arquivo. O 08d5a13 (#210) só incluiu o aviso genérico da linha 3. O 672bf2d (#330), dos 'hooks fantasma', não alterou o INVENTARIO: `git show --stat` dele lista só PLANO_MELHORIAS_2026.md e outros arquivos.
- **Falta (2026-11-29)**: Corrigir docs/INVENTARIO_FUNCIONALIDADES.md:107, 109 e 111 com os nomes reais: useQuery local em KanbanEntregas, useQuotationFlow/useRodonavesTracking em CotacaoFrete e fetch direto em AIAssistant. A outra opção é marcar os três hooks como inexistentes.
