# 7.2 — Passkeys/WebAuthn

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: Cadastro sem efeito?
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02) — o formato de bypass saiu; login por passkey segue fora do produto
- **Evidência (2026-11-29)**: Confirmado: `src/hooks/auth/useWebAuthn.tsx` função `authenticateWithPasskey` (bloco ~213-320) obtém a credencial via `navigator.credentials.get`, busca `webauthn_credentials` com embed `profiles!webauthn_credentials_user_id_fkey(email)`, atualiza `counter`/`last_used_at` e retorna `{userId, credentialId}` — sem verificar a assinatura (`response.signature` não é lido em nenhum ponto do arquivo) e sem chamar `supabase.auth.setSession`/`signIn` em lugar nenhum. O único chamador é `src/components/dashboard/BiometricConsentModal.tsx:44,63`, usado por `IntelligentLogisticsWidget.tsx:241,244` apenas para `setIsBiometricAuthorized(true)` — não é login. No banco ao vivo, `webauthn_credentials_user_id_fkey` referencia `auth.users(id)` (origin/contexto:docs/contexto/supabase/tables/public/webauthn_credentials.md: `FOREIGN KEY (user_id) REFERENCES auth.users(id)`), não `profiles`; `src/integrations/supabase/types.ts` traz `Relationships: []` para `webauthn_credentials` (linha ~5418), confirmando que o PostgREST não tem essa FK registrada para o embed funcionar. `ls supabase/functions | grep -i -E 'webauthn|passkey'` = vazio (sem edge function de verificação). NÃO VERIFICADO em execução se o embed realmente falha em runtime (dedução do schema e do types.ts gerado, não teste rodado).
- **Falta (2026-11-29)**: Mesmo da ficha: decidir se passkey vira login de verdade (precisa de edge function com challenge server-side, verificação de assinatura e emissão de sessão, troca do embed por busca separada em profiles, e botão de login em Auth.tsx) ou se sai do produto (remover authenticateWithPasskey e BiometricConsentModal, ou deixar claro na UI que é só cadastro/consentimento).
- **Decisão (2026-12-02)**: a segunda saída da ficha, feita no código em vez de só na UI. `passkey` **não
  vira login** — e, mais importante, **deixou de ter a forma de um login quebrado**.
  - **O risco que existia**: `authenticateWithPasskey(email?)` buscava a credencial por
    `credential_id` **em todos os usuários**, não lia `response.signature` em lugar nenhum e devolvia
    `{ userId }`. Nada autenticava: o retorno era o id de quem tivesse aquela credencial gravada. Hoje
    o único chamador é o `BiometricConsentModal` (consentimento, não login), então não havia bypass em
    uso — mas o formato convidava o próximo agente a ligar isso no `Auth.tsx`, e aí seria bypass de
    autenticação.
  - **O que entra**: a função virou **`confirmPasskeyPresence()`**, que (a) **exige sessão** e recusa
    sem ela; (b) procura a credencial **restrita a `user.id`**, então não pode resolver no id de outra
    pessoa; (c) devolve **só `credentialId`** — não há identidade a devolver, porque nada ali
    autentica; (d) grava o challenge com `user_id` preenchido e monta `allowCredentials` só com as
    passkeys do próprio usuário, então o navegador nem oferece a de outra pessoa.
  - O evento de segurança dizia **"Login realizado com passkey"**, que nunca foi verdade: virou
    `passkey_presence_confirmed` / "Presenca confirmada por passkey (nao e login)".
  - Saiu o embed `profiles!webauthn_credentials_user_id_fkey(email)`: a FK aponta para
    `auth.users(id)`, não para `profiles`, então aquele join nunca devolveu e-mail.
- **Falta (do dono)**: se login por passkey for prioridade, é feature nova e de servidor — edge function
  com challenge guardado no servidor, verificação da assinatura contra a chave pública registrada e
  emissão de sessão. Não dá para fazer no cliente, e meia-implementação aqui é pior que nenhuma.
