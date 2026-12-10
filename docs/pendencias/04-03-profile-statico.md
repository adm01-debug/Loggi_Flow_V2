# 4.3 — Profile.tsx estático

- **Origem**: seção 4 (blocos) da auditoria 2026-11-20.
- **Estado real**: verificar na execução (lista os arquivos específicos).
- **Status**: RESOLVIDO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado: git log --oneline 99ca866..HEAD -- src/pages/Profile.tsx mostra bca38e8 (PR #266, 04-03). Aba security em Profile.tsx:268-298: campo de senha controlado (value/onChange :276-277), Enter dispara handleChangePassword (:278-282), botão 'Alterar' chama handleChangePassword (:286). handleChangePassword (:94-113) valida 8+ caracteres (:96-99) e chama supabase.auth.updateUser({ password: newPassword }) (:102-105), com toast de sucesso/erro (:107,110). <TwoFactorSetup/> real na linha 297. Resíduo confirmado fora do escopo do item: campo Telefone editável em :224-230 (value={form.phone}, onChange atualiza form.phone), mas handleSave (:71-91) só grava full_name via UPDATE em profiles (:76-78), e isDirty (:65-67) é calculado só contra persistedName (full_name) — editar o telefone não marca o formulário como sujo nem é persistido em lugar nenhum.

## Execução (2026-12-10) — achado 04-03/04-05 da auditoria 2026-12-05, RESOLVIDO

Causa raiz confirmada: `profiles` não tem coluna `phone` (`db_list_columns`: só `id`,
`email`, `full_name`, `avatar_url`, `cargo`, `created_at`, `updated_at`, `organization_id`)
— o campo só existia em `user.user_metadata.phone`, e `handleSave` nunca gravava ali.

Fix em `src/pages/Profile.tsx`: `isDirty` agora também compara `form.phone` contra
`user.user_metadata.phone`; `handleSave` chama `supabase.auth.updateUser({ data: { phone } })`
quando o telefone mudou (mesmo mecanismo já usado por `handleChangePassword` nesta mesma
tela). `onAuthStateChange` em `useAuth.tsx:177-181` já atualiza `user` após `updateUser`,
sem precisar de refresh manual.

Teste novo `src/pages/Profile.test.tsx`: confirma a chamada a `auth.updateUser` com o
telefone editado, e confirma que ela NÃO ocorre quando só o nome muda (evita regressão
inversa — gravar telefone a cada save mesmo sem edição).
