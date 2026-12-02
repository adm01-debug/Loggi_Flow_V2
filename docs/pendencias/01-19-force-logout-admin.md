# 1.19 — force_logout_all, AdminSettings, script rollback migration

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Documentados; inexistentes.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO no documento (2026-12-02); RPC e tela = decisão do dono
- **Evidência (2026-11-29)**: docs/INCIDENT_PLAYBOOK.md:9 manda fazer 'rollback via script de contingência', a :21 manda 'Invalidar chaves ... via `AdminSettings`' e a :22 manda usar a 'RPC `force_logout_all`'. O arquivo não tem nenhum commit em 99ca866..HEAD. `git grep -i 'force_logout|AdminSettings' -- src supabase/functions scripts` dá 0 resultados. O snapshot origin/contexto docs/contexto/supabase/functions.md tem 0 ocorrências de 'logout', e nenhum .sql de force_logout aparece em docs/contexto/supabase/functions/. scripts/ops/ tem só backup_origem.sh, set_missing_secrets.sh e pos_deploy_functions.sql. O único rollback é pos_deploy_functions.sql:83-88, que trata de edge function, não de migration.
- **Falta (2026-11-29)**: Há dois caminhos. (a) Criar a RPC force_logout_all (SECURITY DEFINER, só admin, revogando as sessões de auth), uma tela de admin para trocar as chaves e um script de rollback de migration em scripts/ops/ com README. As chaves de edge ficam em supabase secrets, então a tela exigiria decisão de arquitetura. (b) Corrigir docs/INCIDENT_PLAYBOOK.md:9, :21 e :22 com o procedimento real: trocar segredos com `supabase secrets set` ou pelo painel, encerrar sessões pelo painel Auth do Supabase e registrar que não existe rollback automático de migration (a correção é uma migration nova).
- **Decisão (2026-12-02)**: caminho (b) da ficha — `docs/INCIDENT_PLAYBOOK.md` passou a descrever o
  procedimento real, porque o que estava escrito mandava usar coisas que não existem:
  - "Invalidar chaves via `AdminSettings`" → **não existe tela**. O texto agora manda
    `supabase secrets set <NOME>=<valor>` ou o painel (Edge Functions → Secrets), apontando
    `scripts/ops/set_missing_secrets.sh` para os nomes esperados.
  - "forçar logout via RPC `force_logout_all`" → **a RPC não existe** (`grep` em `src/` e `supabase/`
    não acha nada). O texto agora manda revogar sessão por usuário no painel (Authentication → Users)
    ou rotacionar o JWT secret do projeto, que invalida todas as sessões de uma vez.
  - "rollback via script de contingência" → **não existe script automático**. São 11 arquivos em
    `supabase/rollbacks/`, aplicados à mão pelo `aplicar-migration.yml`; migration sem rollback
    correspondente não tem volta automática.
- **Falta (do dono)**: o caminho (a) — criar a RPC `force_logout_all` (SECURITY DEFINER, só admin) e
  uma tela de troca de chaves. A tela exige decisão de arquitetura, porque secret de edge function não
  é legível pelo front.
