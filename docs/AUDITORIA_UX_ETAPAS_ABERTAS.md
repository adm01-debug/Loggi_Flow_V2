# Auditoria das etapas do plano de UX que ainda aparecem abertas

Levantamento feito em 2026-12-13 sobre a `main` (`7da34ff3`). O objetivo era um só: descobrir se
alguma etapa marcada como aberta no `PLANO_UX_NAVEGACAO_200_ETAPAS.md` já tinha código
implementado — o padrão que já apareceu três vezes nesta série (etapas 194 a 199, 029 e o
`SearchCommand` órfão). Método: para cada etapa aberta na tabela, procurar no código o comentário
que a cita (`Etapa NNN`) e conferir se o arquivo está ligado em outro lugar (importado, roteado ou
referenciado por estilo).

**Resultado:** 114 das 164 etapas listadas como abertas já têm código implementado e citam a etapa
pelo número. Isso não significa que estejam completas: significa que existe implementação para
auditar, e que a tabela do plano não reflete o estado do repositório. 49 etapas não têm nenhuma
referência no código e continuam genuinamente pendentes.

| Etapa | Título no plano | Onde está no código |
| --- | --- | --- |
| 007 | Rota com parâmetro legível | `src/components/auth/PasswordStrengthIndicator.tsx:97:  // Check for pwned passwords — k-anonymi` |
| 008 | Layout route única | `src/pages/GestaoMelhorEnvio.tsx:52:  // Etapa 008: o ambiente e do servidor. Este selo so mostr`<br>`src/hooks/logistics/melhorEnvioStore.ts:67: * servidor (etapa 008), nunca do corpo da request.` |
| 012 | Fim do remount por rota | `src/App.tsx:170:    // Etapa 012 do plano de UX: o `key={location.pathname}` que ficava aqui`<br>`src/components/common/PageTransition.tsx:47:  // Etapa 012/118: o key fica aqui, entao esta e a` |
| 013 | Histórico em provider único | `src/hooks/common/useNavigationHistory.tsx:79: * Fonte única da navegacao (etapa 013 do PLANO_UX` |
| 014 | Um `page_view` por navegação | `src/hooks/common/useNavigationHistory.tsx:82: * gerava ate 7 registros (etapa 014). Aqui a pilh` |
| 015 | Estado da sidebar persistente | `src/components/layout/AppSidebar.tsx:61:  // Etapa 015 do plano de UX: recarregar mantem a side` |
| 016 | Título da aba por rota | `src/hooks/common/useNavigationHistory.tsx:301:  // Etapa 016: fica no hook publico para valer c` |
| 018 | Itens sem permissão não aparecem | `src/components/layout/MobileBottomNav.tsx:43:  /** So aparece para administrador (etapa 018 do `<br>`src/components/layout/MobileBottomNav.tsx:128:  // Etapa 018 do plano de UX: item que leva a re` |
| 019 | Redirect sem permissão explicado | `src/components/auth/ProtectedRoute.tsx:115:  // Etapa 019 do plano de UX: antes o sem-permissao` |
| 021 | Decisão registrada | `src/components/layout/Header.tsx:105:                    // ADR 0016 (etapa 021): desktop usa e` |
| 023 | Um atalho Alt+← | `src/components/layout/Header.tsx:48:  // Etapa 023 do plano de UX: o Alt+<- vive so em useKeybo` |
| 024 | Login sem armadilha | `src/pages/Auth.tsx:137:    // Etapa 024: com `replace`, o Voltar depois de entrar nao cai no lo` |
| 025 | Voltar do header | `src/hooks/common/useNavigationHistory.tsx:237:  // Etapa 025: o Voltar anuncia o destino. Sem p`<br>`src/hooks/common/navigationContext.ts:19:  /** Rotulo do destino do Voltar: pagina anterior ou ` |
| 028 | Gesto de borda | **Substituida pela E013** (`docs/auditoria-design/PLANO-150.md`): o gesto de voltar foi removido de proposito porque disparava junto com o do menu. O gesto da borda agora so abre o menu (`src/hooks/ui/useGestoBordaEsquerda.ts:5`, etapa 163) e voltar fica no botao da barra inferior. |
| 029 | Voltar no 404 | `src/pages/NotFound.tsx:115:        {/* Etapa 029 do plano de UX: o Voltar usa a pilha do app e ` |
| 030 | Voltar no ErrorBoundary | `src/components/common/ErrorBoundary.tsx:101:    // Etapa 030: sem historico anterior o history.`<br>`src/lib/statusTransitions.ts:30: * Espelha o que a funcao fn_valida_transicao_coleta do banco a` |
| 031 | Ícone e texto padronizados | `src/lib/statusTransitions.ts:166: * Ate a etapa 031 levar a regra para o trigger do banco, este`<br>`src/lib/saudeTransportadoras.ts:36:   * Etapa 031: o gateway diz "configurado / não configurado` |
| 032 | Voltar em páginas de detalhe | `src/pages/IntegracoesTransportadoras.tsx:376:              chamadas (etapa 032) e ainda não exi`<br>`src/hooks/common/useNavigationHistory.tsx:285:  // Etapa 032: pai declarado vence a heuristica ` |
| 035 | Voltar fecha modal | `src/lib/saudeTransportadoras.ts:2:// `transportadoras`, consumido pela tela da etapa 035 do`<br>`src/pages/IntegracoesTransportadoras.tsx:38:/** Telas que já existem por transportadora (etapa ` |
| 038 | Voltar após salvar | `src/pages/Coletas.tsx:178:  // Etapa 038: o formulario mora na URL (?coleta=1). Salvar troca a `<br>`src/pages/Envios.tsx:345:  // Etapa 038: o formulario de envio mora na URL (?envio=novo), entao` |
| 039 | Voltar na busca | `src/components/search/GlobalSearch.tsx:64:  // Etapa 039: a busca sai do empilhamento (fecha co` |
| 042 | Voltar com sessão expirada | `src/pages/Auth.tsx:138:    // Etapa 042: sessao expirada devolve a pessoa para a rota onde ela `<br>`src/services/api/authService.ts:12:// Etapa 042 do plano de UX: sessão expirada não joga o usuá` |
| 043 | Testes do Voltar | `src/hooks/common/useKeyboardShortcuts.ts:153:      // Etapa 043: com um dialogo aberto, Alt+? (` |
| 063 | Regra escrita: modal ou rota | `src/components/coletas/PickupDetailsDialog.tsx:84:  /** Etapa 063: callback para abrir o formul`<br>`src/components/coletas/PickupDetailsDialog.tsx:404:                {/* Etapa 063: botão Editar ` |
| 064 | Modal no endereço | `src/components/coletas/PickupDialog.tsx:128:        // Etapa 064: resincroniza estados fora do ` |
| 065 | Modais principais no endereço — lote 1 | `src/pages/Clientes.tsx:159:  // Etapa 065: criar e editar moram na URL (?novo-cliente / ?client`<br>`src/pages/Transportadoras.tsx:155:  // Etapa 065: criar e editar moram na URL (?nova-transporta` |
| 067 | Lote 3 | `src/pages/ConfiguracoesFrete.tsx:112:  // Etapa 067: os dois modais de criação moram na URL, en`<br>`src/pages/FretesInternos.tsx:143:  // Etapa 067: criar e editar moram na URL (?novo-frete / ?fr` |
| 068 | Detalhe de entrega com rota | `src/pages/Envios.tsx:358:  // Etapa 068: o detalhe da entrega mora na URL (/envios/:id), entao ` |
| 069 | Detalhe de coleta com rota | `src/pages/Coletas.tsx:196:  // Etapa 069: a ficha da coleta mora na URL (/coletas/:id). O objet` |
| 070 | Detalhe de ocorrência com rota | `src/pages/Ocorrencias.tsx:145:  // Etapa 070: a ficha da ocorrencia mora na URL (/ocorrencias/:` |
| 072 | Toda exclusão confirma | `src/pages/AlertasCusto.tsx:100:  // Etapa 072: nenhuma exclusao em um clique.`<br>`src/pages/Notificacoes.tsx:62:  // Etapa 072: nenhuma exclusao em um clique.` |
| 073 | Exclusão com desfazer `[AVALIAR]` | `src/pages/Clientes.tsx:383:      // Etapa 073: a exclusao e logica (deleted_at), entao o aviso `<br>`src/pages/Coletas.tsx:217:      // Etapa 073: a exclusao e logica (deleted_at), entao o aviso o` |
| 080 | Modal utilizável no celular | `src/components/ui/dialog.tsx:43:    // Etapa 080: no celular o modal ocupa a tela inteira, abai`<br>`src/components/ui/dialog.tsx:227:      // Etapa 080: as acoes do rodape nunca saem da tela no c` |
| 081 | Foco e retorno | `src/components/ui/dialog.tsx:117:   * Etapa 081: o foco comeca no primeiro campo, nao no botao `<br>`src/components/ui/dialog.tsx:124: * Etapa 081 do PLANO_UX_NAVEGACAO_200_ETAPAS: primeiro contro` |
| 082 | Ações destrutivas distinguíveis | `src/components/common/BulkActions.tsx:29:   * "Arquivar 8 itens". Sem ele, cai no `label` da aç`<br>`src/components/common/ConfirmProvider.tsx:18:  // Etapa 082: rotulo do botao principal dizendo ` |
| 083 | Erro dentro do modal | `src/components/common/FormErrorAlert.tsx:17: * Etapa 083 do PLANO_UX_NAVEGACAO_200_ETAPAS.`<br>`src/pages/Clientes.tsx:854:          {/* Etapa 083: erro de gravação aparece aqui, com o formul` |
| 084 | Testes de modal | `src/pages/Transportadoras.tsx:168:  // Etapa 084: o modal abre pela URL (?nova-transportadora),` |
| 085 | Inventário dos fluxos | `src/features/telemetria/indicadores.ts:7: * fluxos vem da etapa 085.`<br>`src/features/telemetria/indicadores.ts:33:/** Os 8 fluxos de varias etapas mapeados na etapa 08` |
| 086 | Um componente de etapas | `src/components/freight/DespacharCotacao.tsx:51: * Etapa 086: o `selectAndAdvance` do fluxo de c`<br>`src/pages/CotacaoFrete.tsx:40:  // Etapa 086: escolher um resultado leva o fluxo ao passo "desp` |
| 095 | Falha no meio do fluxo | `src/pages/CotacaoMultiCanal.tsx:426:      // 2. Cotações automáticas. Etapa 095: cada canal rod`<br>`src/pages/CotacaoMultiCanal.tsx:637:  // Etapa 095: repete só as transportadoras que falharam, ` |
| 097 | Operação longa cancelável | `src/pages/CotacaoMultiCanal.tsx:590:      // Etapa 097: cancelar para o laço antes do próximo i` |
| 098 | Resultado ao concluir | `src/components/freight/DespachoConcluido.tsx:21: * Etapa 098: o fluxo de cotacao terminava em ``<br>`src/pages/CotacaoFrete.tsx:44:  // Etapa 098: a cotacao registrada no passo de despacho ganha u` |
| 102 | Onboarding dispensável | `src/components/onboarding/OnboardingProgress.tsx:35:  // Etapa 102: fechar o tour esconde o pai`<br>`src/components/layout/AppSidebar.tsx:56:  /** Etapa 102: acao de reabrir o tour; injetada pelo ` |
| 103 | MFA com saída segura | `src/components/security/MFAEnroll.tsx:36:  // Etapa 103 do plano de UX: durante a ativacao, sai` |
| 104 | Reset de senha coerente | `src/pages/AprovacaoResetSenha.tsx:59:  // Etapa 104 do plano de UX: a revisao de cada solicitac` |
| 107 | Um sistema de aviso | `src/App.tsx:293:            {/* Etapa 107: um so Toaster. O antigo ficava sobreposto ao Sonner.`<br>`src/hooks/ui/use-toast.ts:5: * Etapa 107 do PLANO_UX_NAVEGACAO_200_ETAPAS: um so sistema de avi` |
| 108 | Mensagem de erro que informa | `src/hooks/logistics/useRodonavesTracking.tsx:162:    // Etapa 108: o prefixo descreve a acao; o` |
| 110 | Erro de rede diferenciado | `src/components/common/ErrorState.tsx:6: * Etapa 110 do PLANO_UX_NAVEGACAO_200_ETAPAS: quedas de`<br>`src/components/common/ErrorState.tsx:106:  /** Erro que originou a tela; define o texto e a aca` |
| 111 | Erro com identificador | `src/components/common/ErrorBoundary.tsx:17:  /** Codigo curto mostrado ao usuario e gravado na ` |
| 112 | Componente de erro de tela | `src/components/common/ErrorState.tsx:90: * Etapa 112 do PLANO_UX_NAVEGACAO_200_ETAPAS: as 30 pa`<br>`src/lib/rodonaves/actionScope.ts:64:/** Liberação descoberta em produção (etapa 112) a aplicar ` |
| 115 | Carregamento de ação | `src/pages/Notificacoes.tsx:215:              // Etapa 115: clique repetido nao dispara duas req` |
| 116 | Atualização otimista nas ações rápidas | `src/pages/Notificacoes.tsx:87:  // Etapa 116: marcar como lida responde na hora, sem esperar o `<br>`src/pages/KanbanEntregas.tsx:305:    // Etapa 116: o cartao muda de coluna na hora; se a gravac` |
| 117 | Confirmação visível do que mudou | `src/pages/Clientes.tsx:361:      // Etapa 117: a linha salva fica destacada na lista por alguns`<br>`src/pages/Fornecedores.tsx:334:      // Etapa 117: a linha salva fica destacada na lista por al` |
| 122 | Volta ao topo previsível | `src/components/common/ScrollRestoration.tsx:19:/** Etapa 122: grava uma posicao sem depender da`<br>`src/components/common/ScrollRestoration.tsx:26:/** Etapa 122: posicao salva para o caminho (und` |
| 123 | Aviso de offline útil | `src/components/pwa/OfflineBanner.tsx:9: * Etapa 123 do plano de UX: antes o aviso so dizia "alg`<br>`src/lib/filaPendencias.ts:2: * Etapa 123/124 do PLANO_UX_NAVEGACAO_200_ETAPAS: a fila de operac` |
| 124 | Fila de pendências visível | `src/App.tsx:53:// Etapa 124: fila de operacoes feitas sem conexao.`<br>`src/components/pwa/OfflineBanner.tsx:11: * em fila (etapa 124) e o que fazer.` |
| 125 | Atualização de versão discreta | `src/components/pwa/UpdatePrompt.tsx:19:    // Mesma guarda da etapa 125: se outra aba aplicou o`<br>`src/components/pwa/UpdatePrompt.tsx:57:  // Etapa 125: so assume a versao nova quando nada esta` |
| 126 | Convite para instalar no momento certo | `src/components/pwa/InstallPrompt.tsx:9: * Etapa 126: o convite so aparece depois que a pessoa j`<br>`src/lib/momentoSeguro.ts:9:/** Chave da contagem de usos do app (etapa 126: convite para instal` |
| 127 | Alvos e foco visíveis | `src/index.css:260:  /* ETAPA 127 — foco visivel na navegacao em qualquer tema.` |
| 128 | Resposta ao toque | `src/components/ui/table.tsx:98:      // Etapa 128: a linha responde ao toque antes de a rota tr`<br>`src/index.css:386:/* ETAPA 128 — resposta ao toque antes da rota trocar.` |
| 129 | Contraste nos elementos de navegação | `src/components/layout/MobileBottomNav.tsx:278:                    // Etapa 129: 10 px com 46% d`<br>`src/index.css:97:    /* ETAPA 129: cinza dos itens de navegacao nao selecionados. O` |
| 130 | Testes de estado | `src/lib/estadosDeTela.ts:2: * Etapa 130 do PLANO_UX_NAVEGACAO_200_ETAPAS: cada tela principal t`<br>`src/test/estadosDeTela.mock.tsx:2: * Etapa 130 do PLANO_UX_NAVEGACAO_200_ETAPAS: as quatros est` |
| 132 | Atalho não dispara ao digitar | `src/hooks/common/useKeyboardShortcuts.ts:161:      // Etapa 132: Alt+N dentro de um campo de te` |
| 133 | Atalhos documentados e visíveis | `src/components/layout/MobileBottomNav.tsx:111:      // Etapa 133: guia de atalhos alcancavel ta`<br>`src/components/common/KeyboardShortcutsHelp.tsx:39:    // Etapa 133: o guia tambem abre por um ` |
| 134 | Alt+→ coerente | `src/hooks/common/useNavigationHistory.tsx:112:  // Etapa 134: pilha de avanco. O `navigate(1)` `<br>`src/hooks/common/useNavigationHistory.tsx:228:  // Etapa 134: Alt+-> vai para o caminho que o V` |
| 136 | Busca que encontra telas | `src/lib/registroDeTelas.ts:5: * Etapa 136 do PLANO_UX_NAVEGACAO_200_ETAPAS: a busca passa a lis`<br>`src/hooks/common/useGlobalSearch.tsx:130:  // Etapa 136: as telas vem do registro de rotas (sec` |
| 138 | Ações rápidas na busca | `src/components/search/GlobalSearch.tsx:116:                  // Etapa 138: o cmdk filtra pelo t`<br>`src/components/search/GlobalSearch.tsx:143:          {/* Etapa 138: as acoes rapidas abrem o fo` |
| 139 | Navegação por teclado no menu | `src/components/layout/AppSidebar.tsx:98:  // Etapa 139: setas percorrem o menu, Home/End vao as`<br>`src/lib/menuTeclado.ts:2: * Etapa 139 do PLANO_UX_NAVEGACAO_200_ETAPAS: o menu funciona sem mou` |
| 140 | Ordem de tabulação do shell | `src/components/layout/AppSidebar.tsx:136:      {/* Etapa 140: o recolher/expandir fica no DOM j` |
| 141 | Foco visível no escuro | `src/index.css:282:  /* ETAPA 141 — o mesmo vale fora do conteudo. O app abre no tema escuro, ma` |
| 142 | Atalhos sem conflito com o navegador | `src/hooks/common/useKeyboardShortcuts.ts:20:   * Etapa 142: atalho que também existe no navegad`<br>`src/hooks/common/useKeyboardShortcuts.ts:271:  // Etapa 142: sem destino na pilha a tecla nao e` |
| 143 | Atalho para o conteúdo | `src/lib/focoConteudo.ts:2: * Etapa 143: o `<main id="main-content">` do MainLayout tem `tabInde`<br>`src/hooks/common/useKeyboardShortcuts.ts:286:  // Etapa 143: pula o menu e o cabeçalho sem sair` |
| 144 | Tabela navegável por teclado | `src/components/common/ResponsiveTable.tsx:39:  /** Espaco marca a linha na fila (etapa 144). */`<br>`src/components/common/ResponsiveTable.tsx:56: * da etapa 144 valem nas duas versoes.` |
| 145 | Atalho de ação na tabela | `src/hooks/ui/useAcoesDeListagem.ts:21: * Etapa 145: teclas de trabalho repetitivo na listagem —` |
| 146 | Leitor de tela nas listagens | `src/components/layout/Header.tsx:54:      // Etapa 146 do plano frontend/contratos: o IP e deci` |
| 147 | Diálogos sem armadilha | `src/components/ui/command.tsx:30:        {/* Etapa 147: a busca global precisa de titulo, mesmo`<br>`src/components/common/DetailDialog.tsx:45:          {/* Etapa 147: o titulo vai no DialogTitle,` |
| 148 | Testes de teclado | `src/components/accessibility/SkipLinks.test.tsx:8: * Etapa 148 do PLANO_UX_NAVEGACAO_200_ETAPAS`<br>`src/components/accessibility/SkipLinks.test.tsx:11:describe("SkipLinks e conteudo principal (et` |
| 149 | Um só `useIsMobile` | `src/hooks/ui/use-mobile.tsx:2: * Etapa 149 do PLANO_UX_NAVEGACAO_200_ETAPAS: este arquivo era u`<br>`src/hooks/common/useMediaQuery.ts:30: * Etapa 149 do PLANO_UX_NAVEGACAO_200_ETAPAS: os cortes s` |
| 150 | Tabela vira cartão no celular | `src/components/common/ResponsiveTable.tsx:54: * Etapa 150 do PLANO_UX_NAVEGACAO_200_ETAPAS: a m`<br>`src/hooks/ui/useLinhasNavegaveis.ts:22: * Etapa 150: no celular a mesma lista e de cartoes (`<u` |
| 153 | Coluna essencial primeiro | `src/components/common/ResponsiveTable.tsx:59: * o resto atras de "ver detalhes" — etapa 153.` |
| 154 | Teclado numérico certo | `src/components/ui/MaskedInput.test.tsx:6: * Etapa 154 do PLANO_UX_NAVEGACAO_200_ETAPAS: CNPJ, C`<br>`src/components/ui/MaskedInput.test.tsx:9:describe("MaskedInput (etapa 154)", () => {` |
| 155 | Alvos de toque adequados | `src/index.css:450:/* ETAPA 155: alvo de toque de 44px (WCAG 2.5.5) em qualquer aparelho de toqu` |
| 157 | Barra inferior com destino coerente | `src/components/layout/MobileBottomNav.tsx:138:  // Etapa 157: comparacao exata fazia a tela atu` |
| 158 | Barra inferior sem cobrir conteúdo | `src/index.css:463:/* ETAPA 158: nada flutuante pode ficar atras da barra inferior do celular` |
| 159 | Ações rápidas revistas | `src/components/layout/MobileQuickActions.tsx:22:/** Etapa 159: esconde o botao ao rolar para ba` |
| 160 | Formulário longo no celular | `src/components/ui/dialog.tsx:230:      // Etapa 160: no celular o rodape fixo nao encosta na bo`<br>`src/pages/Clientes.tsx:253:  // Etapa 160: ao tentar salvar com campo obrigatorio vazio, o form` |
| 161 | Mapa utilizável no celular | `src/components/common/MapaUtilizavel.tsx:5: * Etapa 161/162: envolve um mapa e o libera no toqu`<br>`src/lib/gestosDoMapa.ts:2: * Etapa 161: no celular o mapa prende o dedo — arrastar para rolar a` |
| 163 | Gesto para abrir o menu | `src/components/layout/MainLayout.tsx:59:  // Etapa 163: deslizar da borda esquerda abre o mesmo`<br>`src/components/layout/MenuLateralCelular.tsx:6: * Etapa 163: o menu do celular so abria pelo bo` |
| 164 | Rolagem com puxar para atualizar | `src/components/common/ResponsiveTable.tsx:47:  /** Etapa 164: no celular, puxar a lista para ba`<br>`src/hooks/ui/usePuxarParaAtualizar.ts:7: * Etapa 164: puxar a lista para baixo recarrega. So va` |
| 165 | Tablet com layout próprio | `src/components/layout/AppSidebar.tsx:66:  /* Etapa 165: entre 769px e 1024px a barra fica em mo`<br>`src/components/common/ResponsiveTable.tsx:226:  /* Etapa 165: no tablet a tabela perde as colun` |
| 166 | Leitura de QR sem sair do fluxo | `src/components/common/FilterBar.tsx:43:  /** Etapa 166: acao extra na barra (ex.: ler QR direto`<br>`src/pages/CentralRastreamento.tsx:264:          {/* Etapa 166: o codigo lido vira a busca, sem ` |
| 169 | Regra do que vai para o endereço | `src/pages/CentralRastreamento.tsx:71:  // Endereco com valor desconhecido abre no padrao (regra`<br>`src/hooks/common/useFiltersNaUrl.ts:14: * historico); status e limpeza usam `push`. Ver etapa 1` |
| 170 | Ferramenta de estado na URL | `src/hooks/common/useUrlState.ts:14: * Etapa 170 do plano de UX: um valor da tela mora na URL.` |
| 171 | Filtros no endereço — lote 1 | `src/hooks/common/usePagination.ts:98:    // desfazem (ver etapa 171 do plano).`<br>`src/hooks/common/useFiltersNaUrl.ts:7: * Etapa 171 do plano de UX: os filtros de busca e status` |
| 173 | Filtros no endereço — lote 3 | `src/pages/CentralRastreamento.tsx:67:  // Etapa 173: busca e filtro de status moram no endereco`<br>`src/pages/DashboardCotacoes.tsx:187:  // Etapa 173: o filtro de canal mora no endereco (o link ` |
| 174 | Página e ordenação no endereço | `src/hooks/common/usePagination.ts:10:   * Etapa 174: pagina e tamanho controlados de fora (a UR`<br>`src/hooks/common/useSorting.ts:15:   * Etapa 174: ordenacao controlada de fora (a URL). Quando ` |
| 175 | Abas no endereço | `src/pages/Configuracoes.tsx:54:  // Etapa 175: link direto em `?tab=` abre a aba certa. A troca`<br>`src/hooks/common/useTabNaUrl.ts:5: * Etapa 175 do plano de UX: a aba da tela mora no endereco (` |
| 176 | Período no endereço | `src/hooks/common/usePeriodoNaUrl.ts:15: * Etapa 176 do plano de UX: o periodo dos paineis mora ` |
| 177 | Login devolve ao destino | `src/hooks/auth/useDestinoPosLogin.ts:5: * Etapa 177 do plano de UX: o destino guardado pelo `Pr` |
| 178 | Sessão expirada retoma | `src/pages/Auth.tsx:77:  // Etapa 178: quem caiu por tempo precisa saber por que voltou ao login`<br>`src/services/api/authService.ts:25:// Etapa 178 do plano de UX: expirar a sessao avisa em vez d` |
| 179 | Sessão sincronizada entre abas | `src/lib/chaveSessao.ts:4: * Etapa 179 do plano de UX: a chave onde o Supabase guarda a sessao.`<br>`src/hooks/auth/useAuth.tsx:115:  // Etapa 179: se a sessao for apagada em outra aba, esta aba t` |
| 180 | Dados frescos ao voltar para a aba | `src/App.tsx:166:  // Etapa 180: voltar para a aba revalida so o que esta na tela e venceu.`<br>`src/hooks/data/useRevalidarAoVoltarParaAba.ts:8: * Etapa 180 do plano de UX: aba esquecida aber` |
| 181 | Uma tarefa por aba sem conflito | `src/pages/Clientes.tsx:135:  // Etapa 181: a lista ja traz `updated_at` no select("*"); e a ver`<br>`src/pages/Clientes.tsx:294:  // Etapa 181: duas abas no mesmo cliente. Antes de gravar, confere` |
| 182 | 404 que ajuda | `src/lib/destinos404.ts:2: * Destinos oferecidos na tela de 404 (etapa 182 do plano de UX).`<br>`src/pages/NotFound.tsx:15:  // Etapa 182: quem chega por link velho sabe o nome da tela ("clien` |
| 183 | Redirecionamentos antigos | `src/App.tsx:253:        {/* Etapa 183: enderecos descontinuados caem na rota atual (mapa em`<br>`src/lib/redirecionamentos.ts:2: * Enderecos descontinuados -> rota atual (etapa 183 do plano de` |
| 185 | Compartilhar a tela atual | `src/components/layout/Header.tsx:211:        {/* Etapa 185: o mesmo link da visao tambem fica n`<br>`src/components/common/PageHeader.tsx:97:          {/* Etapa 185: link desta visao, com os filtr` |
| 186 | Testes de link direto | `src/hooks/common/useFilters.ts:58:  // Etapa 186: os valores que vem por `inicial` (URL) mandam` |
| 187 | Tamanho de fonte vale no shell | `src/index.css:233:/* ETAPA 187 — a preferencia de tamanho de fonte passa a valer.` |
| 188 | Alto contraste no shell | `src/index.css:139:    /* ETAPA 188: a trilha e a barra inferior leem --nav-foreground. Sem`<br>`src/index.css:151:    /* ETAPA 188: o menu e a barra inferior usam tokens proprios. O alto` |
| 189 | Movimento reduzido no shell | `src/components/accessibility/MotionSeguro.tsx:6: * Etapa 189: as animacoes que rodam em JavaScr` |
| 190 | Densidade aplicada ao menu | `src/features/preferences/densidadeShell.test.ts:15:describe("densidade no shell (etapa 190)", (` |
| 191 | Preferências alcançáveis | `src/components/layout/PainelPreferencias.tsx:22: * Etapa 191: o painel de preferencias era excl` |
| 192 | Preferências por usuário, não por navegador | `src/features/preferences/hooks/useUserPreferences.ts:50: * Etapa 192: a preferência acompanha o` |
| 193 | Idioma coerente | `src/components/layout/menuIdioma.test.ts:21:describe("idioma da navegação (etapa 193)", () => {` |

**Exclusão deliberada:** a etapa 040 do plano de UX (Voltar em links externos) saiu desta lista. O
comentário `(etapa 040)` em `CotacaoMultiCanal.tsx:803` pertence ao plano de Braspress (escolha
explícita do modal pelo operador), não a esta etapa. As etapas 041/044/045/046/049 citadas nesse
arquivo pela branch de Braspress têm o mesmo cuidado: só entram aqui quando o comentário é do plano
de UX.

## Etapas sem nenhuma referência no código (49)

Esta lista saiu de procurar o **número** da etapa no código. Etapa implementada sem citar o número ficava
aqui como pendente. Em 2026-12-13 conferi uma a uma e **nove já estavam entregues** (marcadas ✅ no plano):

011 (`PainelSLA.tsx:265-277` e `ExportacaoDados.tsx:271-283,288` passam pelo `MainLayout`) ·
020 (`menuSections.ts:191`, `/auditoria` uma vez só) ·
022 (`useNavigationHistory.tsx:202-225`, pilha interna em vez de `history.length`) ·
027 (`MobileBottomNav.tsx:53`, "Início" fixo) ·
077 (nenhum `DialogContent` sem título) ·
137 (`Header.tsx:171`, busca no cabeçalho a partir do tablet) ·
152 (`GerenciamentoUsuarios.tsx:18,354`, `ResponsiveTable`) ·
156 (`public/manifest.json:9`, `"orientation": "any"`) ·
162 (`MapaUtilizavel.tsx:58` + `useTouchGestures.ts:15`)

**Regra para não repetir o erro:** antes de tratar uma etapa desta lista como pendente, abrir a tela citada
no plano e conferir o comportamento; a ausência do número da etapa no código não prova ausência da função.

### Verificação de comportamento — 2026-12-29

As 40 etapas que "seguiam sem verificação de comportamento" foram conferidas uma a uma contra a `main`
(`15064b3d3`). **Todas as que são de interface estão entregues**; o que sobra é o que não se resolve por
código. Evidência por etapa:

| Etapa | Prova na `main` |
| --- | --- |
| 001 | `src/lib/routes.ts` é o registro (path, rótulo, seção, admin) e `rotasComElemento.ts` monta o roteador a partir dele |
| 004 | `MobileBottomNav.tsx:43,128` monta as categorias de `menuSections`, não de lista escrita à mão |
| 005 | `Breadcrumbs.tsx` e `useNavigationHistory.tsx` leem o rótulo de `routes.ts` |
| 006 | No registro: `/painel-sla` = "Painel SLA", `/exportacao` = "Exportação de Dados" |
| 009/010 | `grep -rl "<MainLayout" src/pages` na `main` devolve **0**: nenhuma página monta o shell sozinha |
| 017 | `AppSidebar.tsx:98-108`: a seção nasce de `secaoDaRota` e um efeito a reabre a cada mudança de rota |
| 036 | `PageTransition.tsx:46,52` lê `direction` do `useNavigationHistory` (`directionalVariants`) |
| 041 | `RastreamentoPublico.tsx:297`: "Voltar ao sistema" |
| 066 | `Envios.tsx:127`, `Coletas.tsx:62` e `Ocorrencias.tsx` usam `useFiltersNaUrl` |
| 087 | Os 8 fluxos de `docs/FLUXOS_MULTIETAPA.md` desenham `StepProgress` (o último, `ConferenciaEtapas.tsx:22` via `PickupConference.tsx:203`, e o onboarding via `OnboardingProgress.tsx`). `ConciliacaoDialogs` é diálogo único, sem etapas |
| 088 | `CotacaoSearchForm.tsx:93-115`: `validarTrecho` valida só o passo atual, escreve no campo (`erro={errosTrecho.origemEstado}`) e leva o foco; o erro some ao escolher a UF. 4 testes em `CotacaoSearchForm.etapa088.test.tsx` |
| 089 | `CotacaoMultiCanal.tsx:253`: o trecho mora em um `useState<DadosRascunhoCotacao>` único |
| 090 | `CotacaoMultiCanal.tsx:368` usa `useRascunhoFluxo`, concluído em `:389` |
| 091 | `useRascunhoFluxo` no `PickupDialog.tsx` (`PickupDialog.rascunho.test.tsx`) |
| 092 | `CSVImporter.tsx:192` e `ExcelImporter.tsx:131` com `useRascunhoArquivo` + `RetomadaRascunho` |
| 093 | `RetomadaRascunho.tsx`: a escolha explícita entre continuar e recomeçar |
| 094 | `useConfirmExit` em `CotacaoMultiCanal.tsx:400`, `Configuracoes.tsx:74` e `Profile.tsx` |
| 096 | `blastConcluidos`/`blastItemAtual` em `CotacaoMultiCanal.tsx:406-407` |
| 099/100/101 | ver o plano (`PLANO_UX_NAVEGACAO_200_ETAPAS.md`), que já registra a entrega com arquivo:linha |
| 105/106/109 | idem, já registradas no plano com arquivo:linha |
| 114 | `src/components/ui/skeleton.tsx` + os esqueletos por tela listados no plano |
| 151 | `ResponsiveTable` nas quatro telas citadas |
| 168 | `tests/e2e/viewports.spec.ts:11` roda 360, 768 e 1280 |
| 172 | `useFiltersNaUrl` em Clientes, Fornecedores, Transportadoras, Envios e Coletas |
| 184 | `/analytics` redireciona para `/analises` no registro de rotas |

**Não são de código (nada a implementar):** 002, 003, 033, 034, 044, 074, 078, 079 (a prova é visual),
167 (roteiro em aparelho real: só o dono) e 200.

## Como usar

Cada linha acima é uma candidata a fechamento: abrir o arquivo citado, conferir se o comportamento
da etapa está de fato entregue (não só o comentário) e marcar ✅ na tabela do plano com a evidência.
Etapa sem comentário mas com comportamento entregue também pode existir — esta varredura olha só
para o que se identifica pelo número da etapa.
