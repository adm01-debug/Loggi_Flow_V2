# Regras de domínio que o código não deixa óbvio — referência para agentes

Ler antes de mexer em coleta, entrega, frete, gamificação, papéis de usuário ou CSP.

## Papéis

- O enum real é **`app_role: 'admin' | 'user'`** (`src/integrations/supabase/types.ts`, enum
  `app_role`). Textos antigos (inclusive `docs/adr/0014`) citam `moderator` — **não existe** no banco.
  Não escreva policy, UI ou teste contando com um terceiro papel.
- Toda policy que discrimina papel chama `public.has_role(auth.uid(), 'admin')` (`SECURITY DEFINER`) —
  detalhe e armadilhas em `docs/agentes/banco.md`.

## Máquinas de estado (enums do banco — mudar o enum é migration)

| Entidade                                   | Estados                                                                                                                                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Coleta** (`coleta_status`)               | `aguardando_liberacao` → `solicitada` → `em_transito` → `chegou_expedicao` → `conferencia_ok` \| `divergencia` → `finalizada`                                                        |
| **Coleta** (`coleta_tipo`)                 | `lalamove` \| `transportadora` — o tipo decide qual integração é chamada                                                                                                             |
| **Entrega** (`entrega_status`)             | `aguardando_producao` → `pronto_despacho` → `cotacao_frete` → `nf_emitida` → `despachado` → `em_transito` → `saiu_entrega` → `entregue` → `finalizado`, com `ocorrencia` como desvio |
| **Frete interno** (`frete_interno_status`) | `pendente` \| `em_transito` \| `entregue` \| `atrasado` \| `cancelado`                                                                                                               |
| **Tipo de frete** (`frete_tipo`)           | `cif` \| `fob` \| `cortesia`                                                                                                                                                         |
| **Notificação** (`notification_type`)      | `info` \| `success` \| `warning` \| `error` \| `achievement`                                                                                                                         |

Status novo = migration no enum + ajuste em **todo** lugar que faz `switch`/mapa de cor/label. Status fora
do enum não falha no front, falha no `INSERT` — e o erro aparece como "não salvou" sem explicação.

## Exclusão e concorrência

- **Nada é apagado de verdade:** coluna `deleted_at` + hook `useSoftDelete` (`docs/SOFT_DELETE_POLICY.md`).
  Query nova em tabela com histórico **filtra `deleted_at IS NULL`**; esquecer isso faz registro excluído
  reaparecer em lista, KPI e export.
- **Edição concorrente** (conferido em 2026-12-02): coluna `version` na tabela + trigger
  `increment_version_column()` + `assertAtualizou` de `src/lib/conflitoVersao.ts` — o update manda
  `.eq("version", versaoLida)` e, se 0 linha voltou, o app avisa que outro usuário salvou antes. **Não
  existe tabela `entity_versions`** (o texto anterior a citava; conferido no banco oficial, ficha 01-04).
  Hoje só os 4 updates de `entregas` usam o padrão; `coletas`, `cotacoes_frete`, `logistica_reversa` e
  `transportadoras` têm a coluna e o trigger mas nenhuma tela manda a versão — nelas quem salva por último
  sobrescreve (ficha `docs/pendencias/01-05-edicao-concorrente.md`).

## Gamificação

- `user_levels.nexus_score` é `numeric(5,2)` com `CHECK` de **0 a 100** (migration
  `20260813120000_add_nexus_score_to_user_levels.sql`) — valor fora da faixa é erro de banco, não de UI.
- **Armadilha resolvida (medida em 2026-12-02):** existe **um só**
  `src/hooks/gamification/useGamification.ts`. O `useGamification.tsx` que duplicava o export não existe
  mais, então o import extensionless (`@/hooks/gamification/useGamification`) não tem ambiguidade.
  A pasta tem `useGamification.ts`, `useAchievementNotifications.tsx` e `useRewardPurchases.tsx`.
- As flags `VITE_ENABLE_GAMIFICATION`, `VITE_ENABLE_LALAMOVE` e `VITE_ENABLE_BITRIX24_SYNC` **não existem
  mais**: nenhuma é lida em `src/` nem em `vite.config.ts`, e as três foram apagadas do Vercel em
  2026-12-05 junto com `VITE_BITRIX24_WEBHOOK` (ver `docs/agentes/deploy.md`).

## Dados mockados ainda existem

**Não existe hook com sufixo `Real`** (conferido com `find src -name "*Real*"` em 2026-12-02: vazio). O
par `useX` (mock) → `useXReal` (Supabase) que `docs/MIGRATION-GUIDE.md` descrevia nunca foi criado: os
hooks reais usam o nome sem sufixo, por domínio (ADR 0008) — `src/hooks/analytics/useAnalytics.tsx`,
`src/hooks/gamification/useGamification.ts`, `src/hooks/logistics/useSLAMetrics.tsx`. `useBitrix24` e
`useN8n` não existem em nenhuma forma. Antes de debugar número errado em dashboard, leia o hook que a tela
importa — não procure uma versão `Real` que não vai achar (ficha 01-01).

## Segurança que o CI cobra

- **CSP:** a meta no `index.html` precisa manter `style-src https://fonts.googleapis.com`,
  `font-src https://fonts.gstatic.com`, `connect-src 'self' https://*.supabase.co`,
  `img-src … https://api.mapbox.com`, `worker-src 'self' blob:` — `scripts/validate-csp.mjs` roda no
  `prebuild` e no CI. Domínio novo no front = atualizar a CSP no mesmo PR, ou o build cai.
- **Log de edge function:** nenhum `console.*` cru (`npm run validate:no-console`) — use `_shared/logger.ts`,
  que já evita PII.
- **Criptografia de campo** (`_shared/crypto.ts`) é fail-closed: sem `FIELD_ENCRYPTION_KEY` (≥32 chars) a
  function **lança**, não degrada.
- **LGPD:** apagar usuário é pela function `lgpd-erase-user` (`docs/LGPD_COMPLIANCE.md`), nunca `DELETE`
  direto em `auth.users` ou nas tabelas de perfil.

## Fixtures e ambientes

Não há staging: `tests/security/*.spec.ts` e `tests/contracts/` batem no **PostgREST de produção** com a
anon key e esperam bloqueio/contrato. `tests/e2e/` (Playwright) espera usuário de teste semeado no ambiente
alvo; o workflow `e2e.yml` roda a cada PR para `main` (e por `workflow_dispatch`), mas **não é required
check** — PR mergeia com ele vermelho (conferido em 2026-12-02, ficha 11-08). Semente: `npm run seed -- --apply`
(`scripts/seed-database.ts`, exige `SUPABASE_SERVICE_ROLE_KEY` **local**, nunca commitado).
