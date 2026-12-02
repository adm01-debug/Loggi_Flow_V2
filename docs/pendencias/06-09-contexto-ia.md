# 6.9 — Contexto IA

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: Texto de contexto.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: Confirmado: `.github/workflows/contexto-ia.yml:44` tem `cron: '7 * * * *'` (uma vez por hora, minuto 7, com comentário explícito "minuto 7: fora do minuto 0"). `docs/agentes/contexto-ia.md:32` ainda diz "mais um agendamento a cada 10 min (minuto 7)". `git log -p -- docs/agentes/contexto-ia.md` mostra que essa frase nunca mudou desde a criação do arquivo (único hit de "10 min" no histórico é a introdução em #329). PRs posteriores que tocaram os dois arquivos (#329, #425, #431, #441, #455, #468, #519) trataram outros assuntos (plano B do banco, publicação do snapshot, gates de CI, remoção de 'repo privado') — nenhum corrigiu essa frase.
- **Falta (2026-11-29)**: Corrigir `docs/agentes/contexto-ia.md:32` para "de hora em hora (minuto 7)" e rodar `node scripts/ci/check-claude-md-integrity.mjs` (arquivo está em docs/agentes/).
- **Resolução (2026-12-02)**: `docs/agentes/contexto-ia.md` dizia "a cada 10 min (minuto 7)", que não
  existe como cron. O agendamento real é `cron: '7 * * * *'` (`.github/workflows/contexto-ia.yml:44`),
  ou seja **de hora em hora, no minuto 7**; o texto foi corrigido com o cron literal.
  `node scripts/ci/check-claude-md-integrity.mjs` rodado: OK (8 seções, 83245 bytes).
