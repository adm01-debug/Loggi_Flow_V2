# E1 — Planos Google Maps (150) e UX/Navegação (200): planejado × código atual

- **Base:** `main` @ `ac9d6bb` (2026-12-05). Somente leitura. Sem navegador e sem banco ao vivo (itens de banco na última seção).
- **Fontes lidas:** `docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md`, `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md`, as 15 auditorias `docs/audit/2026-11-29_auditoria_ux_*.md`, `docs/audit/2026-11-29_auditoria_gmaps_131-140.md`, `docs/qa/09-AUDITORIA-GMAPS-141-150.md` e `docs/audit/2026-12-05_backlog_docs_vs_realidade.md`.
- **Regra de status usada:** NÃO INICIADO = nada feito rumo à etapa (mesmo que o bug que ela corrige siga vivo, descrito no "Efeito"). ERRADO = existe código ou documento dizendo que a coisa funciona e ela não funciona, ou mostra dado falso. BLOQUEADO = depende de conta/custo Google Cloud ou Mapbox, de produto pré-lançamento, ou de decisão/ação do dono.
- **Fato que vale para o plano Google inteiro:** não há nenhuma linha de Google Maps nem camada de provedor no código. `grep -rniE "maps\.googleapis|google_maps|mapProvider|map_provider|maps-gateway|MapCanvas|useMapProvider" src supabase tests scripts .github index.html` → vazio. A única referência é `.env.example:21-22` (`VITE_GOOGLE_MAPS_API_KEY=your-google-maps-key`). Nenhuma tabela do plano existe nas migrations (`locais_operacao`, `geo_cache`, `map_provider_settings`, `map_usage_events`, `postgis`, `place_id`, `distancia_km` → 0 arquivos em `supabase/migrations`).

## Resumo

| Status | Google Maps (150) | UX/Navegação (200) | Total (350) |
|---|---|---|---|
| IMPLEMENTADO | 0 | 4 | 4 |
| PARCIAL | 10 | 39 | 49 |
| ERRADO | 6 | 8 | 14 |
| INICIADO-ABANDONADO | 1 | 3 | 4 |
| NÃO INICIADO | 42 | 144 | 186 |
| BLOQUEADO | 91 | 2 | 93 |
| OBSOLETO / DESCOMISSIONAR | 0 | 0 | 0 |

**Os 10 itens de maior impacto no negócio**

1. **XSS no balão do mapa de rastreamento (GMAPS-046/145).** `src/pages/RastreamentoRealTime.tsx:139,142` põem `shipment.destino` e `statusLabel` crus em `popupHTML`, que vai direto para `setHTML` em `src/components/map/mapboxMarkers.ts:104-105`. Um destino com código malicioso roda no navegador do operador. A auditoria `09-AUDITORIA-GMAPS-141-150.md` deu a etapa 145 como PARCIAL/corrigida; não está.
2. **Cotação Lalamove com coordenada 0,0 (GMAPS-091).** `src/pages/CotacaoMultiCanal.tsx:297-298` manda `lat: 0, lng: 0` e `lalamove-api/index.ts:118` repassa. A cotação sai errada ou falha em silêncio.
3. **Mapa de Rotas mostra telemetria fictícia (GMAPS-070).** `src/pages/MapaRotas.tsx:167-186` lê batimento cardíaco de `bio_sync_telemetry` e dispara "BIOSYNC_CRITICAL"; `:290-292` marca anomalia em todo 5º ponto. O operador recebe alarme falso.
4. **Autopreenchimento de CEP bloqueado pela CSP (GMAPS-007/038).** `MECepAutoFill.tsx:27` e `RTECepAutoFill.tsx:32,48` chamam `viacep.com.br` do navegador, mas o `connect-src` de `index.html:6` não libera esse domínio. NÃO VERIFICADO em navegador. O servidor já consulta o ViaCEP (`rodonaves-api/index.ts:346`, `geocode-address/index.ts:72`), então dá para reaproveitar.
5. **O mapa mostra coisas que não existem (GMAPS-040, 045, 112).** Entrega sem coordenada vira pino no centro do estado (`useDeliveryRoutes.tsx:41-68,195-204`). O botão de trânsito procura uma camada que o estilo não tem (`MapboxMap.tsx:245-261`). A "camada de clima" é um retângulo fixo entre SP e RJ (`MapboxMap.tsx:272-293`).
6. **Versão nova recarrega a página sozinha (UX-125).** `vite.config.ts:71` usa `registerType: "autoUpdate"`, e `UpdatePrompt.tsx:16-20` recarrega no `controllerchange` sem o usuário clicar. Formulário aberto é perdido. NÃO VERIFICADO em navegador. A auditoria de 11-29 deu como IMPLEMENTADO.
7. **Trabalho digitado é perdido em vários caminhos (UX-075, 076, 178).** Clicar no menu descarta o formulário, porque a guarda de navegação interna é um comentário vazio (`useConfirmExit.ts:20-26`). Esc e clique fora também descartam: não há `onEscapeKeyDown` nem `onInteractOutside` em nenhum lugar. A sessão expirada chama `signOut()` direto (`useSessionTimeout.ts:75`).
8. **Exclusão em um clique, inclusive física (UX-071/072).** Isso acontece em `Notificacoes.tsx:316`, `AdminADR.tsx:290` (que faz `.delete()` em `:103`), `AlertasCusto.tsx:538`, `WebhookManager.tsx:141` e `ScheduledReportsManager.tsx:339`. O `ConfirmProvider` está pronto e não é montado em lugar nenhum.
9. **Atalhos que atrapalham (UX-023, 131, 132).** Alt+N troca de tela no meio da digitação, porque `useKeyboardShortcut` não checa o foco (`useKeyboardShortcuts.ts:112-129`). Alt+← tem dois ouvintes e volta duas telas (`Header.tsx:47` + `useKeyboardShortcuts.ts:206-214`). Ctrl+K abre duas buscas (`GlobalSearch.tsx:43`, `SearchCommand.tsx:36`).
10. **A navegação polui a tabela de eventos de segurança (UX-013/014/196).** São 7 instâncias de `useNavigationHistory` (`App.tsx:135`, `Header.tsx:38`, `MobileBottomNav.tsx:109`, `PageBackButton.tsx:19`, `Breadcrumbs.tsx:137`, `RecentlyVisited.tsx:17`, `PageTransition.tsx:36`), e cada uma grava `page_view` em `security_events` (`useNavigationHistory.tsx:113-118`). A auditoria de segurança fica cheia de ruído.

---

## Tabela 1 — Plano Google Maps (GMAPS-001 a 150)

Fonte = `docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md:<linha do cabeçalho da etapa>`.

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência (arquivo:linha) | Efeito no negócio (curto) |
|---|---|---|---|---|---|
| GMAPS-001 | Projeto Google Cloud com faturamento | :100 | BLOQUEADO | Conta e custo são do dono (premissa 18, :53). Não há código Google (busca vazia no topo) | Sem conta, nada do plano Google anda |
| GMAPS-002–005 | APIs por lote, chaves separadas, segredos, cotas e alertas | :108–:134 | BLOQUEADO | Dependem da 001. `.env.example:22` só tem o placeholder `your-google-maps-key` | — |
| GMAPS-006 | Tirar `.env` do repo público, revogar Mapbox, gitleaks | :142 | PARCIAL | `git ls-files .env` vazio (só `.env.example`). Token Mapbox revogado e `get-mapbox-token` removida (`docs/agentes/integracoes.md:64`; função ausente em `supabase/functions/`). gitleaks usa as regras padrão (`.gitleaks.toml:4-5`), mas a allowlist ignora o caminho `\.env$` (`.gitleaks.toml:12`). Token antigo respondendo 401: NÃO VERIFICADO | Um `.env` commitado com chave Google passaria pelo scanner |
| GMAPS-007 | Atualizar CSP (Google, Mapbox, ViaCEP) | :150 | NÃO INICIADO | `index.html:6`: `connect-src` sem `viacep.com.br`; chamadas do navegador em `MECepAutoFill.tsx:27` e `RTECepAutoFill.tsx:32,48` | CEP não preenche sozinho no cadastro (bloqueio da CSP NÃO VERIFICADO em navegador) |
| GMAPS-008 | ADR "provedores de mapa alternáveis" | :158 | NÃO INICIADO | `docs/adr/` vai só até `0014-security-definer-rls-pattern.md` | — |
| GMAPS-009 | Corrigir docs desatualizadas (Mapbox ✅) | :166 | PARCIAL | `docs/agentes/integracoes.md:64` já está certo. `ESTADO_ATUAL.md:341,374` ainda dizem "get-mapbox-token implantada" e Mapbox ✅ | O documento de estado mente para o dono |
| GMAPS-010 | Simular volume e escolher modelo de cobrança | :174 | BLOQUEADO | Decisão de teto de custo do dono; a medição depende de dados em produção | — |
| GMAPS-011 | Contrato único de provedor `src/lib/maps/` | :184 | NÃO INICIADO | `src/lib/maps/` não existe | — |
| GMAPS-012 | Tabela `map_provider_settings` [DDL] | :192 | NÃO INICIADO | 0 ocorrências em `supabase/migrations` | — |
| GMAPS-013–014 | Hook `useMapProvider` e tela "Provedor de mapas" | :200–:208 | NÃO INICIADO | Busca vazia | — |
| GMAPS-015 | Edge `maps-gateway` (JWT, rate-limit, CORS) | :216 | NÃO INICIADO | Gateway inexistente. O D19 já está meio resolvido: `geocode-address/index.ts:4,120` usa `getCorsHeaders`, sem checar usuário no código | — |
| GMAPS-016 | Medidor `map_usage_events` [DDL] | :225 | NÃO INICIADO | 0 ocorrências | Não há como medir custo de mapa |
| GMAPS-017 | Guarda de custo automática | :233 | BLOQUEADO | [CUSTO]; depende de 012/016 | — |
| GMAPS-018–020 | Guarda de licença, `MapCanvas` com 3 adaptadores, suíte de contrato | :241–:257 | NÃO INICIADO | `MapboxMap.tsx` segue único, sobre MapLibre (`src/components/map/MapboxMap.tsx`) | — |
| GMAPS-021 | Cadastro de pontos de origem `locais_operacao` [DDL] | :267 | NÃO INICIADO | Origem fixa no centro de SP: `src/lib/centroDistribuicao.ts:17` (`CD_PADRAO`) | Rotas e distâncias partem do lugar errado |
| GMAPS-022–026 | Coordenadas em clientes/fornecedores/coletas, custo de frete interno, `geo_cache`, PostGIS [DDL] | :275–:307 | NÃO INICIADO | Em `src/integrations/supabase/types.ts` só `entregas`, `rastreamento_alertas` e `rastreamento_historico` têm `latitude` | — |
| GMAPS-027–029 | Revalidação de coordenadas, RLS das tabelas novas, sincronizar `types.ts` | :315–:331 | NÃO INICIADO | Dependem de 012–026 | — |
| GMAPS-030 | Geocodificar a base existente | :339 | BLOQUEADO | [CUSTO]. O D6 continua: a geocodificação em lote roda no navegador (`src/hooks/logistics/useDeliveryRoutes.tsx:207-230`) | Abrir o mapa dispara geocodificação no browser do usuário |
| GMAPS-031 | Geocoding API no gateway | :349 | BLOQUEADO | Chave Google | — |
| GMAPS-032 | Geocodificação reversa (arrastar pino) | :357 | NÃO INICIADO | Nenhum "reverse" no geocoder (`supabase/functions/geocode-address/index.ts`) | — |
| GMAPS-033 | Address Validation API | :365 | BLOQUEADO | [CUSTO] | — |
| GMAPS-034 | Selo de confiança do endereço | :373 | NÃO INICIADO | O D5 continua: a "confiança" é a popularidade OSM (`geocode-address/index.ts:62`) ou o valor fixo 0.4 (`:115`) | Endereço impreciso parece confiável |
| GMAPS-035–037 | Autocomplete Places, UI Kit, Place Details | :381–:397 | BLOQUEADO | Places API (chave/custo) | — |
| GMAPS-038 | Consulta de CEP pelo servidor | :405 | NÃO INICIADO | Componentes ainda chamam o ViaCEP do navegador (`MECepAutoFill.tsx:27`, `RTECepAutoFill.tsx:32,48`); o servidor já faz a mesma consulta (`rodonaves-api/index.ts:346`) | Ver GMAPS-007 |
| GMAPS-039 | Fila de endereços problemáticos | :413 | NÃO INICIADO | Sem tela | — |
| GMAPS-040 | Fim do pino falso | :421 | NÃO INICIADO | `useDeliveryRoutes.tsx:41-68` (centro por UF) e `:195-204` (`deslocamentoEstavel`); `geocoded:false` não tem consumidor fora do hook | O mapa mostra entrega onde ela não está |
| GMAPS-041–044 | Maps JS, estilo na nuvem, marcadores avançados, agrupamento | :431–:455 | BLOQUEADO | Chave Google. Não há agrupamento de marcadores nem no MapLibre atual (`grep cluster src` → vazio) | — |
| GMAPS-045 | Trânsito real | :463 | ERRADO | O botão existe e liga/desliga camadas com "traffic" no id (`MapboxMap.tsx:245-261`), que o estilo Carto não tem | O botão "trânsito" não mostra trânsito |
| GMAPS-046 | Rotas reais e popups seguros | :471 | ERRADO | Popup: `RastreamentoRealTime.tsx:139,142` → `mapboxMarkers.ts:104-105` (`setHTML(mk.popupHTML)`); `escapeHtml` só cobre o popup padrão (`mapboxMarkers.ts:115`). Arcos e "rerouting" visual: `MapboxMap.tsx:491-518` | XSS no operador; o desvio por risco é desenho, não rota |
| GMAPS-047–050 | Street View, componentes web, 3D, Map Tiles | :479–:503 | BLOQUEADO | Google (049 e 050 também [CUSTO]/[AVALIAR]) | — |
| GMAPS-051–060 | Paridade Mapbox (conta, adaptador, geocoding, rotas, matriz, otimização, isócronas, map matching, estilos, troca a quente) | :513–:585 | BLOQUEADO | Conta e token Mapbox (o token foi revogado, `integracoes.md:64`) | — |
| GMAPS-061–069 | Routes API, trânsito, ETA na entrega [DDL], pedágio, moto, alternativas, paradas, matriz, cache de rotas | :595–:659 | BLOQUEADO | Routes API (chave/custo). 063 também é [DDL] | — |
| GMAPS-070 | `MapaRotas` com dados reais | :667 | ERRADO | `src/pages/MapaRotas.tsx:167-186` (BPM de `bio_sync_telemetry`, toast "BIOSYNC_CRITICAL" a cada 5 s); `:290-292` (`isAnomaly: p.order % 5 === 0`) | Alarme falso e anomalia inventada na tela operacional |
| GMAPS-071 | Modelo de frota e roteiro [DDL] | :677 | NÃO INICIADO | Sem tabelas `veiculos`/`roteiros` | — |
| GMAPS-072–077 | Route Optimization (1 e vários veículos, janelas, capacidade, coleta+entrega, penalidades) | :685–:725 | BLOQUEADO | [CUSTO] Google | — |
| GMAPS-078–080 | Tela "Planejar roteiro", reotimização, planejado × realizado | :733–:749 | NÃO INICIADO | Dependem de 071–077 | — |
| GMAPS-081 | Página do motorista com GPS | :759 | NÃO INICIADO | Nenhum `getCurrentPosition`/`watchPosition` em `src`; `RastreamentoMotorista.tsx` é a visão do operador | Frota própria não aparece no mapa |
| GMAPS-082–083 | Geolocation API e Roads API/rumo real | :767–:775 | BLOQUEADO | Google. Rumo fixo de 45° (`RastreamentoRealTime.tsx:164`) | — |
| GMAPS-084, 086, 087 | Mobilidade/ativos, Navigation Connect, SDK nativo | :783, :799, :807 | BLOQUEADO | [AVALIAR]/[CUSTO]/[PRÉ-GA]; decisão do dono | — |
| GMAPS-085 | Abrir navegação no celular (Maps URLs, grátis) | :791 | NÃO INICIADO | Nenhum link `google.com/maps`/`waze` em `src` | — |
| GMAPS-088 | Cerca de chegada | :815 | NÃO INICIADO | Depende da 081 | — |
| GMAPS-089 | Comprovante de entrega com localização | :823 | PARCIAL | Upload de comprovante existe (`src/components/shipping/DeliveryReceiptUpload.tsx:35`), sem coordenada | O comprovante não prova onde foi feito |
| GMAPS-090 | Time Zone API | :831 | BLOQUEADO | Google. `useTimezone.tsx` usa o fuso do usuário, não o do destino | — |
| GMAPS-091 | Coordenadas validadas na cotação Lalamove | :841 | ERRADO | `CotacaoMultiCanal.tsx:297-298` (`lat: 0, lng: 0`); `lalamove-api/index.ts:118` repassa | Cotação Lalamove errada ou falha muda |
| GMAPS-092 | Escolha de transportadora com distância real | :849 | BLOQUEADO | Depende da matriz (068). Hoje decide por estado + peso: `smart-carrier-selection/index.ts:33,89,104` | — |
| GMAPS-093 | Regras de modal por distância [DDL] | :857 | NÃO INICIADO | Sem tabela/regra | — |
| GMAPS-094 | Área de mesmo dia com Isochrones | :865 | BLOQUEADO | [PRÉ-GA] | — |
| GMAPS-095 | Mapa de cobertura real ("quem atende este CEP") | :873 | PARCIAL | `src/components/freight/NexusCoverageMap.tsx:48-60` agrega rotas ativas por estado; não responde por CEP | — |
| GMAPS-096 | Custo do frete interno | :881 | NÃO INICIADO | Depende da 024 [DDL] | — |
| GMAPS-097–098 | Cotação com km/tempo; auditoria de frete por distância | :889–:897 | BLOQUEADO | Dependem de Routes/matriz | — |
| GMAPS-099 | Unidade de transportadora mais próxima | :905 | BLOQUEADO | Places. `RTESelfAttendance.tsx:176` só consulta unidade por ID | — |
| GMAPS-100 | Horário de funcionamento do destino | :913 | BLOQUEADO | [CUSTO] | — |
| GMAPS-101 | Rastreamento público com mapa e ETA | :923 | PARCIAL | `RastreamentoPublico.tsx:169-170,379` mostra status e data prevista; sem mapa e sem ETA ao vivo | O cliente vê só a data, não onde está |
| GMAPS-102–106 | Proteção da página pública, Static Maps, fachada, Embed, Aerial View | :931–:963 | BLOQUEADO | Chave/custo Google (106 [AVALIAR]) | — |
| GMAPS-107 | ETA e chegada por WhatsApp | :971 | PARCIAL | `supabase/functions/notify-client-status/index.ts:1-15,99` (ficha 05-05) avisa mudança de status atrás da flag `whatsapp_notifications_enabled`; sem ETA por rota nem "chegando". Credencial Evolution ausente (bloqueio 05-05) | Aviso só de status, e só se a credencial existir |
| GMAPS-108 | Confirmação de endereço pelo cliente | :979 | NÃO INICIADO | Sem link/tela | — |
| GMAPS-109–110 | Relatório com mapa estático; fotos do local | :987–:995 | BLOQUEADO | Static Maps / Places Photos | — |
| GMAPS-111 | Weather API (comparar com OpenWeather) | :1005 | BLOQUEADO | Decisão + chave Google; a chave OpenWeather também é placeholder (ficha 05-09) | — |
| GMAPS-112 | Camada de clima real no mapa | :1013 | ERRADO | `MapboxMap.tsx:272-293`: o polígono fixo `[-48,-24]…[-45,-22]` é desenhado como "clima" | O mapa mostra chuva inventada |
| GMAPS-113 | Zonas de risco com dados reais | :1021 | PARCIAL | `supabase/functions/sync-risk-zones/index.ts:3-124` grava `risk_zones` por clima com `expires_at` e apaga as vencidas; cron em `migrations/20261203220000_risk_zones_produtor.sql:36-55`; sem congestionamento | Depende da chave OpenWeather real |
| GMAPS-114–118 | Air Quality, Pollen, Elevation, Solar, gestão de vias | :1029–:1061 | BLOQUEADO | [AVALIAR]/[CUSTO]/Google | — |
| GMAPS-119 | Previsão de atraso com fatores reais | :1069 | PARCIAL | `predict-delays/index.ts:196-208` já usa clima real; "distancia" continua como fator sem dado (`:210`), que é o D14 | A IA pode citar distância que não recebeu |
| GMAPS-120 | Alertas de risco na rota | :1077 | NÃO INICIADO | Nenhum cruzamento rota × `risk_zones` (consumidores: `useMapWeatherSync.ts`, `useRealtime.tsx`) | — |
| GMAPS-121–122 | Datasets API; estilo orientado por dados | :1087–:1095 | BLOQUEADO | Google | — |
| GMAPS-123 | Mapas de calor | :1103 | INICIADO-ABANDONADO | `LogisticsMapWidget.tsx:81` (`const [showHeatmap] = useState(false)`, sem setter); camada pronta em `:767-800` que nunca liga | Recurso pronto, invisível |
| GMAPS-124–128 | Places Aggregate, Places Insights, Population, Street View Insights, Earth | :1111–:1143 | BLOQUEADO | [CUSTO]/[AVALIAR] | — |
| GMAPS-129 | Painéis por geografia (OTIF/SLA por município) | :1151 | NÃO INICIADO | `PainelOTIF.tsx`/`PainelSLA.tsx` sem recorte de cidade/UF (grep vazio) | — |
| GMAPS-130 | Estudo de localização de CD | :1159 | BLOQUEADO | Depende da matriz (068) | — |
| GMAPS-131 | Grounding com Google Maps no assistente | :1169 | BLOQUEADO | `ai-logistics-assistant/index.ts:237-245` chama o Gemini sem `tools`; depende da conta Google (001) | — |
| GMAPS-132–134 | MCP de agente, Code Assist, habilidades do Maps | :1177–:1193 | BLOQUEADO | Sem `.mcp.json`; dependem da 001 | — |
| GMAPS-135–140 | Kit agêntico, token agêntico, otimização/AI Studio, estilo por IA, resumos IA, Imagery Grounding | :1201–:1241 | BLOQUEADO | [PRÉ-GA]/[AVALIAR]/[CUSTO] | — |
| GMAPS-141–144 | Testes unitários, de contrato, E2E; observabilidade/painel de custo | :1251–:1275 | NÃO INICIADO | Sem objeto para testar. `tests/e2e/` só tem `build-monta`, `business-journeys`, `critical-paths`, `dashboard` | — |
| GMAPS-145 | Revisão de segurança (inclui injeção no popup) | :1283 | ERRADO | A auditoria 09 dá PARCIAL citando `escapeHtml`; o caminho `popupHTML` segue sem escape (ver 046). `tests/security/` não tem caso de popup | Documento diz "corrigido" e o XSS existe |
| GMAPS-146 | LGPD da localização do motorista | :1291 | PARCIAL | `docs/LGPD_COMPLIANCE.md` (43 linhas) não cita motorista; `lgpd-erase-user/index.ts:40,67,103` só apaga `user_roles`/`profiles`/`audit_logs`; retenção de 12 meses só no cron (ver banco) | Dado de localização sem base legal escrita |
| GMAPS-147 | Desempenho | :1299 | PARCIAL | Teto de 8 MB: `.github/workflows/ci.yml:117`; mapa carregado sob demanda: `src/App.tsx:38`; tempo de abertura nunca medido | — |
| GMAPS-148 | Guia de incidente de mapa | :1307 | NÃO INICIADO | `docs/INCIDENT_PLAYBOOK.md` sem "mapa/geo/provedor" (grep vazio) | — |
| GMAPS-149–150 | Entrada em produção e revisão pós-implantação | :1315–:1323 | BLOQUEADO | Dependem de tudo acima + custo aprovado | — |

---

## Tabela 2 — Plano UX/Navegação (UX-001 a 200)

Fonte = `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md:<linha da etapa>`.

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência (arquivo:linha) | Efeito no negócio (curto) |
|---|---|---|---|---|---|
| UX-001–007 | Registro único de rotas, geração de rotas/sidebar/bottom nav, um rótulo por rota, rótulos faltantes, rota com parâmetro legível | :184–:190 | NÃO INICIADO | `src/lib/routes.ts` não existe; `src/App.tsx:146-202` tem 61 `<Route>` manuais; `routeLabels` duplicado em `useNavigationHistory.tsx:14` e `Breadcrumbs.tsx:36` | Telas com título cru; o mesmo destino tem 3 nomes |
| UX-008–010 | Rota de layout única (3 lotes) | :191–:193 | NÃO INICIADO | `grep -rl "<MainLayout" src/pages` = 55 | Menu e cabeçalho remontam a cada tela |
| UX-011 | Páginas órfãs no shell | :194 | NÃO INICIADO | `PainelSLA.tsx` e `ExportacaoDados.tsx` sem `MainLayout` (grep vazio) | Duas telas sem menu nem Voltar |
| UX-012 | Fim do remount por rota | :195 | NÃO INICIADO | `App.tsx:139` (`key={location.pathname}`) | Lentidão; causa da UX-053/118/122 |
| UX-013–014 | Histórico em provider único; um `page_view` por navegação | :196–:197 | NÃO INICIADO | 7 chamadas (`App.tsx:135`, `Header.tsx:38`, `MobileBottomNav.tsx:109`, `PageBackButton.tsx:19`, `Breadcrumbs.tsx:137`, `RecentlyVisited.tsx:17`, `PageTransition.tsx:36`); insert em `useNavigationHistory.tsx:113-118` | Até 7 linhas em `security_events` por clique |
| UX-015–016 | Sidebar persistente; título da aba por rota | :198–:199 | NÃO INICIADO | `AppSidebar.tsx:203` (`useState(false)`); `document.title` só em `PainelSLA.tsx:103` e `ExportacaoDados.tsx:76` | — |
| UX-017 | Item ativo e seção aberta | :200 | PARCIAL | `aria-current` só na barra inferior (`MobileBottomNav.tsx:181`); sidebar sem | — |
| UX-018 | Itens sem permissão não aparecem | :201 | NÃO INICIADO | `/seguranca` na barra inferior sem filtro (`MobileBottomNav.tsx:100`); "Auditoria Nexus" fora da seção admin (`AppSidebar.tsx:163`), mas a rota é só admin (`App.tsx:191`) | Usuário comum clica e é jogado ao início |
| UX-019 | Redirect sem permissão explicado | :202 | NÃO INICIADO | `ProtectedRoute.tsx:110` (`<Navigate to="/" replace />`) | — |
| UX-020 | Duplicatas e nomes divergentes | :203 | NÃO INICIADO | `/audit-trail` em `AppSidebar.tsx:163` e `:194`; "Coletas Compras" (`:120`), "Dashboard SLA"/"Painel SLA" (`:93,95`) | — |
| UX-021–022 | ADR do Voltar; `goBack` confiável | :211–:212 | NÃO INICIADO | Sem ADR; `useNavigationHistory.tsx:141` e `useKeyboardShortcuts.ts:211` usam `window.history.length > 2` | — |
| UX-023 | Um só atalho Alt+← | :213 | NÃO INICIADO | Dois ouvintes: `Header.tsx:47` e `useKeyboardShortcuts.ts:206-214` | Alt+← volta duas telas |
| UX-024 | Login sem armadilha | :214 | NÃO INICIADO | `Auth.tsx:69,123,169` com `navigate("/")` sem `replace`; o `replace` de `:128` só troca "/" por "/" | Voltar depois do login cai no login |
| UX-025 | Voltar do header | :215 | PARCIAL | O botão existe no Header (`Header.tsx:105-112`), sem `aria-label` com o destino | — |
| UX-026–031 | `PageBackButton`, Voltar no celular, gesto de borda, 404, ErrorBoundary, ícone/texto padrão | :216–:221 | NÃO INICIADO | `PageBackButton.tsx:8` (`fallbackPath` não lido), `:21` (`null`); `MainLayout.tsx:95` duplica; `MobileBottomNav.tsx:151-164` (Voltar/Início no mesmo slot); `useTouchGestures.ts:34-37,50`; `NotFound.tsx:122` (`navigate(-1)`); `ErrorBoundary.tsx:83` (`history.back()`); "Voltar para Central_Node" em `RastreamentoRealTime.tsx:251` | Voltar inconsistente; link direto sai do app |
| UX-032–038 | Voltar em detalhe, com filtro, de wizard, fecha modal, direção da animação, estado desabilitado, após salvar | :222–:228 | NÃO INICIADO | Dependem do registro e das fases 4, 5 e 9; ver auditoria `ux_031-040` (código sem mudança) | — |
| UX-039 | Voltar na busca | :229 | IMPLEMENTADO | A busca é `CommandDialog` sobreposto, sem rota (`GlobalSearch.tsx`, `SearchCommand.tsx`; nenhum `path` de busca em `App.tsx`) | — |
| UX-040 | Links externos em nova aba com `noopener` | :230 | PARCIAL | Com `noopener`: `LogisticsMapWidget.tsx:1125`, `IntegracaoBitrix.tsx:256`. Sem: `MEEtiquetasPanel.tsx:80,89`, `CotacaoMultiCanal.tsx:447-450`, `PickupDetailsDialog.tsx:184-187`, `RotaResultsList.tsx:285` | A aba aberta pode controlar a aba do app |
| UX-041–044 | Voltar no rastreio público, com sessão expirada; testes; E2E | :231–:234 | NÃO INICIADO | `useSessionTimeout.ts:75` (`signOut` direto); sem testes de Voltar em `tests/e2e/` | — |
| UX-045–050 | Breadcrumb hierárquico, seção sem link falso, categorias, histórico fora da trilha, "recentes" único, histórico por usuário | :239–:244 | NÃO INICIADO | `Breadcrumbs.tsx:82-93` (`routeCategories`: Financeiro → `/custos`); dropdown de histórico na trilha; `recentPages` em localStorage | — |
| UX-051 | Breadcrumb no celular | :245 | NÃO INICIADO | Não há modo compacto; comportamento em 360px NÃO VERIFICADO | — |
| UX-052 | "Voltar ao topo" que aparece | :246 | ERRADO | `ScrollToTop.tsx:11,23` observa `window.scrollY`, mas quem rola é `#main-content` (`MainLayout.tsx:84`) | O botão nunca aparece |
| UX-053 | Posição de scroll por rota | :247 | ERRADO | `ScrollRestoration.tsx:8,15-17` vive dentro do `MainLayout`, que remonta a cada rota (`App.tsx:139`); `prevPathRef` nasce igual à rota nova e nunca salva | Voltar para a lista abre sempre no topo |
| UX-054–057 | Foco anunciado; `PageHeader` em todas (3 lotes) | :248–:251 | NÃO INICIADO | `PageHeader` em 3 páginas (`grep -rl PageHeader src/pages` = 3) | — |
| UX-058 | Landmarks sem duplicação | :252 | NÃO INICIADO | `<aside>` dentro de `<aside>` (`MainLayout.tsx:72` + `AppSidebar.tsx:233`); `<nav>` dentro de `<nav>` (`MainLayout.tsx:91` + `Breadcrumbs.tsx:173`); `nav` sem nome (`AppSidebar.tsx:322`) | Leitor de tela confuso |
| UX-059 | Skip link que funciona | :253 | ERRADO | `SkipLinks.tsx:11` aponta `id="search"`, que não existe em nenhum elemento (grep vazio) | O atalho "Ir para busca" falha em silêncio |
| UX-060–061 | Skip link com âncora real; mapa do site | :254–:255 | NÃO INICIADO | `SkipLinks.tsx:35` usa `<Button onClick>`; não há rota `/mapa` | — |
| UX-062 | Estado vazio que ensina o caminho | :256 | NÃO INICIADO | `EmptyState.tsx:13` aceita só uma `action`; nas listagens só aparece com `variant="error"` | — |
| UX-063–067 | ADR modal × rota; `useDialogParam`; modais no endereço (3 lotes) | :263–:267 | NÃO INICIADO | Sem `useDialogParam`; `useSearchParams` só em 3 telas | Não dá para mandar link de "editar cliente X" |
| UX-068–069 | Detalhe de entrega e de coleta com rota própria | :268–:269 | PARCIAL | Já há link compartilhável: `/rastreamento/:id` (`App.tsx:190`) e deep link `/central-rastreamento?entrega=|coleta=` (`CentralRastreamento.tsx:92-103`); não existem `/entregas/:id` nem `/coletas/:id` com Voltar para a lista | — |
| UX-070 | Detalhe de ocorrência com rota | :270 | NÃO INICIADO | Sem rota `/ocorrencias/:id` | — |
| UX-071 | Confirmação única (`ConfirmProvider`) | :271 | INICIADO-ABANDONADO | O provider só é reexportado (`ConfirmDialog.tsx:105`, `common/index.ts:34`); nenhum `<ConfirmProvider>` montado e nenhum `useConfirm(` chamado | Componente pronto, sem uso |
| UX-072 | Toda exclusão confirma | :272 | NÃO INICIADO | Um clique: `Notificacoes.tsx:316`, `AdminADR.tsx:290`, `AlertasCusto.tsx:538`, `WebhookManager.tsx:141`, `ScheduledReportsManager.tsx:339` | Clique errado apaga dado (o ADR é apagado de vez, `AdminADR.tsx:103`) |
| UX-073 | Exclusão com desfazer | :273 | NÃO INICIADO | `grep -i "desfazer\|undo"` sem uso | — |
| UX-074 | Ação em lote mostra quantos e quais registros | :274 | PARCIAL | `BulkActions.tsx:62` mostra só a contagem, não quais registros; usado em 10 telas | — |
| UX-075 | Saída protegida | :275 | PARCIAL | `useConfirmExit.ts:7-18` protege só F5 e fechar a aba; a navegação interna é comentário vazio (`:20-26`) | Clicar no menu descarta o formulário |
| UX-076–078 | Esc/clique fora conscientes; modal com nome acessível; sem modal sobre modal | :276–:278 | NÃO INICIADO | Nenhum `onEscapeKeyDown`/`onInteractOutside` fora de `ui/`; sem `DialogTitle` em `LevelUpModal.tsx`, `ImageUploader.tsx`, `OnboardingWizard.tsx`, `WelcomeModal.tsx` | Esc apaga o formulário preenchido |
| UX-079 | Painel de detalhe (`DetailSheet`) | :279 | INICIADO-ABANDONADO | `DetailSheet` sem uso fora do próprio arquivo e do barril | — |
| UX-080 | Modal utilizável no celular | :280 | PARCIAL | `ui/dialog.tsx:40-42` (largura, `max-h` e rolagem); sem tela cheia nem rodapé fixo | — |
| UX-081 | Foco inicial e retorno | :281 | PARCIAL | O Radix devolve o foco ao gatilho por padrão (`ui/dialog.tsx`); foco inicial não controlado (só 5 `autoFocus`/`onOpenAutoFocus` em `src`); NÃO VERIFICADO em navegador | — |
| UX-082–084 | Ação destrutiva com rótulo; erro dentro do modal; testes de modal | :282–:284 | NÃO INICIADO | Padrão "Confirmar" em `ConfirmDialog.tsx:39`; erro só em toast (`Clientes.tsx:244,274`) | Erro de rede some com o aviso |
| UX-085 | Inventário dos fluxos | :291 | NÃO INICIADO | Sem documento | — |
| UX-086–087 | Componente de etapas; progresso visível | :292–:293 | PARCIAL | `ui/stepper.tsx`/`StepProgress` usados só em `CotacaoMultiCanal.tsx:703` e `ImportacaoMassa.tsx` (2 de 8 fluxos) | — |
| UX-088–094 | Validação por etapa, voltar sem perder, rascunhos (cotação, coleta, importação), retomada, sair pede confirmação | :294–:300 | NÃO INICIADO | `CotacaoMultiCanal.tsx` com 24 `useState`; nenhum storage de rascunho (único `sessionStorage` em `:595` é outra coisa) | Fechar a aba perde a cotação |
| UX-095–096 | Falha no meio do fluxo; progresso de operação longa | :301–:302 | PARCIAL | `CotacaoMultiCanal.tsx:66-77` (`notificarFimDoBlast` conta falhas); `ImportacaoMassa.tsx:173,274` (progresso) | — |
| UX-097–098 | Operação cancelável; tela de conclusão | :303–:304 | NÃO INICIADO | Conforme auditoria `ux_091-100`; código sem mudança | — |
| UX-099–100 | Conclusão sem reenvio; conferência de coleta no celular | :305–:306 | PARCIAL | Conforme auditoria `ux_091-100` / `_revisao2` (código não mudou desde 11-29) | — |
| UX-101 | Onboarding retomável | :307 | PARCIAL | Etapa guardada em `user_onboarding` (`useOnboarding.tsx:100-127`); `OnboardingChecklist` não é montado em lugar nenhum; `isCompleted = progress?.completed_at !== null` (`:231`) dá "concluído" enquanto a linha não existe | Usuário novo pode não ver o tour |
| UX-102 | Onboarding dispensável e lembrado | :308 | NÃO INICIADO | `dismissWizard` só mexe em estado local (`useOnboarding.tsx:244-246`); checklist fora do menu | — |
| UX-103 | MFA com saída segura | :309 | PARCIAL | `MFAEnroll.tsx:103,182` têm "Cancelar", sem aviso do que acontece ao sair | — |
| UX-104 | Reset de senha com mesmo padrão | :310 | NÃO INICIADO | Sem stepper/Voltar padronizado | — |
| UX-105 | Conciliação com rascunho real | :311 | PARCIAL | `conciliacao/ConciliacaoList.tsx:41,63` lista e reabre "Rascunho"; sem "continuar de onde parou" | — |
| UX-106 | Testes dos fluxos | :312 | NÃO INICIADO | — | — |
| UX-107 | Um sistema de aviso | :319 | NÃO INICIADO | Dois `Toaster` em `App.tsx:222-223`; 16 arquivos ainda no aviso antigo | Dois avisos empilhados |
| UX-108–110 | Mensagens de erro úteis (2 lotes); erro de rede diferenciado | :320–:322 | NÃO INICIADO | `"Erro ao…"` subiu de 83 (plano) para 161 ocorrências; não há catálogo de mensagens | O usuário não sabe se repete ou chama suporte |
| UX-111 | Erro com identificador | :323 | ERRADO | `ErrorBoundary.tsx:152` mostra `crypto.randomUUID()` novo a cada render; o Sentry (`:34`) não recebe esse ID | O suporte não acha o erro pelo código mostrado |
| UX-112 | Componente de erro de tela | :324 | PARCIAL | Não há `ErrorState` genérico; `EmptyState variant="error"` em 36 páginas; `MEErrorState` só no Melhor Envio | — |
| UX-113 | Estado de erro nas listagens | :325 | PARCIAL | Erro + "Tentar novamente" em `Clientes.tsx:346-353`, `Envios.tsx:576-583`, Fornecedores, Coletas, Ocorrências, FretesInternos, Despachos; Transportadoras e CentralRastreamento sem `refetch()` no arquivo | — |
| UX-114–115 | Skeleton com forma; bloqueio de duplo clique | :326–:327 | PARCIAL | `Skeleton` em 5 de 65 páginas; 96 `disabled={...isPending/isLoading}` | — |
| UX-116–118 | Atualização otimista; destaque do que mudou; transição coerente | :328–:330 | NÃO INICIADO | `onMutate` = 0; `PageTransition` em 2 páginas, anulado pelo `App.tsx:139` | — |
| UX-119 | Movimento respeita a preferência | :331 | PARCIAL | A preferência do usuário põe `.reduced-motion` (`useUserPreferences.ts:85-89`) e `index.css:135-140` zera animações/transições CSS. A preferência do sistema (`data-reduce-motion`, `ReducedMotion.tsx:59`) não tem leitor, e o framer-motion (85 arquivos) ignora as duas | Corta parte do movimento, não todo |
| UX-120 | Uma barra de carregamento honesta | :332 | ERRADO | Duas barras com progresso por temporizador: `NavigationProgressBar` (`App.tsx:225`) e `GlobalLoadingBar` (`MainLayout.tsx:67`) | Progresso falso |
| UX-121 | Anúncio da troca de tela | :333 | PARCIAL | `LiveRegionProvider` montado (`LazyProviders.tsx:19`); `useRouteAnnouncer` sem consumidor | — |
| UX-122 | Topo ao entrar, posição ao voltar | :334 | ERRADO | Ver UX-053: entrar começa no topo, voltar não restaura (`ScrollRestoration.tsx:8,15-17` + `App.tsx:139`) | A auditoria de 11-29 deu IMPLEMENTADO |
| UX-123 | Aviso de offline útil | :335 | PARCIAL | `OfflineBanner.tsx:7` usa só `isOnline` | — |
| UX-124 | Fila de pendências visível | :336 | NÃO INICIADO | A fila de `useOnlineStatus.tsx` não tem produtor (`addOperation` sem chamador) | — |
| UX-125 | Atualização de versão discreta | :337 | ERRADO | `vite.config.ts:71` (`registerType: "autoUpdate"`) → o service worker novo assume sozinho → `UpdatePrompt.tsx:16-20` recarrega no `controllerchange`; NÃO VERIFICADO em navegador | Deploy derruba formulário aberto |
| UX-126 | Convite de instalação no momento certo | :338 | PARCIAL | `InstallPrompt.tsx:25-30` lembra a dispensa; sem contagem de uso | — |
| UX-127 | Foco visível | :339 | IMPLEMENTADO | Anel global em `index.css:198` (`focus-visible:ring-2`); contraste no tema escuro NÃO VERIFICADO com ferramenta | — |
| UX-128 | Resposta ao toque | :340 | PARCIAL | `active:` em botão e na barra inferior; linha de tabela sem | — |
| UX-129–130 | Contraste na navegação; testes de estado | :341–:342 | NÃO INICIADO | Sem medição; sem testes | — |
| UX-131 | Uma busca só | :349 | NÃO INICIADO | `GlobalSearch` (`Header.tsx:172`, Ctrl+K em `GlobalSearch.tsx:43`) e `SearchCommand` (`MainLayout.tsx:123`, Ctrl+K em `SearchCommand.tsx:36`) | Ctrl+K abre duas buscas |
| UX-132 | Atalho não dispara ao digitar | :350 | NÃO INICIADO | `useKeyboardShortcut` (`useKeyboardShortcuts.ts:112-129`) não usa `isTypingTarget`; a guarda só existe nas sequências G+D/G+C (`:174`) | Alt+N troca de tela no meio da digitação |
| UX-133 | Atalhos documentados e visíveis | :351 | IMPLEMENTADO | `KeyboardShortcutsHelp.tsx:23-36` abre com `?` e Ctrl+/; lista única `GLOBAL_SHORTCUTS` (`useKeyboardShortcuts.ts:29-76`) só com atalhos reais, incluindo Voltar e Ctrl+K (ficha 01-15) | — |
| UX-134–135 | Alt+→ coerente; busca abre o registro | :352–:353 | NÃO INICIADO | `useKeyboardShortcuts.ts:217` (`navigate(1)`); `GlobalSearch.tsx:88` monta `?highlight=` que ninguém lê | A busca acha o registro e abre a lista inteira |
| UX-136 | Busca encontra telas | :354 | PARCIAL | Lista fixa `systemPages` (`useGlobalSearch.tsx:140-200`), fora de um registro e sem filtro de permissão | — |
| UX-137 | Busca no celular/tablet | :355 | NÃO INICIADO | `Header.tsx:170` (`hidden lg:block`); só resta o botão solto do `SearchCommand` | — |
| UX-138 | Ações rápidas na busca | :356 | PARCIAL | Existem "Novo Despacho/Nova Coleta" (`GlobalSearch.tsx:112-125`), mas só abrem a lista; mostra "⌘N" sem atalho real; o filtro cmdk usa o título (`SearchCommand.tsx:109`) | Atalho anunciado e inexistente |
| UX-139–140 | Teclado no menu; ordem de tabulação | :357–:358 | NÃO INICIADO | `AppSidebar.tsx` sem `onKeyDown` | — |
| UX-141 | Foco visível no escuro | :359 | PARCIAL | `index.css:198`; contraste não medido | — |
| UX-142 | Atalhos sem conflito com o navegador | :360 | NÃO INICIADO | Alt+←/→ e Ctrl+K sequestrados com `preventDefault` (`useKeyboardShortcuts.ts:128`) | — |
| UX-143 | Atalho para o conteúdo | :361 | PARCIAL | O skip para `#main-content` funciona (`MainLayout.tsx:84`); o de busca está quebrado (UX-059) | — |
| UX-144–145 | Tabela navegável por teclado; atalhos de ação | :362–:363 | NÃO INICIADO | Sem handlers; a ajuda já não anuncia atalhos falsos (`KeyboardShortcutsHelp.tsx:15-18`) | — |
| UX-146 | Leitor de tela nas listagens | :364 | PARCIAL | `<thead>`/`<th>` nativos em `ui/table.tsx`; sem anúncio de contagem | — |
| UX-147 | Diálogos sem armadilha | :365 | IMPLEMENTADO | Radix em `ui/dialog.tsx:2`, `ui/sheet.tsx:1`, `ui/alert-dialog.tsx:2` (prende o foco e trata Esc) | — |
| UX-148 | Testes de teclado | :366 | NÃO INICIADO | Nada em `tests/e2e` | — |
| UX-149 | Um só `useIsMobile` | :373 | NÃO INICIADO | Dois hooks com cortes diferentes: `hooks/ui/use-mobile.tsx:3,9` (< 768) e `hooks/common/useMediaQuery.ts:30` (≤ 768) | Em 768px a tela é celular e desktop ao mesmo tempo |
| UX-150 | Tabela vira cartão (lote 1) | :374 | INICIADO-ABANDONADO | `ResponsiveTable` só aparece no próprio arquivo | Tabela crua no celular |
| UX-151–156 | Cartões (lotes 2-3), coluna essencial, teclado numérico, alvos de toque, rotação | :375–:380 | NÃO INICIADO | `inputMode` só em `RodonavesQuotation.tsx` e MFA; `public/manifest.json:9` (`portrait-primary`) | CEP e CNPJ abrem teclado de letras no celular |
| UX-157 | Barra inferior coerente | :381 | PARCIAL | `aria-current` em `MobileBottomNav.tsx:181`; itens fora de registro | — |
| UX-158–165 | Barra sem cobrir conteúdo, ações rápidas, formulário longo, mapa no celular, gesto nativo/`data-no-swipe`, gesto do menu, puxar para atualizar, tablet | :382–:389 | NÃO INICIADO | `data-no-swipe` verificado em `useTouchGestures.ts:13` e usado por nenhum elemento; sem pull-to-refresh | Arrastar o mapa pode disparar o Voltar |
| UX-166 | QR sem sair do fluxo | :390 | PARCIAL | `QRScannerModal` abre sobre a tela (`MobileQuickActions.tsx:147`; `ScannerButton` em Envios); a volta para o formulário de coleta não foi verificada | — |
| UX-167 | Teste em aparelho real | :391 | BLOQUEADO | Dono: conta de teste e aparelhos (plano :463-465) | — |
| UX-168 | Testes de viewport | :392 | NÃO INICIADO | O projeto `mobile-chrome` existe (`playwright.config.ts:29`); só testa o login em 375px (`tests/e2e/dashboard.spec.ts:21-22`) | — |
| UX-169–174 | Regra da URL, `useUrlState`, filtros na URL (3 lotes), página e ordem | :399–:404 | NÃO INICIADO | Sem `useUrlState`; `useSearchParams` só em `RastreamentoPublico`, `CentralRastreamento` e `Configuracoes` | F5 e Voltar perdem o filtro |
| UX-175 | Abas no endereço | :405 | PARCIAL | Só `Configuracoes.tsx:222` (`?tab=`) | — |
| UX-176–178 | Período na URL; login devolve ao destino; sessão expirada retoma | :406–:408 | NÃO INICIADO | `ProtectedRoute.tsx:41` (`/auth` sem guardar a origem); `useSessionTimeout.ts:75` | Link por e-mail cai no início; sessão expirada perde o trabalho |
| UX-179 | Sessão sincronizada entre abas | :409 | NÃO INICIADO | Sem `BroadcastChannel`/`storage` em `src`; o comportamento interno do supabase-js não foi verificado | — |
| UX-180 | Dados frescos ao voltar para a aba | :410 | NÃO INICIADO | Global `refetchOnWindowFocus: false` (`App.tsx:95`); só `useAuditLogs.tsx:78` liga | Aba esquecida mostra fila velha |
| UX-181 | Aviso de edição concorrente | :411 | PARCIAL | `assertAtualizou` só em coletas (`PickupDialog.tsx:185`, `PickupConference.tsx:105`, `PickupDetailsDialog.tsx`) | Outras telas sobrescrevem o colega |
| UX-182–184 | 404 útil, redirecionamentos antigos, endereços legíveis | :412–:414 | NÃO INICIADO | `NotFound.tsx:122`; sem mapa de redirecionamentos | — |
| UX-185 | Compartilhar a tela atual | :415 | PARCIAL | `Breadcrumbs.tsx:140-141` copia `location.href`, que não carrega filtro | — |
| UX-186 | Testes de link direto | :416 | NÃO INICIADO | — | — |
| UX-187 | Tamanho de fonte vale no shell | :423 | ERRADO | `--font-scale` é gravado (`useUserPreferences.ts:98-101`) e nenhum CSS o lê (só a definição em `index.css:148`) | A opção "tamanho de fonte" não faz nada |
| UX-188 | Alto contraste no shell | :424 | NÃO INICIADO | `.high-contrast` (`index.css:118-130`) não mexe nos tokens da sidebar | — |
| UX-189 | Movimento reduzido no shell | :425 | PARCIAL | Igual à UX-119: o CSS corta, o framer-motion não | — |
| UX-190 | Densidade aplicada ao menu | :426 | PARCIAL | `densityCssVars` aplicada (`useUserPreferences.ts:71-75`) em `.p-4` global e na tabela (`ui/table.tsx:40`); `useDensity` morto foi removido | — |
| UX-191–193 | Preferências no menu do usuário, por conta, idioma coerente | :427–:429 | NÃO INICIADO | `PreferencePanel` só em `Configuracoes.tsx:379`; `useLocalStorage` (`useUserPreferences.ts:26`); jargão "Audit Trail" (`AppSidebar.tsx:194`), "Central_Node" | Trocar de máquina perde a configuração |
| UX-194–199 | Eventos de navegação, indicadores, sair de `security_events`, linha de base, comparação por versão, escuta do usuário | :437–:442 | NÃO INICIADO | Sem `trackEvent`; `page_view` em `security_events` (`useNavigationHistory.tsx:113-118`) | Decisões de UX sem dado |
| UX-200 | Rodada com 5 operadores | :443 | BLOQUEADO | O dono convoca os operadores (plano :465) | — |

---

## Divergências com o relatório de 2026-12-05 (e com as auditorias de 11-29)

**Google Maps**
1. **Contagem "148/150 pendentes":** nenhuma etapa está IMPLEMENTADA. Há 10 PARCIAIS e 6 ERRADAS. As duas "não pendentes" do relatório não têm base no código.
2. **Itens que o relatório não pegou:**
   - GMAPS-112: a camada de clima é um polígono fixo (`MapboxMap.tsx:272-293`), dado falso.
   - GMAPS-006: a allowlist do gitleaks ignora `\.env$` (`.gitleaks.toml:12`).
   - GMAPS-119: "distancia" segue como fator sem dado (`predict-delays/index.ts:210`).
   - GMAPS-089: o comprovante não tem localização.
3. **Etapas parcialmente feitas por fichas de 12-03, que o relatório conta como pendência cheia:**
   - GMAPS-107: `notify-client-status`.
   - GMAPS-113: `sync-risk-zones` + cron `risk-zones-sync`.
4. **Auditoria `09-AUDITORIA-GMAPS-141-150`, etapa 145 PARCIAL:** está errada. O `escapeHtml` não cobre o `popupHTML` montado em `RastreamentoRealTime.tsx:136-190`. O relatório de 12-05 acertou ao listar o XSS (item 2). A evidência da auditoria também está velha: o `escapeHtml` saiu de `MapboxMap.tsx:11` para `MapboxMap.helpers` (importado em `mapboxMarkers.ts:5`).
5. **Diagnóstico D19 do plano desatualizado:** o CORS de `geocode-address` já usa `getCorsHeaders` (`geocode-address/index.ts:4,120`).

**UX/Navegação**
6. **UX-122:** a auditoria de 11-29 deu IMPLEMENTADO e está **ERRADO**. O `ScrollRestoration` remonta com a página e nunca salva a posição. O relatório de 12-05 acerta no item 51.
7. **UX-125:** a auditoria deu IMPLEMENTADO e está **ERRADO**. Ela ignorou `registerType: "autoUpdate"` (`vite.config.ts:71`). O relatório de 12-05 acerta no item 58 (NÃO VERIFICADO em navegador).
8. **UX-074:** a auditoria deu IMPLEMENTADO, mas o `BulkActions` mostra só quantos registros, não quais. Fica **PARCIAL**.
9. **UX-119/189:** o item 56 do relatório ("reduzir movimento não faz nada") está meio errado. A preferência do usuário liga `.reduced-motion` (`useUserPreferences.ts:85-89`) e `index.css:135-140` zera as animações CSS. O que não funciona é a preferência do sistema e o framer-motion. A auditoria `ux_181-190` também não viu essa regra.
10. **UX-133 está IMPLEMENTADO** (ficha 01-15: ajuda abre com `?` e Ctrl+/ e lista só atalhos reais). Se o relatório o conta entre os 193 pendentes, está desatualizado.
11. **UX-145:** a evidência da auditoria está velha. A ajuda não anuncia mais Ctrl+N/Ctrl+E/Delete falsos (`KeyboardShortcutsHelp.tsx:15-18`). A etapa continua NÃO INICIADA.
12. **UX-190:** a auditoria diz "`useDensity` morto". Desde a #584 a densidade é aplicada (`densityTokens.ts`, `useUserPreferences.ts:71-75`) e `useDensity.ts` foi apagado. Fica **PARCIAL**.
13. **UX-187 merece ERRADO, não só NÃO INICIADO:** a opção de tamanho de fonte grava `--font-scale` e nada lê. É uma configuração que não faz nada.
14. **UX-068/069:** as auditorias deram NAO_IMPLEMENTADO. Já existe link compartilhável por `/rastreamento/:id` e pelo deep link `?entrega=`/`?coleta=` (`CentralRastreamento.tsx:92-103`). Fica **PARCIAL**.
15. **UX-112/113:** a premissa do plano ("30 páginas sem estado de erro") está velha. As listagens principais já têm erro com "Tentar novamente" via `EmptyState variant="error"`.
16. **UX-101 (item 53 do relatório):** o "concluído para usuário novo" é transitório. `isCompleted` fica `true` só enquanto não existe linha em `user_onboarding` (`useOnboarding.tsx:231` + insert `:111-127`). Vira permanente só se o insert falhar. NÃO VERIFICADO em navegador.
17. **UX-108:** as mensagens "Erro ao…" passaram de 83 (plano) para 161. Piorou.
18. **UX-089 e UX-040:** os números do plano estão velhos. `CotacaoMultiCanal` tem 24 `useState`, não 19. `window.open` aparece em 11 lugares, 2 com `noopener`.
19. **UX-121:** o relatório chama de "Iniciado e abandonado". Mantive **PARCIAL**, porque o `LiveRegionProvider` está montado (`LazyProviders.tsx:19`) e só o anunciador de rota não tem uso.
20. **Ranges que nenhuma auditoria de 11-29 cobriu** (051-060, 081-090, 101-120, 131-140, 161-170, mais a 180): classificados aqui pela primeira vez.

---

## Checar no banco

| Objeto | O que conferir | Etapa |
|---|---|---|
| `public.security_events` | Quantas linhas `event_type='page_view'` por navegação (esperado 1, suspeita de até 7) e o volume total delas frente aos eventos reais de segurança | UX-013/014/196 |
| `public.bio_sync_telemetry`, `public.bio_sync_alert_rules` | Se existem, se têm linhas e quem grava (edge `ingest-biosync`). Se houver dado, o toast "BIOSYNC_CRITICAL" do Mapa de Rotas dispara em produção | GMAPS-070 |
| `public.risk_zones` + `cron.job` `risk-zones-sync` | Se o job existe e está ativo; se há zonas com `expires_at` futuro; se a migration `20261203220000_risk_zones_produtor` está em `schema_migrations` | GMAPS-113/120 |
| Trigger/cron de `20261203230000_notificacao_status_cliente` + `public.feature_flags` (`whatsapp_notifications_enabled`) | Se a migration foi aplicada, se o gatilho chama `notify-client-status` e se a flag está ligada | GMAPS-107 |
| `public.entregas` (`latitude`, `longitude`, `geocoded_at`) | Percentual de entregas ativas com coordenada real; o resto vira pino falso no mapa | GMAPS-030/040 |
| `cron.job` `nexus_partition_retention` / partições de `rastreamento_historico` | Se a retenção de 12 meses está agendada e roda | GMAPS-146 |
| `public.user_onboarding` (RLS de INSERT) | Usuários sem linha; se o INSERT do próprio usuário passa no RLS. Se falhar, o onboarding aparece "concluído" para sempre | UX-101 |
| `public.conciliacoes` (`status='rascunho'`) | Se existem rascunhos reais a retomar | UX-105 |
| Ausência de `map_provider_settings`, `map_usage_events`, `locais_operacao`, `geo_cache`, `veiculos`/`roteiros` e da extensão `postgis` | Confirmar que nenhuma foi criada por fora das migrations | GMAPS-012/016/021/025/026/071 |
| `public.system_contract_schemas` | Se existe (alvo da GMAPS-142) | GMAPS-142 |
| Secret `OPENWEATHER_API_KEY` (ou nome equivalente em `_shared/weather.ts`) | Se é chave real ou placeholder (ficha 05-09); sem ela, 113 e 119 não produzem nada | GMAPS-111/113/119 |
