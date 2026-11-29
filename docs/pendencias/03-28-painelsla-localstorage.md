# 3.28 — PainelSLA metas em localStorage

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que é falso**: src/pages/PainelSLA.tsx:68,237 metas de SLA persistem só em localStorage.
- **Estado real**: NÃO VERIFICADO ainda (na Fase 1, conferir no código antes de executar).
- **Camadas**: a definir na verificação.
- **Aceite**: a definir na verificação.
- **Status**: RESOLVIDO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por leitura direta: src/pages/PainelSLA.tsx:18 importa useSLAMetas, :96 const { metas, saveMetas, isSaving } = useSLAMetas(). src/hooks/sla/useSLAMetas.ts:30-36 faz SELECT em public.user_panel_preferences, :85-98 faz UPDATE. localStorage (chave sla-panel-metas) só é lido uma vez para migrar (:41) e removido depois (:64). Tabela existe em produção: git show origin/contexto:docs/contexto/supabase/tables/public/user_panel_preferences.md lista colunas sla_critico_horas/sla_alto_horas/sla_medio_horas/sla_meta_on_time_pct, UNIQUE(user_id), 3 policies RLS auth.uid()=user_id. git log --oneline 99ca866..HEAD -- src/hooks/sla/useSLAMetas.ts src/pages/PainelSLA.tsx confirma commit c565d8c (PR #248, 03-28). docs/qa/05-PROGRESSO.md:303,415 confirma migration 20261121153649 aplicada em produção na etapa 222 (run 45382402621), A-04 fechado. Resíduo confirmado: PainelSLA.tsx:242 chama saveMetas(draftMetas) (mutate assíncrono, não aguardado) e :244 dispara toast.success incondicional; PainelSLA.tsx:96 não desestrutura saveError do hook, então uma falha no UPDATE não é mostrada ao usuário.
