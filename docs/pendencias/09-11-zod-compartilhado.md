# 9.11 — Schemas Zod 'compartilhados'

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Detalhe**: ADR 0003/0004.
- **Estado real**: RESOLVIDO — opção (a) executada em `src/lib/schemas/common.ts`: `STATUS_ENTREGA` é
  `Record<EntregaStatus, true>` montado a partir do enum gerado (`src/integrations/supabase/types.ts`), então
  `statusEntregaSchema` acompanha o banco e status novo quebra o typecheck. O `@/schemas/` continua mapeado e
  os dois `common.ts` seguem separados de propósito (o das edges não importa o types do front). Retrato de
  2026-11-20 abaixo, já corrigido.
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
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: diff src/lib/schemas/common.ts supabase/functions/_shared/schemas/common.ts: sem saída (idênticos). grep 'schemas/common' no repo: só docs/audit/... e docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md citam o caminho, nenhum import real em src/, supabase/ ou tests/. import_map.json:7 mantém o alias '@/schemas/'. common.ts:21 define status com o enum antigo (pendente/coletado/.../cancelado); origin/contexto docs/contexto/supabase/types-enums.md:8 confirma entrega_status real = aguardando_producao,pronto_despacho,cotacao_frete,nf_emitida,despachado,em_transito,saiu_entrega,entregue,ocorrencia,finalizado; src/integrations/supabase/types.ts:6290 confirma o enum gerado do banco. docs/adr/0003-shared-zod-schemas.md:2 = 'Status: Implementado'. git log --oneline 99ca866..HEAD nos 3 arquivos: vazio.
- **Falta (2026-11-29)**: (a) Alinhar deliverySchema ao entrega_status real e importar os schemas de fato no front e nas edges, ou (b) remover os dois common.ts e o alias @/schemas/, corrigindo o ADR 0003/0004.
- **Resolução (2026-12-02)**: item (a) da ficha feito, e o schema ganhou consumidor com valor real.
  - `supabase/functions/_shared/schemas/common.ts`: `deliverySchema.status` era
    `['pendente','coletado','despachado','em_transito','saiu_entrega','entregue','atrasado','cancelado']`
    — só **4 dos 8** existiam no banco. Agora usa `ENTREGA_STATUS`, exatamente o enum
    `public.entrega_status` do banco oficial (10 valores, medidos em
    `origin/contexto:docs/contexto/supabase/types-enums.md`). Também entrou `COLETA_STATUS` e um
    `coletaSchema`, pelo mesmo enum real.
  - `carrierSchema.cnpj` aceitava **só** o formato com pontuação; o front
    (`src/lib/validations.ts:4`) aceita 14 dígitos **ou** formatado. Alinhado. Idem `addressSchema.cep`
    (agora com ou sem hífen, como `cepRegex` do front).
  - **Consumidor**: `tests/contracts/nexus-contracts.spec.ts` importa esses schemas e **reprova se
    divergirem** do enum do banco e do `types.ts` gerado. É o gate que faltava — a ficha pedia "passar a
    importar os schemas de fato", e um teste de deriva vale mais que um import decorativo.
