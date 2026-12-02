# 5.9 — OpenWeather parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: PARCIAL (reconciliação 2026-11-29; ver "Execução 2026-12-02" no fim — consumo morto removido, feature segue sem produtor de dado)
- **Evidência (2026-11-29)**: Confirmado: supabase/functions/_shared/weather.ts:1-6 declara explicitamente 'Clima real via OpenWeather — substitui o rótulo fixo' e usa safeFetch contra api.openweathermap.org; comentário interno cita get-weather-data como mesma fonte. predict-delays/index.ts:8,192,200 e ai-logistics-assistant/index.ts:7,160-165 chamam getWeatherForRoutes e usam o resultado no prompt/dados — resolve exatamente a falha 3.24/3.25 do audit original (clima fixo). git log confirma a33c675 (#251, 'clima real OpenWeather nas functions de IA') e 1ca9d74 (#539, placeholder de secret). Continua aberto: `grep -rn get-weather-data src/ supabase/functions/` só retorna APIDocumentation.tsx:68 (doc) e o próprio teste da function — nenhum chamador funcional. useMapWeatherSync.ts:21-22 só faz `.from('risk_zones').select('*')`; LogisticsMapWidget.tsx:49,72 monta o hook mas ele não traz nenhum dado OpenWeather. scripts/ops/set_missing_secrets.sh:43 lista OPENWEATHER_API_KEY como secret esperado, mas sem Management API habilitada não há como confirmar se está configurado em produção.
- **Falta (2026-11-29)**: 1) Decidir se useMapWeatherSync/LogisticsMapWidget deve consumir get-weather-data (hoje só mostra risk_zones) — ligar ou documentar/renomear. 2) Confirmar OPENWEATHER_API_KEY ativa em produção via chamada real a predict-delays ou get-weather-data que devolva available:true.

## Execução 2026-12-02 — consumo morto de `risk_zones` removido do dashboard

- **Status**: PARCIAL (o desperdício foi fechado; a feature "zonas de risco no mapa" continua **inexistente por falta de produtor de dado**).
- **Decisão (como dev sênior)**: não desenhar a camada; tirar o consumo morto. Justificativa medida no banco oficial
  `jvfhclubfpxrtrrazrgr` (MCP, só SELECT, 2026-12-02):
  - `SELECT count(*) FROM public.risk_zones` → **0 linhas**.
  - Colunas existem e seriam desenháveis (`center_lat`, `center_lng`, `radius` float8 NOT NULL, `severity`, `cause`,
    `suggested_action`, `expires_at`) — ou seja, o problema **não** é o formato do dado.
  - `SELECT policyname, cmd FROM pg_policies WHERE tablename='risk_zones'` → **1 policy, só `SELECT`**
    ("Users can view risk zones", `auth.role() = 'authenticated'`). **Não existe policy de INSERT**: o app não tem como
    gravar zona nenhuma.
  - `grep -rn "risk_zones" supabase/functions/` → **nenhuma ocorrência**: nenhuma edge function (nem as de OpenWeather,
    `_shared/weather.ts` / `get-weather-data`) escreve nessa tabela.
  - Conclusão: desenhar a camada entregaria uma feature vazia para sempre (consumidor sem produtor), então o que sobrou
    foi retirar o custo. `risk_zones` **está** na publication `supabase_realtime`
    (`supabase/migrations/20260831130000_index_dedupe_and_realtime.sql:48`, confirmado em
    `src/hooks/data/useRealtime.tsx:79-85`), isto é, o canal funcionava — o custo era real, não um canal morto.
- **Feito**:
  - `src/components/dashboard/LogisticsMapWidget.tsx`: removidos o import e a chamada `useMapWeatherSync()` (ex-linhas 49 e 72).
    Era 1 `SELECT * FROM risk_zones` + 1 canal realtime de INSERT **por aba aberta do dashboard** (`src/pages/Index.tsx:265`),
    com o retorno jogado no lixo (`grep riskZones` no widget não dava nenhuma ocorrência).
  - `src/hooks/logistics/useMapWeatherSync.ts`: hook **mantido** (não é código morto a prazo — ver "Segue do dono" item 2) com
    JSDoc dizendo a verdade: **o nome mente, ele não busca clima nenhum**, só lê `risk_zones`.
  - `src/components/dashboard/LogisticsMapWidget.test.tsx` (novo): tranca a regressão — o widget não pode consultar
    `risk_zones` nem abrir canal `risk-zones-*` ao montar.
- **Evidência de teste** (falha sem o fix, passa com ele):
  - Com o fix: `npx vitest run src/components/dashboard/LogisticsMapWidget.test.tsx` → `Test Files 1 passed (1) / Tests 2 passed (2)`.
  - Reintroduzindo a chamada do hook só para medir: `Tests 2 failed (2)` —
    `AssertionError: expected [ 'risk_zones' ] to not include 'risk_zones'` e
    `expected [ 'risk-zones-changes-mx68h41d-2' ] to have a length of +0 but got 1`.
  - Caminho inteiro: `npx vitest run src/hooks/logistics/ src/components/dashboard/` → `Test Files 6 passed (6) / Tests 26 passed (26)`.
  - `npx eslint` nos 3 arquivos → `0 errors`, 2 warnings, os **dois pré-existentes** e idênticos ao HEAD
    (`react-hooks/set-state-in-effect`: 1 em `useMapWeatherSync.ts` — era linha 50, virou 63 por causa do comentário —
    e 1 em `LogisticsMapWidget.tsx`, no efeito de foco que já existia). O teste novo entra com 0 warning: saldo zero no
    orçamento de lint.
  - `npx tsc --noEmit` → sem erro nos arquivos tocados (saída vazia).
- **Segue do dono (em ordem, para a feature existir de verdade)**:
  1. **Produtor de dado**: nada escreve `risk_zones`. Precisa de uma edge function (ou cron) que transforme o clima real do
     OpenWeather — `supabase/functions/_shared/weather.ts` já traz os dados — em linhas de `risk_zones`, com `expires_at`
     preenchido. Sem isso não há zona de risco nenhuma, em mapa nenhum.
  2. **Consumidor certo já existe e está com dado falso**: `src/components/map/MapboxMap.tsx:360-440` tem a camada de zonas
     de risco pronta (círculo + rótulo por severidade), e `src/pages/MapaRotas.tsx:66-76` a alimenta com **2 zonas
     hardcoded** (`center: [-46.6333, -23.5505]`, etc.). O lugar de ligar `useMapWeatherSync` é ali, trocando o array fixo
     pelo hook — fora do escopo desta execução.
  3. Ao ligar, filtrar `expires_at` (o hook hoje traz zona vencida: `select('*')` sem filtro) e decidir o rename do hook
     (`useRiskZones`), que obriga a mexer em `src/hooks/index.ts:130`.
  4. Confirmar `OPENWEATHER_API_KEY` ativa em produção (item que já estava aberto na ficha) — **NÃO VERIFICADO** aqui:
     exige invocar `predict-delays`/`get-weather-data` em produção, fora do escopo desta tarefa.
