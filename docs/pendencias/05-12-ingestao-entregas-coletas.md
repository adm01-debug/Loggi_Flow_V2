# 5.12 — Ingestão de entregas/coletas parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: ABERTO — nenhuma edge function faz `insert`/`upsert` em `entregas` ou `coletas`: as 10
  que tocam essas tabelas (`carrier-webhook-receiver`, `lalamove-webhook`, `rodonaves-webhook`,
  `rodonaves-api`, `predict-delays`, `smart-carrier-selection`, `nexus-auto-healing`, `scheduled-reports`,
  `whatsapp-notification`, `ai-logistics-assistant`) só leem/atualizam (confirmado linha a linha: todo
  `.from("entregas"|"coletas")` é seguido de `.select`/`.update`, nunca `.insert`). Nenhuma function SQL do
  banco ao vivo (varredura de `origin/contexto:docs/contexto/supabase/functions/*.sql`, 116 arquivos) faz
  `INSERT INTO entregas`/`coletas`, e `webhooks.md` = "_nenhum_" (sem database webhook). Criação só pela UI:
  `src/pages/Envios.tsx:436` e `src/components/coletas/PickupDialog.tsx:172`. Snapshot
  `origin/contexto:docs/contexto/supabase/stats.md` (2026-11-19): `public.entregas` e `public.coletas` com
  0 linhas vivas.
  **Falta**: definir a fonte oficial dos pedidos (ex.: negócio ganho no Bitrix24 ou ERP) e criar a ingestão
  que insere em `entregas`/`coletas` (edge function ou trigger) a partir dela; sem isso as tabelas só
  enchem por cadastro manual em `Envios.tsx:436` / `PickupDialog.tsx:172`. Decisão do dono.
- **Status**: 2026-11-29 (reauditoria independente, confere com a classificação anterior) — ABERTO: nenhuma
  edge/function do banco insere em `entregas`/`coletas`; só a UI (`Envios.tsx:436`,
  `PickupDialog.tsx:172`); `stats.md` do snapshot mostra 0 linhas nas duas tabelas.
