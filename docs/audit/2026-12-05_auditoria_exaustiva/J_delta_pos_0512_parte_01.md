# Delta da auditoria — fatia 01 (103 commits, de 084e1fa a b52abde)

- Base da auditoria: `ac9d6bb` (2026-12-05). Conferido contra `origin/main` em `b71d7af`, só leitura, por `git show`/`git grep`.
- Banco **não** consultado. O que depende do banco está marcado "checar" e listado na seção 4.
- Navegador não aberto: comportamento de tela é deduzido do código.
- "RESOLVIDO" = o código em `origin/main` faz o que o item pedia. "MELHOROU" = avançou, mas falta parte. "NÃO RESOLVEU" = o defeito continua.
- Abreviações: `rapi` = `supabase/functions/rodonaves-api/index.ts`; `UX-n`/`GMAPS-n` = anexo E1; `RTE-n` = anexo E2; `FRONT-n` = anexo E3 e reconferência Front; `CONS 4.x`/`S-n` = documento consolidado; `SEG-`/`ANA-`/`DSH-` = catálogo 2.

## 1. Commit a commit

| Commit | O que muda (curto) | Itens da auditoria | Situação em origin/main | Evidência | Banco? |
|---|---|---|---|---|---|
| 084e1fa | Gatilho dá patente também a quem nunca subiu de nível, mais backfill | nenhum item (ver Novidades) | — | `supabase/migrations/20261206072200_patente_no_insert_user_levels.sql:5-9` (gatilho `after insert or update of level`) | checar |
| 6950c7c | gitleaks: allowlist de falso positivo presa na regra (CI verde) | GMAPS-006; consolidado §3 ("`.gitleaks.toml:12` ignora `.env`") | NÃO RESOLVEU | `.gitleaks.toml:19` ainda lista `'''\.env$'''` na allowlist de caminhos. Um `.env` commitado com chave real continua passando | não |
| 53c0529 | Cabeçalhos de segurança e cache no `vercel.json` | FRONT-017, FRONT-176 | RESOLVIDO (no repo; deploy NÃO VERIFICADO) | `vercel.json:9-57` (nosniff, HSTS, X-Frame-Options, Permissions-Policy, `frame-ancestors`, `Cache-Control` em `/assets` e `no-cache` em `sw.js`/`index.html`). S12 (`script-src *.supabase.co` no `index.html`) não foi tocado | não |
| d511c01 | Recupera 4 funções de branches sem PR: recebedor na baixa, CRUD de geobloqueio, excluir ocorrência, último/próximo envio de agendados | SEG-02; DSH-15 (catálogo); Ocorrências (catálogo 1 §4) | SEG-02 NÃO RESOLVEU (só ganhou tela); o resto é novidade | Tela: `GeoBlockingPanel.tsx:320`. Nenhuma edge lê `geo_blocking_rules` (`git grep geo_blocking supabase/functions` vazio). Ocorrência: `Ocorrencias.tsx:175,801-808` com confirmação. Recebedor: `Envios.tsx:1308`, `KanbanEntregas.tsx:550`. Agendados: `ScheduledReportsManager.tsx:260` | não (migration só mudou comentário) |
| ba3406e | Transportadora nova nasce "a validar"; homologação só pelo Singu; não homologada não recebe coleta nem cotação | DB-NEW-04; catálogo 1 §9 "Marcar API disponível/homologada com verdade"; CONS 4.3 ("Total Express e Correios como API homologada") | MELHOROU | `20261206205300_transportadora_nasce_nao_homologada.sql:56-59` (default `false`) e guarda `:66-90`. Mas `:46-50` mantém as já homologadas como "legado": as 5 de hoje, inclusive Total Express e Correios, continuam homologadas | checar |
| 093278e | Cron da previsão de atraso usa a mesma chave no `apikey` e no `Authorization` | CONS 4.3 "previsão de atraso nunca rodou"; DB-NEW-01; ANA-01 | MELHOROU (no repo; efeito depende do banco) | `20261206000000_cron_predict_delays_auth.sql:24-41`. Conflito com DB-NEW-08: o anexo G diz que `service_role_key` do vault é de outro projeto; o commit diz que mediu 200 em produção | checar |
| df597d1 | Onboarding retomável e dispensável; `ErrorState` nas listagens | UX-101, UX-102, UX-112, UX-113; A #53 | RESOLVIDO (101, 102, 112, 113) | `useOnboarding.tsx:22,110` (dispensa lembrada por usuário), `:260` (`isCompleted = Boolean(completed_at)`); "Retomar o tour" em `AppSidebar.tsx:343-344`. `ErrorState` em 43 páginas; `Transportadoras.tsx:9`, `CentralRastreamento.tsx:165,183`. Ressalva: `OnboardingChecklist` segue sem uso (só exportado em `components/onboarding/index.ts:8`) | não |
| 4d890e5 | Menos movimento na troca de tela; uma barra de carregamento; anúncio de rota | UX-119, UX-120, UX-121 | RESOLVIDO (ver #756-#758) | `GlobalLoadingBar.tsx` apagado; só `NavigationProgressBar` (`App.tsx:136`) | não |
| 7980325 | "Desfazer" por 10 s na exclusão lógica; foco volta ao abrir modal pela URL | UX-073, UX-084 | 073 RESOLVIDO; 084 MELHOROU | `useSoftDelete.ts:10,51-54`. O próprio plano diz que falta "Esc com dados pede confirmação" e retorno do foco no lote 1 | não |
| f99b0be | Nexus Blast: falha isolada por canal, progresso, cancelar e tela de conclusão | UX-095, 096, 097, 098; CONS 4.2 ("o fim do Blast conta registros como respostas") | 095-098 RESOLVIDO; 4.2 NÃO RESOLVEU | `CotacaoMultiCanal.tsx:359` (cancelar), `:706` (canal isolado), `:897` (conclusão). Mas `:858-859` faz `succeeded++` também quando só registrou cotação pendente, e `:113` diz "N responderam" | não |
| 51b898f | Aviso ao sair no meio do 2FA; revisão de reset em etapas | UX-103, UX-104 | RESOLVIDO | `MFAEnroll.tsx:55-57,218`; `AprovacaoResetSenha.tsx:37,233,285` (`StepProgress`) | não |
| 21cee29 | Rede, tempo esgotado e servidor com textos distintos; código de erro estável | UX-110, UX-111 | 110 RESOLVIDO; 111 MELHOROU | `ErrorState.tsx:10-20`. Código gerado uma vez (`ErrorBoundary.tsx:23,38`) e gravado no banco (`:62,66`), mas o `Sentry.captureException` (`:46-48`) não leva o código: o suporte não acha o erro no Sentry pelo número da tela | não |
| 5c723ea | Catálogo de mensagens de falha em linguagem de negócio | UX-108, UX-109 | MELHOROU | `src/lib/mensagensErro.ts` usado em 22 arquivos. Mas o texto genérico "Erro ao…" subiu de 161 para 214 linhas em `src` | não |
| 309b32a | Transição de tela única em volta das rotas | UX-118, UX-012 | RESOLVIDO | `App.tsx:20,103-108` (`RouteTransition`); `App.tsx:93` registra a saída do `key={location.pathname}` | não |
| 8927077 | Só documento: diz que listas ganharam esqueleto | UX-114 | NÃO RESOLVEU (o documento afirma o que o código não faz) | Spinner segue em `Coletas.tsx:474`, `Fornecedores.tsx:592`, `Ocorrencias.tsx:642`; `Transportadoras` e `Despachos` não usam `Skeleton` (só 7 páginas usam) | não |
| 18efc8e | Ações rápidas bloqueiam clique repetido e mostram pendência | UX-115 | RESOLVIDO (no escopo do plano) | `Notificacoes.tsx:199-203` | não |
| 7495e21 | Kanban e "marcar como lida" respondem na hora e revertem em erro | UX-116 | RESOLVIDO | `onMutate` em `KanbanEntregas.tsx:312` e `Notificacoes.tsx:78` | não |
| 0bf9f0d | Lista destaca a linha recém-salva | UX-117 | RESOLVIDO | `useDestaqueAlterado` em `Clientes.tsx` e `Fornecedores.tsx` | não |
| 0a49cb4 | "Menos movimento" vale para as animações do app | UX-119, CONS §7 #56 | RESOLVIDO | `index.css:419-423` (`prefers-reduced-motion` + `data-reduce-motion`) | não |
| 46865a4 | Barra de carregamento única só acende com espera real | UX-120 | RESOLVIDO | `NavigationProgressBar.tsx`; `App.tsx:136` | não |
| 6c8c3d1 | Leitor de tela anuncia a tela nova em toda rota | UX-121 | RESOLVIDO | `App.tsx:12-13,75-81` (`useRouteAnnouncer` + `nomeDaTela`) | não |
| 4804fb8 | Abrir pelo menu começa no topo; Voltar retoma a posição | UX-122, UX-053 | RESOLVIDO | `ScrollRestoration.tsx:5-17,44-60` (posição em `sessionStorage`, retoma só com `direction === "back"`) | não |
| 75958c8 | Fila de pendências offline visível, com reenviar e descartar | UX-123, UX-124 | 123 RESOLVIDO; 124 MELHOROU | Aviso e tela: `OfflineBanner.tsx:15`, rota `/pendencias`. Mas ninguém põe nada na fila: `queueOperation` (`useOnlineStatus.tsx:138`) não tem chamador. A tela sempre estará vazia | não |
| 250e608 | Atualização de versão espera momento seguro; convite de instalação só para quem volta | UX-125, UX-126; CONS 4.3 (PWA recarrega sozinho) | 126 RESOLVIDO; 125 MELHOROU | `UpdatePrompt.tsx:21-26` (espera `haTrabalhoEmAndamento`); `InstallPrompt.tsx:6` (`registrarUso`). Mas `vite.config.ts:71` segue `registerType: "autoUpdate"`: a troca de versão continua automática, só adiada | não |
| 7718288 | Foco de teclado visível na navegação em qualquer tema | UX-127 | RESOLVIDO | `index.css:271-278` | não |
| 1aaea51 | Menu, botões e linhas respondem ao toque | UX-128 | RESOLVIDO | `ui/table.tsx:101` (`active:`) | não |
| 072d82e | Contraste legível na barra inferior, trilha e Voltar | UX-129 | RESOLVIDO | `src/lib/contrasteNavegacao.test.ts:29`; `index.css:142` | não |
| 1cea6c0 | Testes de carregando/erro/vazio/cheio em 6 telas | UX-130 | RESOLVIDO | `src/pages/__tests__/*.estados.test.tsx` (6 arquivos) | não |
| 5d02142 | Uma única busca na aplicação, também no celular | UX-131, UX-137 | RESOLVIDO | `SearchCommand` não existe mais; `Header.tsx:174`; botão "Buscar" em `MobileBottomNav.tsx:48-50` | não |
| ab5384a | Atalhos respeitam campo de texto e ficam visíveis | UX-132, UX-023 | RESOLVIDO | `useKeyboardShortcuts.ts:126,164`; `Header.tsx` não tem mais ouvinte de Alt+← | não |
| 4cb23f0 | Alt+→ usa pilha de avanço e desativa sem destino | UX-134 | RESOLVIDO | `useKeyboardShortcuts.ts:279-281` | não |
| e7c3bea | Busca abre o registro de entrega e de coleta | UX-135 | RESOLVIDO | `useGlobalSearch.tsx:172` (`/envios/:id`), `:186` (`/coletas/:id`) | não |
| c4cc61d | Busca encontra telas pelo registro de rotas, com permissão | UX-136 | RESOLVIDO | `useGlobalSearch.tsx:13,130-139` (`telasVisiveis(isAdmin)`) | não |
| 284db69 | Busca vira lugar de telas e ações; ações abrem o formulário | UX-138 | RESOLVIDO | `GlobalSearch.tsx:188-192` (`?coleta=nova`) | não |
| a927383 | Menu lateral por setas, Home/End, Enter, Esc | UX-139 | RESOLVIDO | `AppSidebar.tsx:52,112,226` | não |
| 9351c72 | Ordem de tabulação e nomes acessíveis no menu recolhido | UX-140 | RESOLVIDO | `AppSidebar.tsx:151,225` | não |
| 0de169a | Foco visível também no tema claro | UX-141 | RESOLVIDO | `index.css` bloco "ETAPA 141" | não |
| 313cb22 | Atalhos documentados e sem sequestrar o navegador | UX-142 | RESOLVIDO | Alt+→ desativa sem destino (`useKeyboardShortcuts.ts:281`); conflitos explicados na ajuda | não |
| bd03565 | Alt+C vai ao conteúdo principal; skip link legível | UX-143, UX-059, UX-060 | RESOLVIDO | `SkipLinks.tsx:10-12,38` (`href`); o alvo `#search` existe (`GlobalSearch.tsx:113`) | não |
| bc9062c | Tabela de rastreamento e reversa navegáveis por teclado | UX-144 | RESOLVIDO | `useLinhasNavegaveis` dentro de `ResponsiveTable.tsx`, usada em 15 páginas | não |
| 77cbeb2 | Atalhos N, E e F nas listagens | UX-145 | RESOLVIDO | `useAcoesDeListagem` em Coletas, Envios, LogisticaReversa, Ocorrencias | não |
| ee2bcc4 | Listagens anunciadas ao leitor de tela | UX-146 | RESOLVIDO | `Pagination.tsx:99-100`, `FilterBar.tsx:177-178` (`aria-live`) | não |
| 87efce1 | Diálogos com título acessível | UX-147, UX-077 | RESOLVIDO | `DetailDialog.tsx`, `ui/command.tsx`; `LevelUpModal.tsx:35`, `OnboardingWizard.tsx:181` | não |
| 3f3b073 | Testes de teclado para saltos e conteúdo principal | UX-148 | MELHOROU | `SkipLinks.test.tsx` (unitário). Nenhum teste E2E de teclado em `tests/e2e/` | não |
| d40b4aa | Um só `useIsMobile`, igual ao `md` do Tailwind | UX-149 | RESOLVIDO | `use-mobile.tsx:6` reexporta; `useMediaQuery.ts:36` (`max-width: 767px`) | não |
| bd4bee5 | Tabela vira cartão no celular (lote 1) | UX-150; CONS §7 (`PLANO_MELHORIAS:64` marcava `ResponsiveTable` sem uso) | RESOLVIDO | `ResponsiveTable` usada em 15 páginas | não |
| 6f88265 | Tabela vira cartão (lote 2) | UX-151 | RESOLVIDO | `ConciliacaoAutomatica`, `ExportacaoDados`, `GerenciamentoUsuarios`, `LogisticaReversa` | não |
| d62a8a5 | Tabela vira cartão (lote 3) | UX-152 | RESOLVIDO | `Lixeira`, `QualityGate`, `ResetRequestsTable`, `ConciliacaoDialogs`, `CotacaoResultsTable` | não |
| 92af254 | Teclado numérico em CNPJ, CEP e telefone | UX-154 | RESOLVIDO | 33 `inputMode` em `src` (antes só 2 telas); `MaskedInput.tsx` | não |
| 69309fa | Alvo de toque de 44 px | UX-155 | RESOLVIDO | `index.css:450-458` | não |
| 3174f3f | Rotação liberada no PWA | UX-156 | RESOLVIDO | `public/manifest.json:9` (`"orientation": "any"`) | não |
| f3439aa | Barra inferior marca a aba certa nas rotas filhas | UX-157 | RESOLVIDO | `MobileBottomNav.tsx:126,230` | não |
| f9f3be9 | Botão de ações rápidas recolhe ao rolar | UX-159 | RESOLVIDO | `MobileQuickActions.tsx` (`useBotaoSomeAoRolar`) | não |
| 1a52837 | Formulário longo no celular rola até o campo com erro | UX-160 | MELHOROU | Só `Clientes.tsx:291` usa `useFocoPrimeiraFalha` | não |
| 4d85687 | Mapa usável no celular; arrastar o mapa não dispara Voltar | UX-161, UX-162 | RESOLVIDO | `MapaUtilizavel.tsx`; `data-no-swipe` em 7 lugares (antes 0) | não |
| 69994b7 | Deslizar da borda abre o menu no celular | UX-163 | RESOLVIDO | `MainLayout.tsx:67,121` | não |
| cb3d4b5 | Puxar a lista para atualizar | UX-164 | RESOLVIDO | `usePuxarParaAtualizar` em `ResponsiveTable.tsx`, ligado em 5 telas | não |
| a4dd4b0 | Nada fica atrás da barra inferior | UX-158 | RESOLVIDO | `.acima-barra-celular` em 8 lugares | não |
| 928276c | Tablet com layout próprio | UX-165 | RESOLVIDO | `ResponsiveTable.tsx:238-241` | não |
| 117263c | Leitura de QR sem sair do fluxo | UX-166 | RESOLVIDO | `Coletas.tsx:59,934`; também Ocorrências, Central de Rastreamento e Gestão de Box | não |
| 95a6328 | Roteiro de teste em aparelho real | UX-167 | MELHOROU (o teste depende do dono) | `docs/ROTEIRO_TESTE_APARELHO_REAL.md` | não |
| e672a30 | Testes E2E nas três larguras de tela | UX-168 | RESOLVIDO | `tests/e2e/viewports.spec.ts` | não |
| 17deb91 | Regra do que vai para o endereço | UX-169 | RESOLVIDO | `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md` (bloco da etapa 169) | não |
| eaed0b7 | `useUrlState` | UX-170 | RESOLVIDO | `src/hooks/common/useUrlState.ts` | não |
| 85851d3 | Filtros de envios, coletas e ocorrências na URL | UX-171 | RESOLVIDO | `useFiltersNaUrl` em 6 páginas | não |
| 1e48560 | Filtros de clientes, fornecedores e transportadoras na URL | UX-172 | RESOLVIDO | idem | não |
| 62b554f | Filtros da central, cotações e conciliação na URL | UX-173 | RESOLVIDO | `CentralRastreamento.tsx`, `DashboardCotacoes.tsx`, `ConciliacaoFinanceira.tsx` | não |
| 4424f4a | Página e ordenação na URL | UX-174 | RESOLVIDO | `usePaginacaoNaUrl` em 13 páginas, `useOrdenacaoNaUrl` em 11 | não |
| a9c6723 | Abas na URL | UX-175 | RESOLVIDO | `useTabNaUrl` em 8 páginas | não |
| 8ddecfd | Período dos painéis na URL | UX-176 | RESOLVIDO | `usePeriodoNaUrl` em 5 páginas | não |
| 4c1e5f3 | Login devolve a pessoa para onde ela ia | UX-177 | RESOLVIDO | `Auth.tsx:41,74,139` | não |
| 69a19e9 | Sessão expirada volta para a tela onde a pessoa estava | UX-178 | RESOLVIDO | `useSessionTimeout.ts:48-51` (`rememberCurrentRoute`) | não |
| fa39123 | Sair numa aba derruba a sessão nas outras | UX-179 | RESOLVIDO | `useSessaoEntreAbas.ts:28`; `useAuth.tsx:120` | não |
| b99742c | Dados frescos ao voltar para a aba | UX-180 | RESOLVIDO | `App.tsx:90` (`useRevalidarAoVoltarParaAba`) | não |
| 8873ec0 | Aviso antes de sobrescrever cadastro mudado em outra aba | UX-181 | MELHOROU | `versaoMudou` em `Clientes.tsx:15` e `Fornecedores.tsx:10`; outras telas não | não |
| 2d9c923 | 404 com busca e destinos | UX-182 | RESOLVIDO | `NotFound.tsx:8,154-162` | não |
| 0228f22 | Endereços antigos caem na rota atual | UX-183 | RESOLVIDO | `src/lib/redirecionamentos.ts`; `RotasDoRegistro.tsx:59` | não |
| 69c2537 | Endereços legíveis nas telas de administração | UX-184 | RESOLVIDO | `redirecionamentos.ts:21` (`/audit-trail` → `/auditoria`) | não |
| 4a9c17d | Copiar link da visão com filtros | UX-185 | RESOLVIDO | `BotaoCopiarLink.tsx` em `PageHeader.tsx` e `Header.tsx` | não |
| 514be79 | Testes de link direto em 10 telas | UX-186 | RESOLVIDO | `src/test/linkDiretoTelas.test.tsx` | não |
| 618179f | Tamanho de fonte passa a valer | UX-187 (estava ERRADO) | RESOLVIDO | `index.css:239-241` (`font-size: calc(100% * var(--font-scale))`) | não |
| 3f1391d | Alto contraste no menu e na barra inferior | UX-188 | RESOLVIDO | `index.css:151-158` | não |
| f7b57ed | Menos movimento no framer-motion | UX-189, UX-119 | RESOLVIDO | `MotionSeguro.tsx:17` (`MotionConfig`), montado em `LazyProviders.tsx:20` | não |
| 4e1c7f7 | Densidade no menu, barra inferior e cabeçalho | UX-190 | RESOLVIDO | `AppSidebar.tsx:243,296,346` (`--density-*`) | não |
| 1020d6c | Preferências pelo menu do usuário | UX-191 | RESOLVIDO | `Header.tsx:6,276` (`PainelPreferencias`) | não |
| 2a63b79 | Navegação em português | UX-193 | RESOLVIDO | `menuIdioma.test.ts:36-42`; "Audit Trail" e "Central_Node" saíram do menu e da tela | não |
| e62127c | Eventos de navegação em telemetria | UX-194 | RESOLVIDO (código) | `src/lib/telemetria.ts:26` (insert em `telemetry_logs`) | checar |
| 23049d1 | Seis indicadores de navegação | UX-195 | RESOLVIDO (código) | `src/features/telemetria/indicadores.ts`; `docs/METRICAS_NAVEGACAO.md` | checar |
| 7b56207 | Navegação sai de `security_events` e ganha painel | UX-196, UX-013/014, SEG-04, A #48 | UX-196/013/014 RESOLVIDO; SEG-04 MELHOROU | `useNavigationHistory.tsx:143-150` (vai para `telemetry_logs`); provider único `App.tsx:134`; painel `AdminTelemetria.tsx:287`. O INSERT aberto em `security_events` (S10) continua | checar |
| f6d47b6 | Linha de base datada | UX-197 | MELHOROU | Mecanismo pronto; `docs/LINHA_DE_BASE_NAVEGACAO.md` diz "NÃO VERIFICADO: nenhuma linha de base real foi registrada" | checar |
| d5d576f | Comparação por versão no painel | UX-198 | RESOLVIDO (código) | `src/features/telemetria/ComparacaoPorEtapa.tsx` | checar |
| 3ccab03 | Canal "algo confuso nesta tela?" | UX-199 | RESOLVIDO (código) | `App.tsx:135`; grava em `telemetry_logs` (`canalConfuso.ts:66`) | checar |
| 978e1c1 | Roteiro da revisão com 5 operadores | UX-200 | MELHOROU (segue dependendo do dono) | `docs/ROTEIRO_REVISAO_200.md` | não |
| c0b42bf | 13 correções órfãs (onboarding, MFA, busca com escape, reversa avisa erro, etc.) | A #53 / UX-101; UX-125; RTE-035 / CONS 4.3 "Testar conexão Rodonaves" | UX-101 e UX-125 já contados acima; RTE-035 NÃO RESOLVEU | `useLogisticaReversaReal.tsx` (erro passa a avisar); `filtroPostgrest.ts` (busca escapa aspas). O teste de conexão ainda manda `cnpjRemetente: "test"` (`useIntegrationValidation.tsx:105`) e a edge recusa menos de 11 caracteres (`rapi:3014-3018`) | não |
| 4c6f962 | Doc: varredura "zero perda" das refs remotas | nenhum | — | `docs/ZERO_PERDA_AUDITORIA_2026_12_07.md` | não |
| a3ea7ad | Cotação Rodonaves no payload v3 com CityId e envelope legado | RTE-001, RTE-037, RTE-042; CONS 4.2 ("cotação Rodonaves quebrada por duas falhas") | MELHOROU (a 1ª falha foi corrigida, a 2ª continua) | Payload v3: `_shared/rodonaves-quotation.ts:140-150`; CityId: `rapi:3355-3358`. Mas a resposta sai sem `success` (`rapi:3440-3441`) e a tela recusa qualquer resposta sem ele (`useRodonavesTracking.tsx:136`). Pelo código, a cotação continua não chegando à tela (NÃO VERIFICADO em chamada real) | checar (`rte_city_ids`) |
| 518df79 | Sincronização de rastreio no v3 com dicionário canônico | RTE-002, RTE-028 (parte RTE), RTE-073; CONS 4.2 ("rastreio Rodonaves duplica ocorrência") | RTE-002 RESOLVIDO; 073 MELHOROU | Último evento por data: `_shared/rodonaves-tracking.ts:91-97,122`. Deduplicação antes de inserir: `rapi:3972-3980`. O cron de sync veio depois (`20261212220000_rte_cron_sync_ocorrencia.sql`) | checar (cron) |
| 6969bea | Prazo vem da cotação; sai o domínio `01wapi` | RTE-003 | RESOLVIDO | `git grep 01wapi supabase src` vazio; `deadline` → `prazoPorCotacao` (`rapi:3490-3498`) | não |
| adbfb91 | Malha de atendimento pelo endereço de destino | RTE-004, RTE-048 | RTE-004 RESOLVIDO; 048 MELHOROU | `rapi:877-880` (`getWithHallsByDestinationAddressAndCustomers`); consulta antes de cotar em `CotacaoMultiCanal.tsx:590` | não |
| 7429cb8 | Rastreio unitário lendo `events[]`; aba de passos | RTE-005, RTE-057 | RTE-005 RESOLVIDO | `src/lib/rodonaves/trackingTypes.ts`; `RTETrackingPanel.tsx:353,392` (`eventosDoRastreio`) | não |
| 65002a2 | Webhook RTE com dicionário canônico; extravio não vira entrega; ADR | RTE-006 | RESOLVIDO | `rodonaves-webhook/index.ts:11,17-18,138`; `docs/adr/0017-rodonaves-webhook-fora-do-fluxo.md` | não |
| 9e9db19 | Health dos gateways na rota certa; DNE fora | RTE-007; CONS 4.3 ("health conta 404 como online") | MELHOROU; 4.3 NÃO RESOLVEU | Caminhos certos: `rapi:1125,1127` (`/webapi/healthcheck`); DNE fora (`rapi:1135-1138`). Mas `rapi:1195-1197` ainda dá "online" para qualquer HTTP, inclusive 404 | não |
| b52abde | CEP pelo endpoint real com cache | RTE-008 | MELHOROU | `_shared/rodonaves-address.ts:4,25` (`/webapi/city/zipcodeaddress`, cache de 1 mês). A ação `resolve-address` ainda não tem chamador no front (só `capabilities.ts:149`) | não |

## 2. Itens RESOLVIDOS nesta fatia

- **FRONT-017, FRONT-176**: cabeçalhos de segurança e cache no Vercel (deploy NÃO VERIFICADO).
- **UX-012, UX-118**: a tela não remonta mais a cada rota, e a transição é única.
- **UX-013, UX-014, UX-196**: um provider e um evento por navegação, gravado fora de `security_events`.
- **UX-023, UX-132, UX-134, UX-142, UX-143**: atalhos não disparam ao digitar, Alt+←/→ coerentes, Alt+C vai ao conteúdo.
- **UX-053, UX-122**: Voltar retoma a posição; abrir pelo menu começa no topo (as duas estavam ERRADO).
- **UX-059, UX-060**: os skip links funcionam (o alvo `#search` existe).
- **UX-073**: "Desfazer" na exclusão lógica.
- **UX-077, UX-147**: todo diálogo tem título acessível.
- **UX-095–098**: Nexus Blast com falha por canal, progresso, cancelar e conclusão.
- **UX-101, UX-102**: onboarding retomável e dispensável; o usuário novo não aparece mais como "concluído".
- **UX-103, UX-104**: saída segura no 2FA; reset de senha em etapas.
- **UX-110**: erro de rede, demora e servidor com textos diferentes.
- **UX-112, UX-113**: componente `ErrorState` em 43 telas, com "Tentar novamente".
- **UX-115, UX-116, UX-117**: sem clique duplo, resposta imediata com reversão, linha salva destacada.
- **UX-119, UX-189**: "menos movimento" vale também no framer-motion.
- **UX-120**: uma barra de carregamento, que só acende com espera real (estava ERRADO).
- **UX-121**: o leitor de tela anuncia cada tela nova.
- **UX-123, UX-126**: o aviso de offline mostra pendências; o convite de instalação aparece só para quem volta.
- **UX-127–131**: foco visível, resposta ao toque, contraste, testes de estado, busca única.
- **UX-135–141**: a busca abre o registro, acha telas com permissão, funciona no celular e dispara ações; menu e tabulação por teclado; foco no tema claro.
- **UX-144–146**: tabela, atalhos N/E/F e leitor de tela nas listagens.
- **UX-149–152**: um só corte de celular; tabelas viram cartão em 15 telas. O item da seção 7 (`PLANO_MELHORIAS:64` marcava a `ResponsiveTable` sem uso) passa a ser verdade.
- **UX-154–159, UX-161–166, UX-168**: celular e tablet completos: teclado numérico, toque de 44 px, rotação, barra inferior, mapa, gestos, puxar para atualizar, QR, testes de viewport.
- **UX-169–180**: estado na URL (filtros, página, ordem, abas, período), login e sessão expirada devolvem à tela certa, sessão sincronizada entre abas, dados frescos ao voltar.
- **UX-182–188, UX-190, UX-191, UX-193**: 404 útil, redirecionamentos, endereços legíveis, copiar link, testes de link direto, fonte (estava ERRADO), alto contraste, densidade, preferências no menu, idioma.
- **UX-194, UX-195, UX-198, UX-199**: telemetria de navegação, indicadores, comparação e canal "algo confuso" (no código; a gravação depende do banco).
- **RTE-002**: o sync lê o evento mais recente, usa o dicionário único e não duplica ocorrência.
- **RTE-003**: saiu o domínio desligado `01wapi`; o prazo vem da cotação.
- **RTE-004**: cobertura no endpoint certo.
- **RTE-005**: o rastreio unitário aparece na tela.
- **RTE-006**: webhook RTE neutralizado, com ADR.

- **CONS §7 #56 e A #53**: "reduzir movimento não faz nada" e "onboarding concluído para usuário novo" deixaram de valer.

Contagem: **105 itens RESOLVIDOS**: 95 UX, 2 FRONT, 5 RTE, o item `PLANO_MELHORIAS:64` da seção 7, mais §7 #56 e A #53.

**23 MELHOROU**:
- UX-084, 108, 109, 111, 124, 125, 148, 160, 167, 181, 197, 200;
- RTE-001, 007, 008, 048, 073;
- DB-NEW-04 (homologação);
- DB-NEW-01 / ANA-01;
- SEG-04;
- CONS 4.2 (cotação Rodonaves);
- CONS 4.3 (PWA `autoUpdate`);
- CONS 4.3 (rastreio Rodonaves sem cron; o cron veio em outro commit).

**NÃO RESOLVEU, apesar de o commit tocar no assunto:**
- UX-114: o commit é só de documento e afirma um esqueleto que o código não tem.
- GMAPS-006: o gitleaks ainda ignora `.env`.
- SEG-02: geobloqueio ganhou tela, mas ninguém aplica as regras.
- CONS 4.2: o Blast ainda conta registro pendente como "respondeu".
- RTE-035: "Testar conexão" Rodonaves.
- CONS 4.3: health conta 404 como online.
- RTE-001: a segunda falha (`success`) continua.

## 3. Novidades fora da auditoria

- **084e1fa**: patente para quem nunca subiu de nível (gatilho em INSERT e backfill de `user_levels.rank_id`).
- **d511c01**: o recebedor é registrado na baixa manual (Envios e Kanban). O admin pode excluir ocorrência, com confirmação e checagem de `count`. Os relatórios agendados mostram último envio, próximo envio e "atrasado há N min".
- **ba3406e**: a homologação de transportadora passa a ser cópia do Singu V2 (`homologacao_origem`, `homologacao_singu_id`, `homologacao_validade`). Transportadora não homologada fica fora de coleta e cotação. É uma decisão de produto nova (DD-03/DD-36), não um item da auditoria.
- **c0b42bf**: correções miúdas.
  - A busca global escapa aspas e barra (`ilikeOr`), o que fecha uma injeção de filtro PostgREST que não estava listada.
  - O alerta de SLA não é consumido com a configuração desligada.
  - O MFA tem `useCallback` correto.
  - O agendamento mantém o diálogo aberto na falha.
  - O prompt de notificação fecha ao negar.
  - `useOnlineStatus` tem timeout de 8 s.
  - O terminal tático rola ao abrir.
- **4c6f962, 95a6328, 17deb91, 978e1c1, 8927077**: documentos (zero perda, roteiros, regra da URL, anotação do plano).
- **53c0529** (observação): o `Permissions-Policy` traz `geolocation=()`. Hoje nada no `src` usa GPS, mas a futura página do motorista com GPS (GMAPS-081) vai ser bloqueada pelo navegador até esse cabeçalho mudar.
- **65002a2** (observação): agora existem dois ADR com o número 0017 (`0017-rodonaves-webhook-fora-do-fluxo.md` e `0017-braspress-cotacao-e-rastreio.md`).

## 4. Checar no banco

| O quê | Por quê | Commit |
|---|---|---|
| Se a migration `20261206072200_patente_no_insert_user_levels` está em `schema_migrations`; o gatilho `on_user_level_up` com INSERT; `user_levels` sem `rank_id` nulo | Patente para quem nunca subiu de nível | 084e1fa |
| Se `20261206205300_transportadora_nasce_nao_homologada` foi aplicada; as 5 transportadoras com `homologacao_origem='legado'`; default `homologada=false`; o gatilho `fn_guarda_homologacao_transportadora` ativo | Total Express e Correios continuam "homologadas (legado)": decidir se rebaixa | ba3406e |
| Comando do `cron.job` `predict-delays-every-30min` (as duas chaves iguais); `net._http_response` das últimas 24 h sem 401; `ai_delay_predictions` > 0; e se `vault.service_role_key` é deste projeto (DB-NEW-08) | Sem isso a previsão de atraso continua parada | 093278e |
| `telemetry_logs`: policy de INSERT para `authenticated` e linhas com categoria `navegacao` | Os eventos, indicadores, linha de base e o canal "confuso" gravam ali; se o RLS recusar, o painel fica vazio sem erro | e62127c, 23049d1, 7b56207, f6d47b6, d5d576f, 3ccab03 |
| `security_events`: sumiram as linhas `page_view` novas depois de 2026-12-08? | Confirma a UX-196 em produção | 7b56207 |
| `public.rte_city_ids` existe e está populada (migration `20261207223000_rte_city_ids`) | Sem CityId a cotação v3 sai com cidade 99999 | a3ea7ad |
| `cron.job` do sync Rodonaves (migration `20261212220000_rte_cron_sync_ocorrencia`) ativo, e `ocorrencias` sem duplicatas por `entrega_id` e `tipo_ocorrencia` | Rastreio automático e sem ocorrência repetida | 518df79 |
| `geo_blocking_rules`: só admin lê e grava (RLS), e nenhuma função do servidor a consulta | A tela nova grava regras que não bloqueiam nada | d511c01 |
| `ocorrencias`: policy de DELETE só para admin | A exclusão nova depende disso | d511c01 |
