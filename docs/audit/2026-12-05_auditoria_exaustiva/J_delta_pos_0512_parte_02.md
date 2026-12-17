# Delta da auditoria — fatia 02 (93 commits, de a9a4d30 a 4a98170)

- Base da auditoria: `ac9d6bb` (2026-12-05). Conferido contra `origin/main` em `b71d7af`, só leitura (`git show`/`git grep`).
- Banco **não** consultado. O que depende do banco está marcado "checar" e listado na seção 4.
- Navegador não aberto: comportamento de tela é deduzido do código. Deploy de edge e de front: NÃO VERIFICADO.
- "RESOLVIDO" = o código em `origin/main` faz o que o item pedia. "MELHOROU" = avançou, falta parte. "NÃO RESOLVEU" = o defeito continua.
- Abreviações: `rapi` = `supabase/functions/rodonaves-api/index.ts`; `CMC` = `src/pages/CotacaoMultiCanal.tsx`; fichas `NN-NN` = anexo B; `RTE-n` = anexo E2; `UX-n` = anexo E1; `A #n`/`A-n`/`O-n` = anexo A; `EDGE-`/`F` = anexo D; `UI-` = anexo C; `AUT-`/`LGP-`/`GAM-`/`ANA-`/`SEG-` = catálogo 2; `CONS` = documento consolidado (S1–S12, 4.x, §5).
- Atenção: 15 commits desta fatia editam o próprio anexo `B_fichas_pendencias.md` (marcam a ficha como resolvida). A situação abaixo foi conferida no código, não nessa marcação.

## 1. Commit a commit

| Commit | O que muda (curto) | Itens da auditoria | Situação em origin/main | Evidência | Banco? |
|---|---|---|---|---|---|
| a9a4d30 | Token da Rodonaves guardado no Redis, um pedido de token por vez, renova sozinho em 401 | RTE-009 | RESOLVIDO | `rapi:557-600` (memória → Redis → `/token`, `tokenEmVoo` evita login duplo), `rapi:635-637,692-694` (401 renova); `_shared/rodonaves-token.ts:11` (TTL 4h50) | não |
| 1d9a618 | Erro da Rodonaves vira campo + mensagem em português | RTE-010 | RESOLVIDO | `_shared/rodonaves-errors.ts:151-157` ("Revise os dados — CEP de destino: …"); `rapi:4251` devolve `campos` | não |
| c656834 | Ação bloqueada na RTE não sai do navegador; botões mostram o motivo | RTE-011 | MELHOROU | Barreira em toda mutação: `useRodonavesTracking.tsx:203-206`. Botão marcado só em `RTEAdvancedQuotation.tsx:44-46`, `RTEDeliveryReceipts.tsx:47-48`, `RTELoteCotacao.tsx:38`; coleta e autoatendimento só avisam no toast depois do clique | não |
| 94a1490 | Teste de contrato compara as chamadas da edge com o OpenAPI | RTE-012 | MELHOROU | `tests/contracts/rodonaves-openapi.spec.ts:21-28`: só o rastreio tem spec; cotação (onde estava o `CepOrigem`), coleta, cliente, autoatendimento e malha ficam em `SEM_SPEC` | não |
| c094853 | Título da aba diz "LogiFlow" | UX-016 (título por rota) | RESOLVIDO (antes desta fatia; aqui só a marca) | `useNavigationHistory.tsx` (`${label} · LogiFlow`) | não |
| 4b1806b | Contrato único de transportadora (8 operações, envelope padrão) | RTE-025 | MELHOROU | `_shared/carrierAdapter.ts` existe. "Pronto quando o front não conhece API de transportadora" não vale: o front ainda chama direto `lalamove-api` (`useLalamoveOrders.tsx:50,70,111,128`), `rodonaves-api` (`useRodonavesTracking.tsx:131`) e `melhor-envio-api` (`melhorEnvioStore.ts:70`) | não |
| d75626b | Edge `carrier-gateway` com login obrigatório e circuito por transportadora | RTE-026 | RESOLVIDO (a edge); ressalva acima | `carrier-gateway/index.ts:155` (`requireUser`); `_shared/carrierGateway.ts`; `_shared/carrierRegistry.ts:110-146` | não |
| e5e4b76 | `PageHeader` emite `h1` por padrão; plano de UX marcado | UX-054 | RESOLVIDO | `PageHeader.tsx:33,45` (`as = "h1"`); foco em `ScrollRestoration.tsx:84` | não |
| c678664 | Chave de idempotência nas escritas do gateway | RTE-029 | MELHOROU | `carrier-gateway/index.ts:24,50`. Só protege quem passa pelo gateway; coleta RTE e pedido Lalamove pelo front não passam (ver 4b1806b). Repetição devolve 409, não a resposta anterior (o próprio plano diz) | não |
| 38faf85 | Baixa em lote pede quem recebeu | nenhum (ver Novidades) | — | `src/pages/Envios.tsx` | não |
| 0c8aa13 | 4 correções recuperadas: prefixo da reversa, CSV do mapa, "Ver detalhes" do alerta, editar transportadora sem seleção | toca de leve UI-Index-06 | UI-Index-06 NÃO RESOLVEU (só avisa quando falta veículo) | `useSmartAlerts.tsx` (`ROTAS_ENTIDADE`); `PickupDialog.tsx` (`comPrefixoReversa`); `Transportadoras.tsx` | não |
| a702ce2 | Doc: revisão de 08/12 da auditoria "zero perda" | nenhum | — | `docs/ZERO_PERDA_AUDITORIA_2026_12_07.md` | não |
| 22d8820 | Botão "Apagar dados (LGPD)", clima no Mapa de Rotas, alertas de custo por papel | LGP-01; ANA-05/03-24 (clima) | LGP-01 MELHOROU; clima continua BLOQUEADO (chave OpenWeather) | Botão: `GerenciamentoUsuarios.tsx:73,161`. A edge só mexe em `user_roles`, `profiles`, `audit_logs` (`lgpd-erase-user/index.ts:40,67,103`): as outras tabelas com dado pessoal não. Clima: `MapaRotas.tsx:441`. Alertas: `AlertasCusto.tsx:235-239` | não |
| e129f99 | Recupera 50 arquivos de teste | nenhum | — | `*.cobertura.test.tsx` | não |
| 68b900d | Doc: revisão de 08/12 noite | nenhum | — | doc | não |
| 1832c4f | Teto nas 3 consultas que quebravam o quality-gate | nenhum | — | `useRewardDeliveries.ts`, `useGeoBlockingRules.ts`, `useReceiptAudit.ts` | não |
| 4195a2b | Sincronização automática de tipos com o banco | nenhum | — | `types.ts`, `schema-manifest.json` | não |
| 95522f0 | Inventário automático | nenhum | — | `inventario/estado/*` | não |
| 534640d | Gate de CI de auth das edges conta 11 funções | SEG-10 (apoio) | ver 786e307 | `_shared/edgeAuthContract.test.ts` | não |
| b127318 | Foco do título não dispara depois que a tela sai | UX-054 (bug do próprio fix) | RESOLVIDO | `ScrollRestoration.tsx:94` (`clearTimeout`) | não |
| 6aa4bfa | Teste de homologação compara código, não indentação | nenhum | — | teste | não |
| 496c735 | Recupera 24 testes descartados | nenhum | — | testes | não |
| f636fdf | Regra "mudar status" avisa quando o banco não grava (RLS) | CONS 4.3 "operador não muda status" | NÃO RESOLVEU (a tela agora avisa; a policy continua só admin) | `useBusinessRuleEngine.tsx:134-138` (`assertGravou`) | checar |
| fb1ae3e | Tela de comprovante diz o estado real do OCR | ANA-12 / 03-11 | NÃO RESOLVEU (o OCR segue inexistente; a tela ficou honesta) | `src/lib/ocrComprovante.ts`; `DeliveryReceiptUpload.tsx` | não |
| 8951337 | Clientes, fornecedores, fretes internos e config. de frete avisam quando o RLS barra a gravação | A #33 | RESOLVIDO | `FretesInternos.tsx:245-262,275-280,298-304` (`count: "exact"` + `assertGravou`) | não |
| 163bf2c | Despachos não dizem "sucesso" quando o UPDATE grava 0 linhas | CONS 4.3 "operador não muda status" | NÃO RESOLVEU (tela honesta; policy igual) | `ExpeditionDetailsDialog.tsx`; `useDeliveryRoutes.tsx` | checar |
| fded7d8 | Mesma correção em coletas, ocorrências, webhooks e rotas | CONS 4.3 idem | NÃO RESOLVEU (idem) | `Coletas.tsx`, `Ocorrencias.tsx`, `FreightWebhooks.tsx` | checar |
| 222a24e | `PageHeader` em mais 17 páginas | UX-055–057 | MELHOROU | `PageHeader` em 33 dos 91 arquivos de `src/pages` (`git grep -l PageHeader`) | não |
| 7b324f8 | `logisticsService` passa a usar `BaseService` | UI-Morto-03 | MELHOROU (`BaseService` deixou de ser código morto; o resto da lista segue) | `logisticsService.ts:3,37,57` | não |
| 070c844 | `secure-store` só para admin | EDGE-secure-store-01, -02; F40 | 01 e 02 RESOLVIDO; EDGE-secure-store-03 NÃO RESOLVEU; F40 MELHOROU (segue sem chamador) | `secure-store/index.ts:33` (`requireRole admin`, no lugar do `getClaims`); rate limit ainda antes da auth (`:16`) | não |
| 91598db | `ingest-biosync` autentica por segredo interno | F19 / EDGE-ingest-biosync-01 | NÃO RESOLVEU | Auth: `ingest-biosync/index.ts:29`. Segue sem chamador, e o alerta crítico vai pelo Bitrix (`:143`), que vai sair (CONS §6) | não |
| 0954285 | Admin, flags, lixeira, ações em lote, mitigações e IP avisam quando nada grava | CONS 4.3 (falha silenciosa) | MELHOROU (escrita sem efeito agora aparece) | `useSoftDelete.ts`, `useBulkActions.ts`, `useFeatureFlags.tsx`, `IPAccessControl.tsx` | não |
| f08d21e | Notificações, transportadoras, permissões e conciliação avisam quando o banco não grava | A-03; A #14 / CONS 4.1 conciliação | A-03 RESOLVIDO; A #14 NÃO RESOLVEU | Erro de gravação: `useConciliacao.tsx:336-340,434,493`. Casamento só por valor continua: `useConciliacao.tsx:310-316` (`refMatch \|\| valorMatch`) | não |
| 7bd41d4 | Doc: varredura das 46 PRs fechadas sem merge | nenhum | — | doc | não |
| 94a65e5 | Versiona as colunas de entrega do prêmio | GAM-10 | MELHOROU (baixa do resgate existe e agora está versionada; cadastro de prêmio não) | `20261207023100_reward_purchases_entrega.sql`; tela `LojaRecompensas.tsx:459` | checar |
| 58277e7 | Usuário não edita mais o próprio cargo nem a organização; policies saem de `profiles.cargo` | CONS S5 | MELHOROU (troca de organização fechada; autocadastro continua aberto) | `20261207050000_profiles_proteger_cargo.sql:11-17` (`GRANT UPDATE (full_name, avatar_url)` + `WITH CHECK`) | checar |
| 9401fef | Só quem enviou (ou admin) apaga/troca comprovante e foto | CONS S9 | RESOLVIDO no repo | `20261207054500_storage_remocao_so_dono.sql` (DELETE/UPDATE com `owner_id = auth.uid()` em `documents/coletas`, `documents/entregas`, `ocorrencias-fotos`) | checar |
| 2231b80 | Limite de tamanho e tipo nos buckets `avatars` e `documents` | nenhum (ver Novidades) | — | `20261207093500_storage_limites_buckets.sql` (título: "NÃO aplicada") | checar |
| 7ca5452 | Preferências de interface salvas no banco, por usuário | UX-192 | RESOLVIDO no repo | `20261207000000_ui_preferences_no_banco.sql` (coluna em `user_panel_preferences`); `useUserPreferences.ts:68-100` | checar |
| 5a0c2e6 | Rollback da migration acima; contagem no AGENTS.md | nenhum | — | `supabase/rollbacks/20261207000000_*` | não |
| 9275e17 | Sincronização automática | nenhum | — | `schema-manifest.json` | não |
| f55cef3 | 11 migrations do modelo de transportadoras (envios, eventos, códigos, faturas, malha, CityId…) | RTE-013–023 (inclui RTE-020) | MELHOROU (DDL no repo; a sincronização automática de 09/12 já traz as tabelas, sinal de que foram aplicadas) | `supabase/migrations/20261207210000…20261207225000`; tabelas novas no `types.ts` pelo commit aeee881 | checar |
| 64535c6 | Auditoria de status usa as colunas reais de `audit_logs` | RTE-024 (auditoria) | MELHOROU | `20261207225000_auditoria_status_transportadora.sql` | checar |
| 1edf1b6 | Inventário lê o menu de `menuSections.ts` | nenhum | — | `scripts/inventario/gerar-rotas.mjs` | não |
| aeee881 | Sincronização automática: 11 tabelas novas nos tipos | apoio de RTE-013–023 | — | `src/integrations/supabase/types.ts` | não |
| 6a9b80a | Comentário do `PageHeader` | nenhum | — | `PageHeader.tsx` | não |
| 5eee0ff | Workflow de migration também reverte rollback e tira a linha do histórico | CONS §5 / 09-15 / 10-11 (".sql" na versão) | RESOLVIDO em origin/main, mas por outro commit (fora desta fatia); este acrescentou o modo rollback | `.github/workflows/aplicar-migration.yml:69` (`basename "$ARQUIVO" .sql`), `:81-99` (rollback) | não |
| 9121115 | Perfil de tempo e retentativa por transportadora | RTE-030 | MELHOROU (só no gateway) | `_shared/carrierRetry.ts:41-54`; repete só leitura | não |
| 69adcf5 | Rastreio Rodonaves usa o dicionário de códigos do banco; código desconhecido vira pendência | RTE-027 | MELHOROU (depende da tabela `codigos_rastreio` estar preenchida) | `rapi:267` (`carregarDicionarioRodonaves`), `rapi:3826` (`codigosDesconhecidos`) | checar |
| 89c48d1 | Suíte comum roda os mesmos casos em todo adaptador | RTE-036 | RESOLVIDO | `tests/contracts/carrier-suite-comum.spec.ts` (24 casos, sem rede) | não |
| 6c27528 | Conciliação: valor ilegível na importação vira erro nomeado | nenhum desta auditoria (item da auditoria 11-28) | — | `src/lib/conciliacaoImport.ts` | não |
| 483af12 | Bitrix: não descarta card sem título | CONS §6 (Bitrix = descomissionar) | contraria a decisão de descomissionar | `bitrix24-integration/index.ts` | não |
| 32a2366 | Escapa o HTML do balão do mapa | CONS §3 (XSS do balão); A #2; 03-21 | RESOLVIDO | `RastreamentoRealTime.tsx:5,145,148,178,185,189` (`escapeHtml`, inclusive o `numero`) | não |
| 1361718 | Doc: time Vercel `tipromos-projects` | nenhum | — | `AGENTS.md`, `docs/agentes/deploy.md` | não |
| a4b6c88 | Liga/desliga por transportadora e por operação | RTE-034 | MELHOROU (só no gateway) | `_shared/carrierFlags.ts:9-10` (`carrier:<slug>[:<op>]`) | checar (flags na tabela) |
| 4c7e89e | Teto de bundle na CI sobe para 9 MB | CONS §5 (home > 1 MB de JS) | NÃO RESOLVEU (o teto subiu) | `.github/workflows/ci.yml` | não |
| f8e0bb8, fb5f23c, 30b3e4e, 6fb6e1e, 6c406c4, 8d950b7 | Atualizações de dependência (dependabot) | nenhum | — | `package.json`, workflows | não |
| ec6e6ba | Auto-cura busca a data real no `audit_logs` e para de escrever "operational" fixo | 02-06; 06-06; 10-08; 07-13; CONS 4.2 (auto-cura inventa data) | 07-13 RESOLVIDO; os outros MELHOROU | Heartbeat removido: `nexus-auto-healing/index.ts:133-136`. Data: `:46-71` busca em `audit_logs`, mas **sem linha de auditoria ainda grava `updated_at`** (`:71,87,116`) | checar (trigger de `audit_logs`) |
| 2f8a033 | Tela "Integrações de Transportadoras" com teste de conexão | RTE-035; CONS 4.3 ("Testar conexão" Rodonaves sempre dá erro) | RTE-035 MELHOROU; 4.3 NÃO RESOLVEU | Tela: rota em `lib/routes.ts:80`, menu `menuSections.ts:162`, teste via gateway `useSaudeTransportadoras.ts:130`. Falta "últimas falhas" (plano). O teste antigo em Configurações segue mandando `cnpjRemetente: "test"` (`useIntegrationValidation.tsx:104-105`) | não |
| 6ba2b7a | Telefone do perfil passa a ser salvo | 04-03 | RESOLVIDO | `Profile.tsx:68-70,87-90` (grava em `user_metadata`) | não |
| 786e307 | 10 edges deixam de aceitar só a chave pública | CONS S2; 07-06; SEG-10; A O-07 / A-19 | RESOLVIDO no repo (deploy NÃO VERIFICADO) | `requireUser`/segredo interno em `lalamove-api:99`, `lalamove-tracking:108`, `rapi:2967-2968`, `normalize-freight-response:20`, `predict-delays:25`, `ocr-receipt-processor:20`, `accuracy-meta-monitor:51-52`, `geocode-address:134`, `get-weather-data:45`, `nexus-auto-healing:24-25`. Ressalva: qualquer conta logada ainda chama (S5) | checar (crons que chamam essas edges) |
| 4e7d921 | Tela de login para de prometer "correção automática" e "OCR" | 03-27; A O-05; A-26; AUT-07 | 03-27, O-05 e A-26 RESOLVIDO; AUT-07 MELHOROU | `AuthHeroSection.tsx:43,61`. Ainda cita Bitrix24 como integrado (`:79`) | não |
| 63d7da5 | Tira o cursor de clique de linhas sem ação | 04-05 | RESOLVIDO em origin/main (os 4 botões; 2 por commits fora desta fatia) | `RastreamentoRealTime.tsx:746-753` (ação de protocolo); `NegotiationAssistant.tsx:105,112`; `InteligenciaFrete.tsx:767` | não |
| c60e0bb | Doc de arquitetura troca `activity_logs` por `audit_logs` | 01-04; CONS §7 (`ARCHITECTURE.md:159`) | RESOLVIDO | `docs/ARCHITECTURE.md:159` | não |
| 443e536 | HUD do Mapa de Rotas mostra o sync real | 03-13; 03-22 | 03-13 RESOLVIDO; 03-22 NÃO RESOLVEU | `MapaRotas.tsx:78-79,381`. Anomalia falsa segue: `MapaRotas.tsx:313` (`p.order % 5 === 0`) | não |
| b600d21 | Remove a falsa "autorização biométrica" da IA | 03-07; 01-16 (parte da biometria) | RESOLVIDO (01-16 segue BLOQUEADO por custo) | `BiometricConsentModal.tsx` apagado; nenhum uso em `src` | não |
| 77cf3a7 | Cotação para de prometer IA e Bitrix24 | 03-16 | RESOLVIDO | `CotacaoFrete.tsx:353` ("Comparamos o preço de todas as transportadoras cotadas") | não |
| 6d686a2 | Doc: anota PR #912 pendente no item 02-13 | 02-13 (XP livre) / S4 | sem mudança de código | `B_fichas_pendencias.md` | — |
| 6bfe2d0 | Testes de tela de `Pagination` e `FilterBar` | 01-11 | RESOLVIDO | `src/components/common/Pagination.test.tsx`, `FilterBar.test.tsx` | não |
| c5f5176 | Editor de regras oferece "ao criar" e "ao alterar" onde o servidor já dispara | 06-01; A #80 / CONS §7 #80 | RESOLVIDO | `useBusinessRules.tsx:107-126` (`getTriggerEventsForEntity`) | não |
| 9f30b99 | Doc: auto-cura exige autenticação e roda por cron | 06-06 (doc); CONS §7 (`integracoes.md:69`) | parte do doc RESOLVIDO | `docs/agentes/integracoes.md:70` ("Também por cron … 05:22") | não |
| eb32740 | Metas de SLA mostram o erro real ao salvar | 03-28 | RESOLVIDO | `PainelSLA.tsx:251-254` (sucesso só no `onSuccess`; `onError` com a mensagem) | não |
| 552859a | Playbook com contagem de rollbacks correta | 01-19 | MELHOROU | `INCIDENT_PLAYBOOK.md:9-11` (68, com o comando para recontar). RPC `force_logout_all` segue inexistente (`git grep` vazio) | não |
| 9f7b3b7 | Teste de RLS ganha as 10 tabelas novas | RTE-024; CONS §5 ("teste de RLS não consegue falhar") | RTE-024 MELHOROU; §5 NÃO RESOLVEU | `tests/security/rls-access.spec.ts:126-133`: insere `{ dummy: "x" }` e aceita qualquer status ≥ 400. Coluna inexistente dá 400 sempre, então o teste passa mesmo sem RLS | não |
| 3f975bc | Doc: a lixeira de clientes existe | 01-03 | RESOLVIDO (por commit anterior; aqui só doc) | `Lixeira.tsx:38`; menu `menuSections.ts:211` | não |
| 037f4c0 | Doc C4 sem `useEntregas`/"Entregas Service" | 01-24 | RESOLVIDO | `docs/ARCHITECTURE_C4.md` sem os nomes (`git grep` vazio) | não |
| 533dfdd | Comentário explica linhas sem ação no rastreio | 03-21 (botão sem ação) | RESOLVIDO (com 32a2366) | `RastreamentoRealTime.tsx` | não |
| a42c8ba | Card "Frequência de Deploy" vira "Resolução de Entregas" | 03-01 | RESOLVIDO | `DORAMetrics.tsx:193-197` | não |
| 383eba1 | CORS fecha sem `ALLOWED_ORIGINS`; e-mail de cotação de verdade; Lalamove com coordenada real | 07-08; 03-19; 05-02; RTE-119; CONS 4.2 (cotação "via API"/e-mail; Lalamove 0,0) | 07-08 RESOLVIDO; RTE-119 RESOLVIDO; 03-19, 05-02 e 4.2 MELHOROU | CORS: `_shared/cors.ts:6-8,24-37,65-70`. Lalamove: `CMC:420-436` (geocodifica, erro se não achar). E-mail: `CMC:831-835` + edge `send-cotacao-email`. Falta: "Cotar via API" ainda calcula local e diz "aguardando resposta" (`CMC:968-993`); o Blast conta pendente como sucesso (`CMC:878`); Melhor Envio com caixa fixa 20×20×20 (`CMC:613`); pedido Lalamove gravado com lat/lng 0 (`useLalamoveOrders.tsx:90-91`) | checar (secret `ALLOWED_ORIGINS`) |
| 5b51049 | CSP tira `cdn.gpteng.co` e `*.lovable.app` do `script-src` | 07-19; CONS S12 (CSP) | 07-19 RESOLVIDO; S12 NÃO RESOLVEU | `index.html:6`: `script-src 'self' https://*.supabase.co https://browser.sentry-cdn.com` — `*.supabase.co` continua | não |
| 1089369 | Doc: `ResponsiveTable` já está em uso | 01-09; CONS §7 (`PLANO_MELHORIAS:64`) | RESOLVIDO (por commit anterior) | `TelemetryViewer.tsx:133`, `DrillDownModal.tsx:109`, `ReceiptAuditPanel.tsx` | não |
| 56ff944 | "Forçar Retentativa" vira nota de acompanhamento | 03-20 | MELHOROU (o rótulo ficou honesto; reenvio real não existe) | `DashboardCotacoes.tsx:652` (`nota_acompanhamento_manual`) | não |
| d31bb83 | Doc LGPD diz que a leitura de dado pessoal é registrada | 01-20; LGP-03; CONS §7 (`LGPD_COMPLIANCE.md:40-41`) | MELHOROU | `LGPD_COMPLIANCE.md:41` correto. Ainda: só 1 tela registra; rota errada `/auditoria` (`:37`); DPO "Claude (Virtual SRE)" e e-mail `example.com` (`:31-32`, LGP-02) | não |
| 4c294ec | Cancelar coleta Rodonaves pede confirmação | 05-03; CONS 4.2 (cancelar em 1 clique); RTE-081 | 4.2/RTE-081 RESOLVIDO; 05-03 MELHOROU | `RTEPickupActions.tsx:84-90` (`confirm`, "Não tem volta"); `ConfirmProvider` montado em `App.tsx:125`. O resto da ficha (ações bloqueadas na RTE) segue | não |
| 49e32fe | Tela de webhooks para de prometer disparo | 06-02; 09-02 | MELHOROU (honesto; o disparo continua inexistente) | `FreightWebhooks.tsx:214-220` ("nenhum evento é disparado hoje") | não |
| 9983a19 | Doc: 5 decisões pendentes do dono | 03-29, 05-06, 06-07, 07-01, 07-05 | sem mudança (continuam pendentes de decisão) | fichas em `docs/pendencias/` | — |
| b30646f | Liga RLS nas 14 partições de `eventos_rastreio` | RTE-024 (furo criado pelo f55cef3) | RESOLVIDO no repo | `20261210073000_rls_particoes_eventos_rastreio.sql` | checar |
| 4a98170 | Ranking semanal/mensal usa o XP do período | 02-08; CONS 4.1 (ranking ignora período) | RESOLVIDO no repo | `20261210020000_get_leaderboard_periodo.sql` (soma o delta de XP no `audit_logs` da janela); `Ranking.tsx:68-72,129`. Título do commit: "DDL, decisão do dono" | checar |

## 2. Itens RESOLVIDOS nesta fatia

Resolvidos pelo código desta fatia (os marcados "banco" valem só depois de aplicados):
- **RTE-009** — token da Rodonaves compartilhado no Redis, renovado no 401.
- **RTE-010** — erro da transportadora chega em português, com o campo.
- **RTE-026** — edge `carrier-gateway` com login e circuito por transportadora.
- **RTE-036** — suíte de testes comum a todo adaptador.
- **RTE-119** — Lalamove deixa de ser cotada no ponto 0,0.
- **RTE-081 / CONS 4.2** — cancelar coleta Rodonaves exige confirmação.
- **CONS S2 / 07-06 / SEG-10 / A O-07 / A-19** — as 10 edges não aceitam mais só a chave pública (deploy não verificado).
- **CONS S9** — só quem enviou (ou admin) apaga ou troca comprovante e foto (banco).
- **CONS 4.1 ranking / 02-08** — ranking da semana e do mês usa o XP do período (banco).
- **CONS §3 XSS / A #2 / 03-21** — balão do mapa escapa o HTML.
- **A-03** — conciliação para de ignorar erro de gravação.
- **A #33** — frete interno não finge sucesso.
- **A-26, A O-05, 03-27** — tela de login sem "correção automática" e sem "OCR".
- **A #80 / 06-01** — regras oferecem "ao criar"/"ao alterar" onde o servidor dispara.
- **EDGE-secure-store-01, -02** — `secure-store` só para admin, sem o `getClaims` antigo.
- **07-08** — CORS fecha quando a lista de origens não está configurada.
- **07-13** — auto-cura para de escrever "operational" fixo no painel de saúde.
- **07-19** — CSP sem `cdn.gpteng.co` e `*.lovable.app` no `script-src`.
- **UX-054** — toda página com `PageHeader` tem `h1` e recebe o foco.
- **UX-192** — preferências de interface acompanham o usuário (banco).
- **01-04, 01-24, 03-01, 03-07, 03-13, 03-16, 03-28, 04-03, 01-11** — doc de arquitetura e C4 corretos; card DORA com nome verdadeiro; biometria falsa removida; HUD com sync real; cotação sem promessa de IA/Bitrix; metas de SLA mostram erro; telefone salvo; testes de `Pagination`/`FilterBar`.
- **RTE-024 (partições)** — RLS nas 14 partições de `eventos_rastreio` (banco).

Já resolvidos em origin/main por commits de fora desta fatia, só documentados aqui: **01-03** (lixeira), **01-09** (`ResponsiveTable`), **04-05** (4 botões), **UX-016** (título por rota), **CONS §5 / 09-15 / 10-11** (".sql" na versão da migration).

MELHOROU (ainda parcial): RTE-011, RTE-012, RTE-013–023, RTE-024, RTE-025, RTE-027, RTE-029, RTE-030, RTE-034, RTE-035, 02-06, 06-06, 10-08, CONS 4.2 (auto-cura), 03-19, CONS 4.2 (cotação), 05-02, 05-03, 03-20, 06-02, 01-19, 01-20, LGP-01, LGP-03, AUT-07, GAM-10, UX-055–057, UI-Morto-03, F40, CONS S5, CONS 4.3 (falha silenciosa).

## 3. Novidades fora da auditoria

- 38faf85 — a baixa em lote passa a pedir quem recebeu, igual à baixa individual.
- 0c8aa13 — 4 correções pequenas: a coleta reversa não duplica o prefixo; o CSV do mapa traz as colunas certas; "Ver detalhes" do alerta abre a lista certa; editar transportadora sem seleção dá erro.
- 22d8820 — card de clima do destino no Mapa de Rotas (depende da chave OpenWeather, que é de exemplo); alertas de custo escondem as ações de admin de quem não é admin.
- 1832c4f — teto de linhas em 3 consultas (prêmios a entregar, geobloqueio, auditoria de comprovantes).
- fb1ae3e — a tela de comprovante diz se o OCR leu, veio vazio ou falhou.
- 0954285, f08d21e, 8951337, 163bf2c, fded7d8, f636fdf — cerca de 30 telas e hooks passam a avisar quando o banco não grava nada (RLS), em vez de mostrar "sucesso".
- 6c27528 — na importação da conciliação, valor ilegível vira erro com o nome da linha, não zero.
- 2231b80 — limite de 5 MB (fotos) e 20 MB (documentos) e tipos aceitos nos buckets (o título diz "NÃO aplicada").
- 483af12 — melhoria na ingestão do Bitrix24, que a seção 6 manda descomissionar: trabalho que vai para o lixo.
- 4c7e89e — o teto de tamanho do bundle na CI subiu para 9 MB: o gate ficou mais frouxo.
- 94a65e5 / 5a0c2e6 — versionamento de colunas e de rollback que existiam só no banco.
- Testes recuperados: e129f99 (50 arquivos), 496c735 (24), 6aa4bfa, 534640d.
- Automáticos: 4195a2b, 9275e17, aeee881 (tipos do banco), 95522f0, 1edf1b6 (inventário).
- Dependências: f8e0bb8, fb5f23c, 30b3e4e, 6fb6e1e, 6c406c4, 8d950b7.
- Só documento: a702ce2, 68b900d, 7bd41d4 (auditoria "zero perda"), 1361718 (time Vercel), 6a9b80a, 6d686a2, 9983a19.

## 4. Checar no banco

1. **Migrations desta fatia aplicadas?** Procure em `supabase_migrations.schema_migrations`: `20261207000000`, `20261207023100`, `20261207050000`, `20261207054500`, `20261207093500`, `20261207210000` a `20261207225000` (11), `20261210020000`, `20261210073000`.
2. **`profiles`** (58277e7): `authenticated` só tem UPDATE em `full_name` e `avatar_url`? A policy de UPDATE tem `WITH CHECK`? `has_permission` e `get_user_permissions` recusam o id de outra pessoa?
3. **Storage** (9401fef, 2231b80): policies de DELETE/UPDATE em `storage.objects` com `owner_id`; `file_size_limit` e `allowed_mime_types` em `avatars` e `documents`.
4. **`get_leaderboard`** (4a98170): o corpo usa `period_filter`? Existe trigger de `audit_logs` em `user_levels` (sem ele, o ranking do período sai vazio)?
5. **Partições de `eventos_rastreio`** (b30646f): as 14 com `relrowsecurity = true` e as policies do pai.
6. **`codigos_rastreio`** (69adcf5): tem linhas da Rodonaves? Vazia = o rastreio cai no mapa fixo.
7. **Trigger de auditoria de status** (64535c6) ativo em `entregas` e `coletas`: sem ele a auto-cura volta a usar `updated_at` (ec6e6ba).
8. **Crons que chamam as edges fechadas por 786e307** (`predict-delays`, `rodonaves-api`, `nexus-auto-healing`, `accuracy-meta-monitor`): mandam `x-internal-secret` ou a `service_role` deste projeto? Se mandarem a chave pública, passam a receber 401 (ver `net._http_response`).
9. **`feature_flags`** (a4b6c88): existe alguma `carrier:%` gravada?
10. **`user_panel_preferences.ui_preferences`** (7ca5452) existe.
11. **Fora do banco:** o secret `ALLOWED_ORIGINS` das edges está configurado em produção? Sem ele, depois de 383eba1 o navegador bloqueia toda chamada de edge.
