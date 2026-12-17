# Auditoria cética — Plano Google Maps, etapas 141-150

**Commit-base:** `2850362` (main, 2026-11-27) · **Método:** releitura de cada etapa inteira em
`docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md:1251-1331`, busca por efeito (não só por nome) no código atual
(`src/`, `supabase/functions/`, `tests/`, `scripts/`, `.github/`), no snapshot vivo do banco
(`origin/contexto:docs/contexto/supabase/`) e em `docs/qa/03-ACHADOS.md` / `docs/qa/05-PROGRESSO.md`.

Um agente anterior classificou as 10 etapas. Este é um segundo agente, cético, que tentou refutar cada
veredito conferindo as fontes por conta própria. Resultado: **concordo com os 10 vereditos** — nenhum
IMPLEMENTADO falso, nenhum NAO_IMPLEMENTADO falso encontrado sob outro nome.

## Fato comum a todas as etapas 141-150

Não existe nenhuma camada de provedor Google Maps no repositório:
`grep -rniE "google.*maps|maps\.googleapis|mapProvider|map_provider" src/ supabase/functions/ tests/ scripts/ .github/`
não acha nada. `git log --all -i --grep="google"` só traz `5557598` (#267), que apenas adiciona o arquivo
do plano. Logo, nada das Fases 1-14 (001-140) foi implementado, e qualquer etapa de 141-150 que dependa de
testar/observar/revisar essa camada não tem objeto ainda.

## Vereditos

### GMAPS-141 — Testes unitários → **NAO_IMPLEMENTADO** (concordo)
Sem adaptador, gateway ou guarda de custo/licença para testar (busca acima, vazia). `graphify query`
confirma: nenhum nó de provedor Google no grafo. Único commit sobre Google é `5557598` (#267), só o plano.
**Falta:** criar a camada de provedor (Fases 1-2) e só então escrever testes unitários com respostas
simuladas, mantendo `npm run test:coverage` (`.github/workflows/ci.yml:83`).

### GMAPS-142 — Testes de contrato do gateway → **NAO_IMPLEMENTADO** (concordo)
`tests/contracts/` (65 specs, listados) não tem nenhum de geocodificação/mapa/rota de provedor; a única
menção de `geocode-address` é contagem de CORS em `tests/contracts/cors-onda5.spec.ts:30`. Não há gateway
de mapa para ter contrato. **Falta:** criar o gateway e um spec por operação em `tests/contracts/`.

### GMAPS-143 — Testes ponta a ponta → **NAO_IMPLEMENTADO** (concordo)
`tests/e2e/` só tem `README.md`, `critical-paths.spec.ts`, `dashboard.spec.ts`, `helpers.ts` — nenhum fluxo
de mapa/rastreio/endereço. **Falta:** os 5 fluxos Playwright citados no plano, via `workflow_dispatch`.

### GMAPS-144 — Observabilidade e painel de custo → **NAO_IMPLEMENTADO** (concordo)
Sem provedor Google, não há tag de provedor/SKU no Sentry nem painel de custo. Os painéis de gateway que
existem são só da Rodonaves (`src/components/rodonaves/RTEGatewayHealthPanel.tsx`,
`src/lib/rodonaves/gatewaySLO.ts`) — confirmado por `graphify query "google maps provider gateway"`, que só
devolve esses nós da Rodonaves/Mapbox. **Falta:** tudo, depende da camada de provedor existir primeiro.

### GMAPS-145 — Revisão de segurança → **PARCIAL** (concordo)
Confirmado: `escapeHtml()` em `src/components/map/MapboxMap.tsx:11`, usado nos `setHTML` em `:462` e `:523`
(label do popup), do commit `72c8379` (PR #309, "fix: etapas 291-293"). CORS de `geocode-address` contado
em `tests/contracts/cors-onda5.spec.ts:30`. Mas `tests/security/` só tem `integrations-access.spec.ts` e
`rls-access.spec.ts` (`npm run test:security` = `vitest run tests/security/`, `package.json:24`) — sem caso
de mapa/popup/gateway. Restrição de chave em produção: **NÃO VERIFICADO** (não há chave Google).
**Falta:** casos de RLS/limite de requisição/CORS do gateway de mapa e um teste de injeção no popup em
`tests/security/`; conferir a chave quando ela existir.

### GMAPS-146 — LGPD da localização do motorista → **PARCIAL** (concordo)
O cron 51 `nexus_partition_retention` já descarta partições de `rastreamento_historico` com 12 meses
(`origin/contexto:docs/contexto/supabase/cron.md:13`); a tabela tem `driver_id`, `driver_name`, `latitude`,
`longitude` (`.../tables/public/rastreamento_historico.md`). Mas `docs/LGPD_COMPLIANCE.md` (17 linhas) não
cita motorista/localização/rastreamento/retenção (grep vazio), `supabase/functions/lgpd-erase-user/index.ts`
só toca `user_roles` (:39), `profiles` (:66) e `audit_logs` (:102) — sem dados de motorista. Conferi a
alegação de que a página de motorista da Fase 9 (etapa 081, GPS com consentimento) não existe:
`src/pages/RastreamentoMotorista.tsx` existe, mas é a tela do **operador** acompanhando o motorista via
Lalamove (consulta `coletas`/`useLalamoveTracking`, sem captura de GPS nem consentimento do motorista) — não
é a PWA do motorista que a etapa 081 pede. Confirma o veredito. **Falta:** base legal/finalidade/prazo em
`docs/LGPD_COMPLIANCE.md`; a página 081 ainda não existe para ter consentimento; incluir dados de motorista
em `lgpd-erase-user`.

### GMAPS-147 — Desempenho → **PARCIAL** (concordo)
Teto de 8 MB confirmado em `.github/workflows/ci.yml:112-118` (`du -sk dist/assets`, `exit 1` se > 8192).
Mapa já é lazy: `src/App.tsx:38` (`const MapaRotas = lazy(() => import("./pages/MapaRotas"))`). Mas só há um
provedor (Mapbox) para carregar sob demanda — não há medição registrada do tempo de abertura.
**Falta:** carregar SDK por provedor sob demanda (depende da camada de provedor) e medir/registrar o tempo
de abertura antes/depois.

### GMAPS-148 — Guia de incidente → **NAO_IMPLEMENTADO** (concordo)
`docs/INCIDENT_PLAYBOOK.md` existe mas `grep -i 'mapa|map|geo|provedor'` nele não acha nada.
**Falta:** os 4 cenários (provedor fora do ar, cota estourada, chave vazada, cobrança inesperada) e o passo
de troca manual de provedor.

### GMAPS-149 — Entrada em produção por etapas → **NAO_IMPLEMENTADO** (concordo)
Sem integração Google nem feature flag de provedor (mesma busca vazia do topo). Geocodificação ainda usa
Nominatim/ViaCEP/Photon (`supabase/functions/geocode-address/index.ts`). **Falta:** depende das Fases 1-14;
aprovação do dono do custo e da chave (etapas 001 e 010) é pré-requisito.

### GMAPS-150 — Revisão pós-implantação → **NAO_IMPLEMENTADO** (concordo)
Não há implantação do Google para revisar. `docs/qa/03-ACHADOS.md:1885` confirma, para
`PLANO_GOOGLE_MAPS...:11`: *"Estado: plano. Nenhuma etapa executada"* — nota de crédito do plano de QA,
listando os 6 planos `PLANO_*_150/190_ETAPAS.md` como honestos sobre isso. `git log --all -i --grep=google`
só traz `5557598` (#267). **Falta:** depende da 149; relatório de 30 dias de custo real x previsto (etapa
010), precisão de endereço/ETA/aderência a roteiro, e reavaliação de `ESTADO_ATUAL.md`.

## Observação lateral (não muda veredito)
`AGENTS.md` fala em "10 required checks obrigatórios" (confirmado pelo baseline
`scripts/ci/github-settings-baseline.json`: Security Scan, Lint, Type Check, Warning Budget Gate,
Unit & Integration Tests, Build Artifact, quality-gate, Security Audits, Agents Docs Integrity, Contratos da
automação local), mas `docs/agentes/github-ci.md:46` ainda diz "9 checks verdes" — documentação
desatualizada, fora do escopo desta auditoria, para corrigir em outro PR.
