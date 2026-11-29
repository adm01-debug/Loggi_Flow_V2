# 7.20 — Login social

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: Resíduo via lovable.auth (rebaixado).
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por leitura direta: package.json:59 ainda tem "@lovable.dev/cloud-auth-js": "^1.0.0". src/pages/auth/SocialLoginButtons.tsx:5,14 importa `lovable` de src/integrations/lovable/index.ts, cujo comentário (linhas 1-2) diz 'Migrado de @lovable.dev/cloud-auth-js para OAuth nativo Supabase' e cujo corpo (linhas 11-32) só chama supabase.auth.signInWithOAuth — nenhum uso real do pacote @lovable.dev/cloud-auth-js em src/ (grep confirma: só comentário). `git log --oneline 99ca866..HEAD -- src/pages/auth/SocialLoginButtons.tsx src/integrations/lovable/ package.json` mostra apenas commits de override de dependência de segurança (minimatch, postcss-selector-parser, xlsx) e vite bump — nenhum removeu a linha 59 nem tocou nos dois arquivos de login social. Se o provider Google está habilitado no Auth do projeto oficial: NÃO VERIFICADO (sem acesso à Management API / painel).
- **Falta (2026-11-29)**: Remover @lovable.dev/cloud-auth-js de package.json:59 e do package-lock.json (dependência morta). Confirmar com login real se o provider Google está ligado no Auth do projeto jvfhclubfpxrtrrazrgr.
