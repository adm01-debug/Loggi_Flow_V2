# 7.3 — Matriz de permissões

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: PermissionMatrix, role_permissions, has_permission.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO na UI (2026-12-02); ligar as permissões = decisão do dono
- **Evidência (2026-11-29)**: PermissionMatrix.tsx:50-63,113-134 lê/grava role_permissions; ligada em Seguranca.tsx:6,152 e rota /seguranca (App.tsx). Barrel src/components/security/index.ts:12 exporta PermissionGate mas grep confirma: nenhum arquivo fora de src/components/security/ e src/hooks importa PermissionGate ou usePermissions (só PermissionGate.tsx e hooks/index.ts/usePermissions.ts os referenciam). Snapshot origin/contexto docs/contexto/supabase/policies.md (329 linhas) tem 0 ocorrências de has_permission. PR #551 (18c288a, 'fecha a decisao 5 do censo mantendo o multi-tenant dormente') confirma decisão deliberada de não ligar.
- **Falta (2026-11-29)**: Mesmo descrito pelo outro agente: (a) ligar a matriz via PermissionGate nas páginas e/ou has_permission() nas policies (precisa o dono dizer o que cada permissão protege), ou (b) avisar/remover a matriz da tela /seguranca. Hoje editar não tem efeito algum.
- **Decisão (2026-12-02)**: caminho (b) da ficha — a matriz **avisa** que não tem efeito, em vez de
  fingir que configura acesso. `src/components/security/PermissionMatrix.tsx` ganhou um aviso em
  destaque: o que é salvo fica guardado em `role_permissions`, mas **nenhuma tela usa `PermissionGate` e
  nenhuma policy chama `has_permission()`** — quem decide acesso hoje é `has_role(admin)`. Sem esse
  aviso, o admin marcava uma permissão, via "salvo com sucesso" e acreditava ter restringido algo.
  A matriz **não foi removida**: a tabela e a tela já existem e servem de base para quando as permissões
  forem ligadas.
- **Falta (do dono)**: o caminho (a) — dizer **o que cada permissão protege**, tela por tela, para então
  ligar `PermissionGate` nas páginas e/ou `has_permission()` nas policies. É definição de regra de
  negócio, não de código.
