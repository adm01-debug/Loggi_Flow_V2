# 1.24 — Diagramas ER/C4 e supabase.tf

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: docs/infra/supabase.tf inexistente; ER_DIAGRAM.md parcial.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Conferido por mim. git log 99ca866..HEAD não mostra nenhum commit em docs/ER_DIAGRAM.md, docs/ARCHITECTURE_C4.md ou docs/infra/. docs/ER_DIAGRAM.md:56-57 ainda traz 'jsonb old_record' e 'jsonb new_record', enquanto o banco real tem old_data e new_data (origin/contexto:docs/contexto/supabase/tables/public/audit_logs.md:24-25, com índices GIN em :49-50). docs/ARCHITECTURE_C4.md:8 diz 'Supabase[Lovable Cloud / Supabase]' e :33 diz 'subgraph Backend [Lovable Cloud]'. docs/infra/supabase.tf:18-20 continua com 'resource "lovable_project" "logiflow"' e var.lovable_project_id. Nenhum arquivo em .github/workflows cita supabase.tf ou terraform.
- **Falta (2026-11-29)**: 1) Corrigir docs/ER_DIAGRAM.md:56-57 para old_data e new_data, ou apontar origin/contexto docs/contexto/supabase/relationships.md como fonte do ER. 2) Atualizar docs/ARCHITECTURE_C4.md:8,33 para Supabase Cloud jvfhclubfpxrtrrazrgr com Vercel. 3) Apagar docs/infra/supabase.tf ou marcá-lo como ilustrativo, já que não é IaC aplicada.
- **Achados extras (sweep de documentação 2026-11-29)**: `docs/ER_DIAGRAM.md:41` tem `string codigo_rastreio` no bloco `ENTREGAS` — a coluna real é `codigo_rastreamento` (`origin/contexto:docs/contexto/supabase/tables/public/entregas.md`, coluna #13); as demais colunas do bloco existem de fato. `docs/ARCHITECTURE_C4.md:52-54` (diagrama de componentes, nível 3) afirma existir `UI_Entregas[Page: Entregas]`, `Hook_Entregas[useEntregas]` e `Service_Entregas[Entregas Service]` — nenhum dos três existe com esse nome (`grep -ri` vazio em `src/`); a página real é `KanbanEntregas.tsx` (rota `/kanban-entregas`, `App.tsx:157`), não há hook `useEntregas` nem serviço `EntregasService` (o único serviço de logística é `src/services/api/logisticsService.ts`).
- **Falta extra (2026-11-29)**: `ER_DIAGRAM.md:41` já corrigido nesta revisão (`codigo_rastreamento`).
  Falta ainda: `ARCHITECTURE_C4.md:52-54` — trocar os três nomes fictícios pelos componentes/hooks reais
  (não há um único "Entregas Service" nem um hook `useEntregas"; a lógica está em `KanbanEntregas.tsx` +
  vários hooks de domínio), ou marcar o nível 3 do diagrama como exemplo ilustrativo de padrão, não
  mapeamento literal — decisão de estilo de documentação, deixada para o dono.
- **Resolução (2026-12-02)**: os 3 itens da ficha.
  1. `docs/ER_DIAGRAM.md`: `audit_logs` passou a listar `old_data`/`new_data`, os nomes reais do banco
     (`origin/contexto:docs/contexto/supabase/tables/public/audit_logs.md`), em vez de
     `old_record`/`new_record`.
  2. `docs/ARCHITECTURE_C4.md`: o nó e o subgraph deixaram de dizer "Lovable Cloud" e apontam
     **Supabase Cloud `jvfhclubfpxrtrrazrgr`** + Vercel `loggi-flow-v2`.
  3. `docs/infra/supabase.tf`: marcado no topo como **ILUSTRATIVO, não aplicado** — nenhum workflow cita
     terraform, o recurso `lovable_project` não corresponde a nada, e a fonte de verdade do banco é o
     snapshot em `origin/contexto:docs/contexto/supabase/`. Não foi apagado para não perder o esboço.

## Execução (2026-12-10) — achado da auditoria 2026-12-05, resíduo do "Achados extras" de 2026-11-29

A resolução de 2026-12-02 cobriu os 3 itens originais da ficha, mas não o "achado extra" do mesmo
sweep: `ARCHITECTURE_C4.md:52-54` (nível 3, diagrama de componentes) continuava com `UI_Entregas[Page:
Entregas]`, `Hook_Entregas[useEntregas]` e `Service_Entregas[Entregas Service]` — nenhum dos três
existe (`grep -rln useEntregas src/` vazio; a página real é `src/pages/KanbanEntregas.tsx`).

- **Fix**: o diagrama agora mostra `Page: KanbanEntregas` → `useQuery/useMutation (TanStack Query)` →
  `Cliente Supabase` → RLS → tabela, que é o fluxo real (sem hook nem service dedicados por feature;
  `KanbanEntregas.tsx` chama o cliente Supabase direto via TanStack Query).
- **Status**: RESOLVIDO (2026-12-10)
