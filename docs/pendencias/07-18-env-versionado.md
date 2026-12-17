# 7.18 — .env versionado

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Confirmado por mim: git ls-files --error-unmatch .env → 'pathspec .env did not match any file(s) known to git', exit 1 (não rastreado). git check-ignore -v .env → '.gitignore:2:.env .env' (ignorado pela linha 2 do .gitignore). .github/workflows/ci.yml:30 roda 'node scripts/ci/check-env-not-tracked.mjs'. docs/qa/05-PROGRESSO.md:49 registra PR #438 (7097e7a) como a etapa que ligou esse gate, e 05-PROGRESSO.md:4149/4190/4229 registram reconferências posteriores com o mesmo resultado (não rastreado).
