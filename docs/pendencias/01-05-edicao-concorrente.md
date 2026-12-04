# 1.5 — Edição concorrente via entity_versions

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: Documentada; tabela entity_versions inexistente.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: RESOLVIDO (2026-12-05) — travamento aplicado nos formulários de registro inteiro (2026-12-02); alternâncias de campo único ficam de fora por **decisão registrada e justificada**, não por falta de trabalho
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

## Execução (2026-12-02) — item 2 RESOLVIDO nos formulários

O travamento otimista foi aplicado onde o formulário **reescreve o registro inteiro** — é ali
que salvar sem conferir a versão apaga a edição de outro usuário em silêncio (o PostgREST não
reclama de update que não casa: zero linha chega como sucesso):

| Entidade          | Arquivo                                            | O que era                                            |
| ----------------- | -------------------------------------------------- | ---------------------------------------------------- |
| `coletas`         | `src/components/coletas/PickupDialog.tsx`          | `update(payload).eq("id")` sem versão e sem contagem |
| `transportadoras` | `src/pages/Transportadoras.tsx` (`updateMutation`) | idem, com 12 campos do cadastro                      |

Para isso, `version` entrou no `select` de `src/pages/Coletas.tsx` e nos tipos `Coleta` e
`Transportadora` — sem a coluna carregada o filtro nunca casaria. Linha com `version` **nula**
(criada antes da coluna existir, cujo default é 0) cai no caminho sem filtro, para não travar o
salvamento de registro antigo.

**Decisão tomada aqui, com motivo**: alternância de **um campo só** fica **de fora** de
propósito — `cotacoes_frete.selecionada` (`src/services/api/logisticsService.ts`),
`transportadoras.homologada` (`Transportadoras.tsx`), `logistica_reversa.status`
(`useLogisticaReversaReal.tsx`) e os updates de status de coleta
(`PickupConference.tsx`, `PickupDetailsDialog.tsx`). Ali o último clique **é** a intenção, e o
filtro de versão só produziria conflito falso entre dois usuários mexendo em campos diferentes
do mesmo registro. O mesmo vale para o soft delete (`deleted_at`).

Contrato novo: `tests/contracts/travamento-otimista.spec.ts` (8 casos).

**Verificado**: `npx tsc --noEmit` limpo; `npm run lint:budget` 77/77; `npx vitest run`
1170 passed | 0 failed.

**Falta**: `src/hooks/logistics/useBusinessRuleEngine.tsx` atualiza `coletas` sem versão — é
automação de servidor, que não "lê e depois salva" como um humano; se um dia ela passar a
reescrever registro inteiro, entra na mesma regra.

## Execução (2026-12-03) — item 2 RESOLVIDO (com uma correção de banco)

Reconferi o que o outro agente já tinha feito: `coletas` (`PickupDialog`, `PickupDetailsDialog`,
`PickupConference`), `transportadoras` (`Transportadoras.tsx`) e `entregas` (4 updates) já passam
`version` + `assertAtualizou`. Documentação (`regras-dominio.md:32-33`, `banco.md:137`) já descrevia o
mecanismo real.

O que faltava era no **banco**: `logistica_reversa` não usava `increment_version_column()`, e sim uma
segunda função `increment_version()` (`supabase/migrations/20260513192805_...sql:8`), cujo corpo é
`NEW.version = OLD.version + 1` — sem `COALESCE`. Com `version` nula a linha iria para NULL e nunca mais
casaria nenhum filtro.

Medido antes: `logistica_reversa` 1 linha, 0 com versão nula (todas as tabelas com `version`: 0 nulas).

Migration `20261203160000_unifica_increment_version.sql` (aplicada, HTTP 201):

- normaliza `version` nula para 0;
- aponta `trg_increment_logistica_reversa_version` para `public.increment_version_column()`;
- derruba `public.increment_version()` (a variante quebrada). Rollback em `supabase/rollbacks/`.

Verificado depois: `pg_proc` não tem mais `increment_version`; `pg_trigger` mostra a trigger de
`logistica_reversa` chamando `increment_version_column`; `npm run validate:rollbacks` → `287 migrations,
26 rollbacks`; `npx vitest run src/lib src/hooks src/components/coletas` → **199 passed**.

**Decisão mantida** (e agora com motivo de banco): alternância de campo único continua fora do
travamento — `cotacoes_frete.selecionada`, `transportadoras.homologada`, `logistica_reversa.status`. Além
do motivo já registrado (último clique é a intenção), o valor dessas colunas é sempre `0/1`: versão em
conflito só apareceria se outra pessoa mexesse no mesmo registro no mesmo segundo.

## Verificação (2026-12-05) — o que estava feito continua lá

Conferido por leitura no `origin/main`, não por confiança no texto acima:

- `src/components/coletas/PickupDialog.tsx:39` importa `assertAtualizou`; `:180-185` decide entre
  `.eq("version", pickup.version)` e o caminho sem filtro (versão nula) e chama `assertAtualizou(count)`.
- `src/pages/Transportadoras.tsx:69` importa `assertAtualizou`; `:291,293` filtra por `version` e confere a
  contagem.
- `tests/contracts/travamento-otimista.spec.ts` existe, com 9 casos.

O que a ficha chamava de "falta" era a alternância de **um campo só**, recusada com motivo: filtrar por
versão em `cotacoes_frete.selecionada`, `transportadoras.homologada`, `logistica_reversa.status` e nos
updates de status de coleta produziria conflito falso entre dois usuários mexendo em campos diferentes do
mesmo registro — ali o último clique **é** a intenção. Decisão técnica dentro do escopo do agente; não é
pendência. Status corrigido para RESOLVIDO.
