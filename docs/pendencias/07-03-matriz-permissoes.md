# 7.3 — Matriz de permissões

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: PermissionMatrix, role_permissions, has_permission.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: PermissionMatrix.tsx:50-63,113-134 lê/grava role_permissions; ligada em Seguranca.tsx:6,152 e rota /seguranca (App.tsx). Barrel src/components/security/index.ts:12 exporta PermissionGate mas grep confirma: nenhum arquivo fora de src/components/security/ e src/hooks importa PermissionGate ou usePermissions (só PermissionGate.tsx e hooks/index.ts/usePermissions.ts os referenciam). Snapshot origin/contexto docs/contexto/supabase/policies.md (329 linhas) tem 0 ocorrências de has_permission. PR #551 (18c288a, 'fecha a decisao 5 do censo mantendo o multi-tenant dormente') confirma decisão deliberada de não ligar.
- **Falta (2026-11-29)**: Mesmo descrito pelo outro agente: (a) ligar a matriz via PermissionGate nas páginas e/ou has_permission() nas policies (precisa o dono dizer o que cada permissão protege), ou (b) avisar/remover a matriz da tela /seguranca. Hoje editar não tem efeito algum.
