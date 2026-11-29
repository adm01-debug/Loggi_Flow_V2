# 11.3 — Smoke Deno

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: .github/workflows/ci-nexus.yml:73 = `deno test --allow-net --allow-env --no-check supabase/functions/**/index_test.ts || true`, com o comentário '100% edge function coverage' na linha :66 imediatamente acima. `ls supabase/functions/*/index_test.ts | wc -l` = 37 arquivos. `git log 99ca866..HEAD -- .github/workflows/ci-nexus.yml` mostra só #223/#398/#430/#468/#469; nenhum remove o `|| true` (confirmado lendo o diff atual do arquivo, linha 73 intacta). docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:347 (etapa 111) ainda lista 'Deno para valer [CI → dono]: ci-nexus.yml:58: deno check, deno lint, deno test ... sem --no-check nem || true' como pendente — confirma que o próprio plano do dono não considera isso resolvido.
- **Falta (2026-11-29)**: Remover o `|| true` de ci-nexus.yml:73 e corrigir os index_test.ts que passarem a falhar; por tocar workflow de CI, a PR fica aberta aguardando o dono (regra AGENTS.md).
