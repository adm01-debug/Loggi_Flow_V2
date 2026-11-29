# 7.5 — Gestão de sessões

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: 'Encerrar sessão', 'desconectar outros'.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: src/hooks/auth/useDeviceSessions.ts:96 (update) e :112 (insert) gravam is_current:true sempre. :151 revokeAllOtherSessions deleta só where is_current=false (nunca fica true pra outra sessão, então nunca há o que apagar). :128 revokeSession só deleta a linha local. grep -rn 'signOut' em src/ mostra só supabase.auth.signOut() sem argumento (authService.ts:57, useAuth.tsx:218, useSessionTimeout.ts:46) — nenhum scope:'others'|'global' em lugar nenhum. Snapshot docs/contexto/supabase/tables/public/user_sessions.md confirma is_current default false no banco, mas o código sempre sobrescreve para true. DeviceManagement ligado em Seguranca.tsx:6,136. git log 99ca866..HEAD nesses dois arquivos não retornou nenhum commit.
- **Falta (2026-11-29)**: Marcar is_current=true só na sessão deste navegador (por id local) e false nas demais; chamar supabase.auth.signOut({scope:'others'}) (e apagar linhas por id) em 'desconectar outros'; revogar sessão de outro aparelho via edge com auth.admin (client não revoga sessão alheia); corrigir a contagem de sessões ativas.
