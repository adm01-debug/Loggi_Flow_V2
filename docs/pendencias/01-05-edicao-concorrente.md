# 1.5 — Edição concorrente via entity_versions

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Documentada; tabela entity_versions inexistente.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: PARCIAL — mecanismo documentado certo (2026-12-02); 4 tabelas seguem sem mandar a versão no update
- **Evidência (2026-11-29)**: Conferido por mim. Banco ao vivo (origin/contexto snapshot.json, db.tables, 134 tabelas): não existe tabela entity_versions. O snapshot registra as migrations 20241231000001 e 20251221200002 'entity_versions' como aplicadas, mas a tabela não está lá, então a migration aplicada não prova que ela existe. Há travamento otimista por coluna: as funções increment_version e increment_version_column, e os triggers tr_increment_entregas_version, tr_increment_coletas_version, tr_increment_cotacoes_frete_version, trigger_increment_version_cotacoes, trg_increment_logistica_reversa_version e tr_increment_version_transportadoras (snapshot db.triggers). No front, src/lib/conflitoVersao.ts:14 assertAtualizou (PR #410, 1ca11dd) só é usado em 4 updates de entregas: src/hooks/logistics/useBoxManagement.tsx:149/152, src/pages/KanbanEntregas.tsx:331/333 e src/pages/Despachos.tsx:225/227 e 287/289. Nenhuma referência a entity_versions em src/. Os docs ainda prometem entity_versions: docs/agentes/regras-dominio.md:32-33 e docs/agentes/banco.md:137.
- **Falta (2026-11-29)**: 1) Corrigir docs/agentes/regras-dominio.md:32-33 e docs/agentes/banco.md:137 para o mecanismo real: coluna version + trigger increment_version_column + assertAtualizou em src/lib/conflitoVersao.ts. 2) coletas, cotacoes_frete, logistica_reversa e transportadoras têm coluna version com trigger, mas nenhuma edição em src/ usa .eq("version"). Fora dos 4 updates de entregas, quem salva por último sobrescreve o outro. Clientes e outras tabelas nem têm a coluna.

## Execução (2026-12-02) — item 1 RESOLVIDO

As duas regras ativas que descreviam o mecanismo errado foram corrigidas:

- `docs/agentes/regras-dominio.md`: dizia que a edição concorrente usa `entity_versions` (migration
  `20241231000001_entity_versions.sql`). **Não existe** essa tabela nem essa migration. O mecanismo real
  é coluna `version` + trigger `increment_version_column()` + `assertAtualizou`
  (`src/lib/conflitoVersao.ts`), e a regra agora diz isso — incluindo que só os 4 updates de `entregas`
  usam o padrão.
- `docs/agentes/banco.md`: mesma correção na linha de concorrência otimista.

**Falta (item 2)**: `coletas`, `cotacoes_frete`, `logistica_reversa` e `transportadoras` têm a coluna
`version` e o trigger, mas nenhuma tela manda `.eq("version", ...)` — nelas quem salva por último
sobrescreve o outro em silêncio. É mudança de código em cada formulário dessas 4 entidades; a ficha
segue aberta por isso, não por falta de decisão do dono.
