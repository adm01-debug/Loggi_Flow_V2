# Histórico — "Melhorias implementadas" (documento revisado em 2026-12-02)

> **LEIA ISTO ANTES DE USAR QUALQUER NÚMERO DAQUI.** A versão anterior deste arquivo (assinada
> "v4.0, meta 10/10 atingida", 2026-05-12) descrevia uma árvore de hooks, componentes, tabelas e
> migrations que **em grande parte nunca existiu**: 6 hooks CRUD, 11 hooks com sufixo `Real`,
> 7 componentes e 3 tabelas foram conferidos um por um (`find`, catálogo do banco) e não existem.
> Fichas: `docs/pendencias/01-01-hooks-real-ausentes.md`, `01-02-hooks-crud-ausentes.md`,
> `01-03-componentes-ausentes.md`, `01-04-tabelas-ausentes.md`.
>
> O conteúdo fictício foi **removido** em vez de anotado linha por linha: um documento que precisa de
> 15 notas de rodapé para ser lido com segurança custa mais do que vale. O que segue é o que foi
> medido no repositório e no banco oficial.

## Números medidos (2026-12-02)

| Item                                    | Quantidade | Como medir de novo                                     |
| --------------------------------------- | ---------- | ------------------------------------------------------ |
| Páginas                                 | 60         | `ls src/pages/*.tsx \| wc -l`                          |
| Hooks                                   | 136        | `find src/hooks -name "use*.ts*" \| wc -l`             |
| Componentes em `src/components/common/` | 45         | `find src/components/common -name "*.tsx" \| wc -l`    |
| Edge functions                          | 43         | `ls -d supabase/functions/*/ \| wc -l` menos `_shared` |
| Migrations no repo                      | 276        | `ls supabase/migrations/*.sql \| wc -l`                |

Quantidade não é qualidade: a lista do que está **pela metade** está em `docs/pendencias/` (uma ficha
por item, com evidência) e a ordem de ataque em `docs/pendencias/_ordem.md`.

## O que de fato mudou de mock para produção

Não houve par `useX` → `useXReal`. Os hooks sempre tiveram um nome só e foram ligados ao Supabase no
lugar, por domínio (ADR 0008):

| Domínio     | Hook                                          | Fonte real                                    |
| ----------- | --------------------------------------------- | --------------------------------------------- |
| Analytics   | `src/hooks/analytics/useAnalytics.tsx`        | tabela `entregas`                             |
| Dashboard   | `src/hooks/analytics/useDashboardMetrics.tsx` | RPC `get_dashboard_metrics()`                 |
| SLA         | `src/hooks/logistics/useSLAMetrics.tsx`       | `entregas` + `transportadoras`                |
| Custos      | `src/hooks/logistics/useLogisticsCosts.tsx`   | `entregas` + custos                           |
| Gamificação | `src/hooks/gamification/useGamification.ts`   | `achievements`, `reward_items`, `user_levels` |
| Lalamove    | `src/hooks/logistics/useLalamoveTracking.tsx` | edge `lalamove-tracking`                      |

`useBitrix24` e `useN8n` **nunca existiram**: o Bitrix24 é falado só pela edge `bitrix24-integration`,
e o n8n não tem código nenhum (ficha 01-06).

## Componentes de CRUD que existem

`CSVImporter`, `ExcelImporter` (ambos conferem a **assinatura** do arquivo antes do parse, desde
2026-12-02 — `src/lib/fileSignature.ts`), `DataExporter`, `ActivityTimeline`, `FilterBar` e
`Pagination`. `SavedFiltersDropdown`, `VersionHistory`, `TrashBin`, `AdvancedFilter`,
`DuplicateDialog`, `InfiniteList` e `BulkActionsBar` **não existem** — ver `docs/README-CRUD.md`.

## Variáveis de ambiente

A lista real está em `.env.example` e em `docs/agentes/deploy.md`. Duas armadilhas que a versão
anterior deste arquivo repetia:

- **`VITE_` vai para o bundle e é público.** Nada de chave de servidor com esse prefixo. O caso
  `VITE_BITRIX24_WEBHOOK` (URL com token, publicada no bundle) está na ficha 05-14, incluindo a
  rotação pendente.
- **Não existe `MAPBOX_ACCESS_TOKEN`.** O token foi revogado e `get-mapbox-token` removida; os mapas
  usam MapLibre com estilos sem token (`src/lib/mapStyles.ts`), ficha 05-08.

## Checklist de produção

O checklist de ✅ que havia aqui afirmava "Integração n8n" e "Documentação completa" — ambos falsos.
O estado por integração está em `docs/agentes/integracoes.md` (com o que cada uma exige de secret) e
o que falta, por item, em `docs/pendencias/`.

---

**Repositório:** https://github.com/adm01-debug/Loggi_Flow_V2 (o link anterior, `loggi-flow`, não é
este repo). **Revisão:** 2026-12-02.
