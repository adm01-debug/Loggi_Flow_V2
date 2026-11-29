# 9.10 — freight_integration_mappings

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — a UI passou a gravar na tabela pelo PR #262 (`e6c1374`):
  `src/pages/ConfiguracoesFrete.tsx:201-207` (`toggleMapping`, update de `is_active`) e `:220-237`
  (`addMapping`, insert com `source_type`/`mapping_config`/`is_active`); a leitura está em `:154-164`
  (`useQuery` com `queryKey: ["freight-integration-mappings"]`). No backend, nenhuma edge function lê a
  tabela: `grep -r freight_integration_mappings supabase/functions/` não retorna nenhum arquivo, e
  `supabase/functions/carrier-webhook-receiver/index.ts` e `supabase/functions/nexus-webhook-receiver/index.ts`
  (destino padrão gravado em `:230`) não a consultam. No banco (`origin/contexto
docs/contexto/supabase/tables/public/freight_integration_mappings.md`) a tabela existe com RLS e 2
  policies (admin ALL, SELECT).
  **Falta**: nenhuma edge function consome `mapping_config`/`is_active`; ligar/desligar um "gateway" na
  tela não muda o processamento dos webhooks. Falta o `carrier-webhook-receiver`/`nexus-webhook-receiver`
  consultarem o mapeamento ativo da transportadora antes de processar, ou documentar explicitamente que a
  tela é apenas cadastro sem efeito no fluxo.
- **Status**: PARCIAL (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por leitura direta: src/pages/ConfiguracoesFrete.tsx:154-164 (leitura), :201-207 (toggleMapping/update is_active), :220-237 (addMapping/insert com mapping_config.endpoint_url default '/functions/v1/nexus-webhook-receiver'), vindas do PR #262 (e6c1374 — confirmado em git log). grep -r 'freight_integration_mappings' em supabase/functions/ não retorna nenhum arquivo; carrier-webhook-receiver/index.ts e nexus-webhook-receiver/index.ts (os dois únicos arquivos que citam 'webhook-receiver' no grep) não consultam a tabela.
- **Falta (2026-11-29)**: Nenhuma edge function lê mapping_config/is_active; ligar/desligar o 'gateway' na tela não afeta o processamento real dos webhooks. Falta o carrier-webhook-receiver/nexus-webhook-receiver consultarem o mapeamento ativo, ou documentar que a tela é só cadastro.
