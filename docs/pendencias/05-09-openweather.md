# 5.9 — OpenWeather parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: RESOLVIDO no código — o produtor que a seção de 2026-12-02 dava como inexistente foi
  criado depois: `supabase/functions/sync-risk-zones` grava `risk_zones` (`:137` e `:147`), agendado por
  `supabase/migrations/20261203220000_risk_zones_produtor.sql:46`, e o consumidor está ligado em
  `src/pages/MapaRotas.tsx:28,73`. O interruptor de custo é a flag `weather_risk_enabled`
  (`sync-risk-zones/index.ts:55-70`): desligada, nenhuma consulta de clima sai. Única pendência segue a
  `OPENWEATHER_API_KEY` real. Retrato de 2026-12-02 abaixo, superado.
- **Status**: RESOLVIDO no código (2026-12-04) — produtor, consumidor e filtro de vencidas ligados; única pendência é a `OPENWEATHER_API_KEY` real (hoje placeholder, provado em produção)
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

## Execução 2026-12-03 — produtor criado e ligado

**O que faltava**: `risk_zones` tinha consumidor (mapa) e nenhum produtor. Agora existe.

- **Produtor** `supabase/functions/sync-risk-zones/index.ts` (deployada em produção): lê até 20 pontos de
  `entregas` com `latitude`/`longitude` e status diferente de `entregue`/`finalizado` (mesmo filtro de
  `useDeliveryRoutes`), agrupa por coordenada arredondada em 3 casas (~110 m), chama `getWeather`
  (`_shared/weather.ts`) e grava as zonas com `expires_at`. Antes de gravar, apaga as vencidas. Só aceita
  `POST` + `x-internal-secret`/`Bearer service_role` (`verify_jwt = false` em `supabase/config.toml`).
- **Regra clima→risco** isolada em `supabase/functions/_shared/riskZoneFromWeather.ts`: chuva
  > =2,5/>=7,5/>=15 mm/h e vento >=10/>=17/>=25 m/s sobem a severidade para medium/high/critical; trovoada
  > sobe para high; sem risco devolve `null` (nenhuma zona). Ação sugerida e TTL (2h para high/critical, 4h
  > para medium) saem da mesma função.
- **Migration** `supabase/migrations/20261203220000_risk_zones_produtor.sql` (rollback em
  `supabase/rollbacks/`), **aplicada** (HTTP 201) e registrada em
  `supabase_migrations.schema_migrations`: índice único `(center_lat, center_lng)` (o upsert usa
  `ON CONFLICT`), índice `expires_at DESC` e cron `risk-zones-sync` (`7,37 * * * *`). A constraint de
  severidade já aceitava `low/medium/high/critical` — conferido em produção, não foi tocada.
- **Consumidor**: `src/pages/MapaRotas.tsx` deixou as 2 zonas fixas (`-46.6333, -23.5505`) e passa a usar
  `useMapWeatherSync()`; `critical` é mapeado para `high` porque `MapboxMap` só desenha 3 níveis.
  `useMapWeatherSync` ganhou o filtro `expires_at.is.null,expires_at.gt.<agora>` (antes trazia zona vencida)
  e devolve `expiresAt`.
- **Testes**: `tests/contracts/risk-zones-produtor.spec.ts` (9 casos: escala da regra, produtor agendado,
  POST/405, tela sem zona fixa) e `src/hooks/logistics/useMapWeatherSync.test.tsx` (filtro de validade e
  mapeamento `critical`). Ambos verdes.

**Verificado em produção** (2026-12-03):

- Function respondeu `{"success":true,"pontos_avaliados":0,...}` com `entregas` vazia (`count(*)` = 0) e
  `{"pontos_avaliados":1,"clima_indisponivel":1,"zonas_risco":0}` depois de inserir 1 entrega de teste (a
  entrega de teste foi apagada em seguida — `restantes = 0`).
- **`OPENWEATHER_API_KEY` NÃO está configurada** em produção: cada ponto volta como `clima_indisponivel` e
  nada é gravado. A chave não está no arquivo de credenciais nem no Vault (`anon_key`,
  `internal_fn_secret`, `project_url`, `service_role_key`, `src_service_key`). O item 2 do "Falta" (chave
  ativa) **segue aberto e depende do dono** — o produtor está pronto para ela.
- **NÃO VERIFICADO**: desenho da zona no mapa com clima real (impossível sem a chave).

## Conferência final em produção (2026-12-04)

Os itens 1, 2 e 3 da lista "segue do dono" acima **já estão feitos** e conferidos no código e no deploy:

| Item                      | Estado        | Evidência                                                                                                   |
| ------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------- |
| 1. Produtor de dado       | **feito**     | `supabase/functions/sync-risk-zones/index.ts` + cron `risk-zones-sync` gravam `risk_zones` com `expires_at` |
| 2. Consumidor ligado      | **feito**     | `src/pages/MapaRotas.tsx:69` usa `useMapWeatherSync()`; as 2 zonas fixas de São Paulo não existem mais      |
| 3. Filtro de zona vencida | **feito**     | `src/hooks/logistics/useMapWeatherSync.ts:33` — `.or('expires_at.is.null,expires_at.gt.<agora>')`           |
| 4. `OPENWEATHER_API_KEY`  | **BLOQUEADO** | ver abaixo                                                                                                  |

**Item 4 medido em produção** (2026-12-04, chamada real):

```
POST /functions/v1/get-weather-data {"lat":-23.55,"lon":-46.63}
{"lat":-23.55,"lon":-46.63,"available":false,
 "summary":"Clima não avaliado (OPENWEATHER_API_KEY ausente)"}
```

E o secret é placeholder: `OPENWEATHER_API_KEY` tem o digest
`5c6bf8d4…` — o **mesmo de 13 secrets** do projeto (Bitrix, Lalamove, Aticket etc.). Sem a chave real o
produtor grava zero zonas e o mapa fica sem camada de risco. Não há código pendente nesta ficha: falta
apenas a credencial.
