# 7.17 — Validação de payload

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: validate_payload_schema é stub sem chamador.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por mim: supabase/migrations/20261126130000_remove_funcoes_orfas_sem_chamador.sql:24 tem 'DROP FUNCTION IF EXISTS public.validate_payload_schema(text, jsonb);', commit 7e81171 (PR #529). git show origin/contexto:docs/contexto/supabase/functions.md não contém 'validate_payload_schema' (grep sem match). grep -rn 'validate_payload_schema' no repo só acha referências em migrations antigas (histórico) — zero em src/ e supabase/functions/. src/integrations/supabase/types.ts também não cita a função nem system_contract_schemas. A tabela system_contract_schemas (único leitor da função) foi removida em supabase/migrations/20261126170000_remove_tabelas_mortas_sem_consumidor.sql:17 (PR #544).
