# 9.11 — Schemas Zod 'compartilhados'

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Detalhe**: ADR 0003/0004.
- **Estado real**: ABERTO — `src/lib/schemas/common.ts` e `supabase/functions/_shared/schemas/common.ts`
  continuam byte-a-byte idênticos (`diff` sem saída). Nenhum arquivo importa `schemas/common`: só
  `docs/audit/2026-11-20_funcionalidades_nao_implementadas.md` e
  `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md` citam o caminho; em `src/`, `supabase/` e `tests/` o import
  não existe. O alias `@/schemas/` segue mapeado em `supabase/functions/import_map.json:7`. Em
  `common.ts:21`, `deliverySchema.status` ainda é
  `z.enum(['pendente','coletado','despachado','em_transito','saiu_entrega','entregue','atrasado','cancelado'])`,
  enquanto o enum vivo `entrega_status` (`origin/contexto docs/contexto/supabase/types-enums.md:8`) é
  `aguardando_producao, pronto_despacho, cotacao_frete, nf_emitida, despachado, em_transito, saiu_entrega,
entregue, ocorrencia, finalizado` — divergência confirmada também em `src/integrations/supabase/types.ts:6290`
  (o enum real do banco gerado). `docs/adr/0003-shared-zod-schemas.md:2` ainda diz "Status: Implementado".
  `git log --oneline 99ca866..HEAD -- src/lib/schemas/common.ts supabase/functions/_shared/schemas/common.ts
docs/adr/0003-shared-zod-schemas.md` não retorna nenhum commit.
  **Falta**: (a) alinhar `deliverySchema` ao `entrega_status` real e passar a importar os schemas de fato
  no front e nas edges, ou (b) remover os dois `common.ts` e o alias `@/schemas/` e corrigir o ADR 0003/0004
  para dizer que a validação compartilhada não existe.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: diff src/lib/schemas/common.ts supabase/functions/_shared/schemas/common.ts: sem saída (idênticos). grep 'schemas/common' no repo: só docs/audit/... e docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md citam o caminho, nenhum import real em src/, supabase/ ou tests/. import_map.json:7 mantém o alias '@/schemas/'. common.ts:21 define status com o enum antigo (pendente/coletado/.../cancelado); origin/contexto docs/contexto/supabase/types-enums.md:8 confirma entrega_status real = aguardando_producao,pronto_despacho,cotacao_frete,nf_emitida,despachado,em_transito,saiu_entrega,entregue,ocorrencia,finalizado; src/integrations/supabase/types.ts:6290 confirma o enum gerado do banco. docs/adr/0003-shared-zod-schemas.md:2 = 'Status: Implementado'. git log --oneline 99ca866..HEAD nos 3 arquivos: vazio.
- **Falta (2026-11-29)**: (a) Alinhar deliverySchema ao entrega_status real e importar os schemas de fato no front e nas edges, ou (b) remover os dois common.ts e o alias @/schemas/, corrigindo o ADR 0003/0004.
