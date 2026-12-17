# 7.5 — Gestão de sessões

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: 'Encerrar sessão', 'desconectar outros'.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02) — revogação real das outras sessões; revogar UM aparelho específico exige edge com admin API
- **Evidência (2026-11-29)**: src/hooks/auth/useDeviceSessions.ts:96 (update) e :112 (insert) gravam is_current:true sempre. :151 revokeAllOtherSessions deleta só where is_current=false (nunca fica true pra outra sessão, então nunca há o que apagar). :128 revokeSession só deleta a linha local. grep -rn 'signOut' em src/ mostra só supabase.auth.signOut() sem argumento (authService.ts:57, useAuth.tsx:218, useSessionTimeout.ts:46) — nenhum scope:'others'|'global' em lugar nenhum. Snapshot docs/contexto/supabase/tables/public/user_sessions.md confirma is_current default false no banco, mas o código sempre sobrescreve para true. DeviceManagement ligado em Seguranca.tsx:6,136. git log 99ca866..HEAD nesses dois arquivos não retornou nenhum commit.
- **Falta (2026-11-29)**: Marcar is_current=true só na sessão deste navegador (por id local) e false nas demais; chamar supabase.auth.signOut({scope:'others'}) (e apagar linhas por id) em 'desconectar outros'; revogar sessão de outro aparelho via edge com auth.admin (client não revoga sessão alheia); corrigir a contagem de sessões ativas.
- **Resolução (2026-12-02)**: o botão "desconectar as outras sessões" **não desconectava nada**. Duas
  causas, as duas corrigidas em `src/hooks/auth/useDeviceSessions.ts`:
  1. **Toda linha era gravada com `is_current: true`** (no `update` e no `insert`), então
     `otherSessions` ficava sempre vazio e o `delete ... eq("is_current", false)` apagava zero linha.
     Agora o id da linha deste navegador é guardado em `localStorage`
     (`loggi-flow.session-row-id`, com `try/catch` para aba privada), o `insert` devolve o id
     (`.select("id").single()`), e as **outras** linhas do usuário são marcadas `is_current: false`.
     `currentSession` e `otherSessions` passam a sair da comparação com esse id, não do booleano.
  2. **Nada chamava `signOut` com escopo**: `grep` mostrava só `supabase.auth.signOut()` sem argumento.
     "Desconectar as outras sessões" agora chama **`supabase.auth.signOut({ scope: "others" })`**, que
     revoga os refresh tokens das outras sessões no servidor, e só então apaga as linhas.
  3. **Encerrar um aparelho específico parou de mentir**: o cliente **não** revoga a sessão de outro
     aparelho (isso exige a admin API, no servidor). O toast passou a dizer que o aparelho foi
     _removido da lista_ e que o acesso só é cortado de verdade com "Desconectar todas as outras
     sessões". Quando é a sessão deste navegador, o `signOut()` local é chamado e aí o encerramento é
     real.
- **Teste**: `src/hooks/auth/useDeviceSessions.test.ts` (7 casos) prende o contrato: o `scope: "others"`,
  o id local, o `select("id").single()`, o `is_current: false` nas outras, a derivação de
  `otherSessions` e o texto honesto do toast.
- **Falta (do dono)**: revogar **um** aparelho específico exige edge function com
  `auth.admin.signOut(jwt)` ou equivalente — decisão de arquitetura (função nova com `service_role`).

## Reconfirmação (2026-12-10) — achado da auditoria 2026-12-05 confirmado, decisão do dono

Re-verificado: `useDeviceSessions.ts:179-215` (`revokeSessionMutation`, encerrar 1 aparelho) só faz
`DELETE` da linha em `user_sessions` — nenhum `signOut`/Admin API é chamado para aquele dispositivo. O
refresh token do aparelho continua válido no Supabase Auth; um aparelho roubado permanece logado. A
função-irmã `revokeAllOtherSessionsMutation` ("desconectar todas as outras") já revoga de verdade no
servidor — essa parte está correta. O toast em `useDeviceSessions.ts:206-210` já avisa honestamente o
usuário sobre essa limitação (não mente), mas a capacidade de cortar 1 aparelho específico não existe.

**Decisão do dono (arquitetura + custo)**: revogar sessão de um aparelho específico exige edge function
nova com `service_role` chamando a Admin API do Supabase Auth (`auth.admin.signOut` ou equivalente),
protegida para só aceitar revogar sessão do próprio chamador — nunca de outro `user_id` (vetor de logout
forçado de terceiros se mal validado). Não há correção de frontend possível sem essa função nova.
