# 7.15 — SECURITY DEFINER sem justificativa

- **Origem**: seção 7 (SEGURANÇA) da auditoria 2026-11-20.
- **Detalhe**: ADR 0014.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL — ADR corrigido (2026-12-02); gate de CI segue com o dono
- **Evidência (2026-11-29)**: docs/adr/0014-security-definer-rls-pattern.md:14-15 ainda cita papéis `admin`, `moderator`, `user`; enum ao vivo é `app_role = admin, user` (origin/contexto docs/contexto/supabase/types-enums.md:5). A regra de :46 ('Any new SECURITY DEFINER function without a justification comment fails PR review') não tem gate automatizado: grep 'definer' em .github/workflows e scripts/ só acha fixtures/inventário (scripts/db-audit, scripts/inventario, scripts/supabase_snapshot, scripts/regras_negocio), nenhum verifica comentário em CI. supabase/migrations/20261117120000_fix_rpcs_observabilidade.sql tem 8 ocorrências de SECURITY DEFINER e zero comentários 'SECURITY DEFINER justificado'; 20261118220000_fix_notif_type_enum_cast.sql tem 6, também zero justificadas. 20261125093000_webhook_inbound_failures.sql tem 2, com 1 justificada em :67. Nenhum commit no ADR desde 99ca866.
- **Falta (2026-11-29)**: (1) Corrigir ADR 0014:14-15 para os papéis reais (admin, user). (2) Criar gate em CI que reprove migration nova com SECURITY DEFINER sem comentário de justificativa por perto — mexer em workflow exige o dono. Alternativa: reescrever a frase do ADR:46 para o que de fato se cobra hoje (nada). (3) Opcional: justificar as ~14 ocorrências antigas sem comentário nas duas migrations citadas.
- **Resolução parcial (2026-12-02)** — itens (1) e a frase do (2):
  - `docs/adr/0014-security-definer-rls-pattern.md:14-15` não cita mais `moderator`: o enum
    `public.app_role` tem exatamente `admin` e `user` no banco oficial (verificado em
    `origin/contexto:docs/contexto/supabase/types-enums.md`).
  - `:46` ("Any new SECURITY DEFINER function without a justification comment fails PR review") passou a
    dizer que isso é **convenção de revisão, não gate automático** — nenhum job de CI confere isso hoje.
- **Falta (continua do dono)**: criar o gate em CI (mexe em workflow) e, opcionalmente, justificar as
  ~14 ocorrências antigas sem comentário nas duas migrations citadas.
