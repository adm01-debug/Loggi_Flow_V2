# Plano de UX de navegação — 200 etapas

Análise de Product Design sobre a navegação do Loggi Flow V2: botão Voltar, histórico, trilha, modais,
fluxos de várias etapas, feedback, teclado, celular, endereço compartilhável, inclusão e medição. Plano em
11 fases e 200 etapas, cada uma com evidência no código.

- **Criado em:** 2026-11-22
- **Base de código lida:** `main` em `87fd515`
- **Método:** auditoria em nove dimensões (shell, botão Voltar, modais, fluxos, feedback, teclado, celular,
  endereço, métricas) e verificação adversarial de cada achado, relendo o arquivo citado: **89 confirmados,
  37 parciais (linha ou contagem corrigida neste texto), 0 refutados**. O apêndice A lista os achados que
  mudam a prioridade das etapas.
- **Estado:** plano em execução. Até 2026-12-10, as etapas marcadas com ✅ estão no
  código da `main` (verificadas lendo o arquivo, não pela existência do número em
  comentário): 048–054 (trilha e histórico do provider, Voltar ao topo no
  `#main-content`, restauração por sessão, `h1` via `PageHeader`), 059 e 060
  (atalhos como âncora real, alvos existentes em `SkipLinks.tsx`) e 061 e 062
  (`/mapa` e `EmptyStateGuide`). 055–057 (adotar `PageHeader` em todas as
  páginas) continuam pendentes: a etapa 055 entregou 17 páginas nesta rodada
  (22 com `PageHeader` de 60 páginas que declaram `h1`); faltam as que ainda
  usam cabeçalho próprio.
- **Não verificado:** comportamento em aparelho real (iOS, Android, tablet), medições de contraste com
  ferramenta, teste com usuário. Contagens vêm de `grep` no commit base.

## Marcas

| Marca       | Significado                                                                              |
| ----------- | ---------------------------------------------------------------------------------------- |
| `[DONO]`    | Decisão ou ação que só o dono toma (política, usuário de teste, roteiro com operadores). |
| `[DDL]`     | Mexe no banco de produção. PR fica aberta aguardando o dono.                             |
| `[AVALIAR]` | Valor ou risco incerto; a etapa entrega uma decisão registrada.                          |

Regras fixas: uma etapa = uma branch `claude/<tipo>-<slug>-<AAMMDD-HHMM>` = uma PR; diff mínimo; nada de
refatorar o que não foi pedido; antes da PR `npx eslint`, `npm run typecheck` e `npx vitest run` no que foi
tocado.

---

## 1. Veredito

A navegação não é ruim por falta de peças — é ruim por excesso delas sem dono. O app **já tem** trilha,
restauração de rolagem, barra de carregamento, atalhos de teclado, busca global, barra inferior no celular,
links de atalho, painel de preferências de acessibilidade e canal de telemetria. O que falta é um lugar único
que decida cada coisa. Hoje:

- **Quatro controles de Voltar** podem aparecer ao mesmo tempo, e o atalho Alt+← está registrado em dois
  lugares, voltando duas páginas de uma vez.
- **Dois diálogos de busca** estão montados juntos, ambos escutando Ctrl+K.
- **Dois mapas de nome de rota**, um deles nunca lido, deixam ~18 telas mostrando o endereço cru como título.
- **O mesmo destino tem nomes diferentes** no menu, na barra inferior e na trilha; um destino aparece duas
  vezes no menu.
- **Nada do estado da tela vai para o endereço**: filtro, aba e registro aberto não sobrevivem a um Voltar,
  a um F5 nem a um link enviado para o colega.
- **O celular é um segundo cidadão**: ~33 telas não têm entrada na barra inferior, o componente que
  transforma tabela em cartão não é usado por ninguém e 13 telas mostram tabela crua.

| Área                  | Estado                                                                                    | Evidência-chave                                                                                                                                                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Botão Voltar          | 🟥 Quatro controles, dois atalhos somados, critério frágil                                | `Header.tsx:100-118`, `MainLayout.tsx:96`, `MobileBottomNav.tsx:128-165`, `RastreamentoRealTime.tsx:270-277`, `useKeyboardShortcuts.ts:69`                                                                      |
| Histórico             | 🟥 Sete instâncias do mesmo hook, cada uma com sua pilha, todas gravando `page_view`      | `useNavigationHistory.tsx:66,109-121`; chamadas em `App.tsx:111`, `Header.tsx:38`, `Breadcrumbs.tsx:137`, `PageBackButton.tsx:19`, `PageTransition.tsx:36`, `RecentlyVisited.tsx:17`, `MobileBottomNav.tsx:109` |
| Registro de rotas     | 🟥 Não existe: menu, barra inferior, trilha e títulos têm listas próprias                 | `AppSidebar.tsx:84-201` (54 rotas), `MobileBottomNav.tsx:44-101` (21), `useNavigationHistory.tsx:13-54` (39), `Breadcrumbs.tsx:34-79` (44, morto)                                                               |
| Shell                 | 🟨 Monta por página e remonta a cada rota                                                 | `App.tsx:116`, `grep -rl "<MainLayout" src/pages` = 55                                                                                                                                                          |
| Páginas fora do shell | 🟥 Duas telas protegidas sem menu, trilha ou Voltar                                       | `PainelSLA.tsx:297`, `ExportacaoDados.tsx:292`                                                                                                                                                                  |
| Trilha                | 🟨 Pai aponta para página irmã e o último item é um histórico                             | `Breadcrumbs.tsx:82-129`                                                                                                                                                                                        |
| Modais                | 🟥 53 telas com diálogo, nenhuma no endereço; 5 sem título acessível                      | `grep -rl DialogContent` = 53; `OnboardingWizard`, `WelcomeModal`, `LevelUpModal`, `ImageUploader`, `command.tsx`                                                                                               |
| Confirmação           | 🟥 `ConfirmProvider` pronto com zero uso; 12 exclusões em páginas                         | `src/components/common/ConfirmProvider.tsx`                                                                                                                                                                     |
| Fluxos multi-etapa    | 🟨 Componente de etapas usado por 2 telas, 11 controlando passo à mão, nenhum rascunho    | `CotacaoMultiCanal.tsx:62-81` (19 estados soltos)                                                                                                                                                               |
| Feedback              | 🟨 Dois sistemas de aviso (133 × 19), 83 mensagens "Erro ao…", nenhuma ação otimista      | `grep onMutate src` = 0                                                                                                                                                                                         |
| Teclado e busca       | 🟥 Duas buscas, atalho dispara ao digitar                                                 | `GlobalSearch.tsx:41-47`, `SearchCommand.tsx:34-42`, `useKeyboardShortcuts.ts:30-60`                                                                                                                            |
| Celular               | 🟥 Tabela crua em 13 telas, componente responsivo sem uso, dois `useIsMobile` divergentes | `hooks/ui/use-mobile.tsx` (767px) vs `hooks/common/useMediaQuery.ts` (768px)                                                                                                                                    |
| Endereço              | 🟥 6 usos de parâmetros em 3 telas; 286 abas, 7 controladas; login sempre volta à raiz    | `grep useSearchParams src` = 6; `ProtectedRoute.tsx` sem destino guardado                                                                                                                                       |
| Inclusão              | 🟨 Preferências completas, sem efeito no shell                                            | `src/features/preferences/types/index.ts`                                                                                                                                                                       |
| Medição               | 🟨 Canal de telemetria existe, só mede desempenho                                         | `src/hooks/analytics/useTelemetry.ts`, `usePerformanceMonitor.ts`                                                                                                                                               |

## 2. Problemas priorizados (impacto × esforço)

| #   | Problema                                                    | Impacto | Esforço | Etapa    |
| --- | ----------------------------------------------------------- | ------- | ------- | -------- |
| P1  | Alt+← volta duas páginas (atalho duplicado)                 | Alto    | Baixo   | 023      |
| P2  | Depois do login, Voltar cai na tela de login                | Alto    | Baixo   | 024      |
| P3  | Ctrl+K abre duas buscas sobrepostas                         | Alto    | Baixo   | 131      |
| P4  | Atalho dispara enquanto o usuário digita e troca de tela    | Alto    | Baixo   | 132      |
| P5  | Duas telas protegidas sem menu, trilha ou Voltar            | Alto    | Baixo   | 011      |
| P6  | ~18 telas com o endereço cru como título                    | Alto    | Médio   | 005, 006 |
| P7  | Até sete registros de `page_view` por navegação             | Alto    | Médio   | 013, 014 |
| P8  | Quatro controles de Voltar na mesma tela                    | Alto    | Médio   | 025–027  |
| P9  | Item de admin visível para quem não é admin, com salto mudo | Alto    | Médio   | 018, 019 |
| P10 | Filtro, aba e página perdidos ao voltar ou recarregar       | Alto    | Alto    | 169–176  |
| P11 | Registro aberto não tem endereço (não dá link)              | Alto    | Alto    | 063–070  |
| P12 | Exclusão sem confirmação padronizada e sem desfazer         | Alto    | Médio   | 071–073  |
| P13 | ~33 telas sem entrada no celular                            | Médio   | Médio   | 004      |
| P14 | Tabela crua em 13 telas no celular                          | Médio   | Médio   | 150–152  |
| P15 | Fluxo longo sem rascunho: fechar a aba perde tudo           | Médio   | Alto    | 090–093  |
| P16 | Mensagem de erro que não diz o que fazer                    | Médio   | Médio   | 108–110  |
| P17 | Trilha com pai errado e histórico embutido                  | Médio   | Médio   | 045–048  |
| P18 | Preferências de acessibilidade sem efeito no menu           | Médio   | Baixo   | 187–190  |
| P19 | Gesto de borda competindo com o gesto nativo                | Médio   | Baixo   | 028, 162 |
| P20 | Nenhuma métrica de navegação para saber onde trava          | Médio   | Médio   | 194–196  |

## 3. Sugestões detalhadas

As 200 etapas trazem a lista completa; abaixo as seis decisões que organizam todas as outras.

### 3.1 Registro único de rotas

- **Descrição.** Um arquivo descreve cada rota: endereço, nome, seção, ícone, pai, se é de admin e se aparece
  no celular. Menu, barra inferior, trilha, título da aba, busca e botão Voltar passam a ler dele. Hoje essas
  seis superfícies têm listas próprias que já divergem entre si.
- **Exemplo prático.** `src/lib/routes.ts` com `{ path: "/painel-sla", label: "Metas de SLA", section: "visao-geral", parent: "/", requiresAdmin: false, mobile: true }`; `AppSidebar`, `MobileBottomNav`, `Breadcrumbs` e o provedor de navegação recebem a lista por `import`.
- **Benefícios.** Rota nova aparece em todas as superfícies de uma vez; acaba o título com endereço cru; o
  mesmo destino deixa de ter três nomes; item sem permissão deixa de ser oferecido.
- **Referência.** Material Design 3, navegação e hierarquia (`m3.material.io/foundations/layout/understanding-layout`).

### 3.2 Um Voltar por viewport, com destino previsível

- **Descrição.** No computador, o Voltar vive no cabeçalho; no celular, na barra inferior. A decisão de para
  onde ir usa a pilha interna do app e, na falta dela, o pai declarado na rota — nunca `window.history.length`,
  que conta páginas de fora do app.
- **Exemplo prático.** `goBack()` no provedor: se houver tela anterior do app, voltar uma; senão, ir ao pai da
  rota atual; na raiz, desabilitar. O botão duplicado do conteúdo (`MainLayout.tsx:96`) sai, e o atalho fica
  registrado em um só lugar.
- **Benefícios.** Fim do "Voltar que volta duas telas" e do "Voltar que sai do sistema"; quem abre um link
  direto consegue subir um nível.
- **Referência.** Apple Human Interface Guidelines, navegação hierárquica (`developer.apple.com/design/human-interface-guidelines/navigation-and-search`).

### 3.3 O endereço guarda o que a tela mostra

- **Descrição.** Filtro, busca, página, ordenação, aba e registro aberto entram no endereço. Hoje seis usos de
  parâmetros em três telas: o operador perde o filtro ao voltar e não consegue mandar "esta tela" para o colega.
- **Exemplo prático.** `useUrlState("status", "pendente")` nas listagens e `?dialog=editar&id=…` nos modais;
  entrega, coleta e ocorrência ganham rota própria, como já existe para rastreio.
- **Benefícios.** Voltar devolve a mesma lista; F5 não zera o trabalho; link compartilhado abre a mesma visão;
  o histórico do navegador passa a ter sentido.
- **Referência.** Nielsen Norman Group, visibilidade do estado do sistema e controle do usuário.

### 3.4 Nada irreversível sem confirmação, nada confirmado sem desfazer

- **Descrição.** Um único caminho de confirmação (o `ConfirmProvider` que já existe e ninguém usa), com o nome
  do registro na pergunta. Como a exclusão é lógica, o aviso de sucesso oferece desfazer.
- **Exemplo prático.** `await confirm({ title: "Excluir o cliente Promobrindes?", description: "O cadastro sai das listas e pode ser restaurado em 30 dias.", confirmText: "Excluir cliente" })`; o aviso traz "Desfazer" por 10 segundos.
- **Benefícios.** Clique errado deixa de custar dado; a pergunta diz o que será afetado; o texto do botão diz a
  ação, não "Confirmar".
- **Referência.** Material Design 3, diálogos e ações destrutivas.

### 3.5 Fluxo longo que sobrevive à interrupção

- **Descrição.** Os oito fluxos de várias etapas passam a mostrar progresso, validar por etapa, permitir voltar
  sem perder dado e guardar rascunho com retomada explícita.
- **Exemplo prático.** A cotação multicanal (19 campos em estados separados hoje) passa a um estado de fluxo
  único, salvo ao sair; ao reabrir, "Continuar de onde parou" ou "Começar de novo".
- **Benefícios.** Operação interrompida por ligação ou queda de sinal não recomeça; erro no meio não zera o
  que já estava pronto.
- **Referência.** Material Design 3, fluxos com etapas e salvamento de progresso.

### 3.6 Medir a navegação no canal que já existe

- **Descrição.** O app já grava telemetria em banco e tem painel administrativo. Falta registrar navegação:
  troca de tela, uso do Voltar e por qual caminho, busca, menu, abandono por etapa, erro por campo.
- **Exemplo prático.** O provedor de navegação chama `logTelemetry({ category: "nav_back", metadata: { from, to, origem: "header" } })`; o painel mostra uso do Voltar por tela e abandono por etapa, separando celular e computador.
- **Benefícios.** As próximas decisões de navegação saem de dado, não de opinião; dá para comparar antes e
  depois de cada fase.
- **Referência.** Nielsen Norman Group, métricas de usabilidade (taxa de conclusão, tempo de tarefa, erro).

## 4. Riscos

| Risco                                                               | Onde    | Mitigação                                                                                    |
| ------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------- |
| Tirar o remount por rota expõe estado que hoje é limpo por acidente | 012     | Fazer junto com a migração para rota de layout, em lotes de 10 telas, testando as principais |
| Mover as 55 páginas para uma rota de layout é um diff grande        | 008–010 | Três lotes, cada um com sua PR; nenhum lote mistura outra mudança                            |
| Colocar filtro no endereço muda links e favoritos existentes        | 169–176 | Parâmetro ausente mantém o padrão atual; nada quebra sem parâmetro                           |
| Dar rota a entidade (entrega, coleta) exige permissão por registro  | 068–070 | Conferir regras de acesso por linha antes de expor o endereço                                |
| Rascunho de fluxo pode guardar dado pessoal no navegador            | 090–092 | Rascunho sem documento nem telefone em armazenamento local; o resto fica no banco            |
| Rotação liberada no tablet pode quebrar telas pensadas em retrato   | 156     | Revisar as cinco telas de campo antes de publicar                                            |
| Telemetria de navegação aumenta escrita no banco                    | 194     | Um registro por navegação (hoje são até sete), com amostragem se o volume crescer            |

## 5. Premissas (confirmar)

- P1 — A navegação fica em português; nomes como "Audit Trail" e "Nexus" podem ser traduzidos ou mantidos como marca, à escolha do dono.
- P2 — Entrega, coleta e ocorrência podem ter endereço próprio compartilhável entre usuários com permissão.
- P3 — O dono autoriza criar uma conta de teste no ambiente de produção; a criação em si é execução minha, via MCP.
- P4 — Cinco operadores reais podem participar de uma rodada de revisão ao fim do plano.
- P5 — O painel administrativo de telemetria é o lugar certo para as métricas de navegação, sem ferramenta nova.

---

## Fase 1 — Fundação: registro único de rotas e shell que não remonta (001–020)

Sem esta fase, toda melhoria de navegação é aplicada em quatro lugares diferentes e some a cada clique.

| #      | Etapa                            | O que fazer                                                                                                                                                                                                                                                                                                                                                                   | Pronto quando                                               |
| ------ | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| ✅ 001 | Registro único de rotas          | `src/lib/routes.ts`: uma entrada por rota com `path`, `label`, `section`, `icon`, `requiresAdmin`, `mobile`, `parent`, `description`. Fonte de verdade para App, sidebar, bottom nav, breadcrumb, header, busca e título                                                                                                                                                      | O arquivo cobre as 61 rotas de `src/App.tsx:119-181`        |
| ✅ 002 | Rotas geradas do registro        | `src/App.tsx` monta `<Route>` a partir do registro (mantendo o `lazy` por página) em vez de 61 blocos manuais                                                                                                                                                                                                                                                                 | Rota nova exige mudar só `routes.ts`                        |
| ✅ 003 | Sidebar gerada do registro       | `AppSidebar.tsx:84-201` passa a renderizar as seções do registro; some a lista manual de 55 itens                                                                                                                                                                                                                                                                             | Item só aparece se existir no registro                      |
| ✅ 004 | Bottom nav gerada do registro    | `MobileBottomNav.tsx:44-101` (4 na barra + 17 no painel "Mais" = 21 rotas) passa a usar o registro com filtro `mobile`/`requiresAdmin`; a sidebar expõe 54 rotas                                                                                                                                                                                                              | Nenhuma rota fica inacessível no celular (hoje ~33 ficam)   |
| ✅ 005 | Um label por rota                | Apagar `routeLabels` de `useNavigationHistory.tsx:13-54` (39 entradas, o mapa vivo) e o de `Breadcrumbs.tsx:34-79` (44 entradas, nunca lido); todos leem `routes.ts`                                                                                                                                                                                                          | `grep -rn "routeLabels" src` só acha `routes.ts`            |
| ✅ 006 | Labels das rotas faltantes       | Cobrir as rotas sem label — `/painel-sla` (`App.tsx:156`), `/exportacao` (`:177`), `/config-frete` (`:176`), `/webhooks` (`:171`), `/logistica-reversa` (`:148`), `/cotacao-multicanal` (`:153`), `/api-docs` (`:165`), `/rate-limit` (`:169`), `/rastreamento/:id` (`:163`) e as demais fora das 39 do mapa — hoje `/painel-sla` vira o título "PAINEL-SLA"                  | Nenhum breadcrumb ou título mostra slug cru                 |
| ✅ 007 | Rota com parâmetro legível       | `/rastreamento/:id` → label "Rastreamento" + código curto, não o UUID                                                                                                                                                                                                                                                                                                         | Breadcrumb da página de rastreio mostra o código da entrega |
| ✅ 008 | Layout route única               | `MainLayout` virou rota pai com `<Outlet/>` (`MainLayout.tsx:91`); as 62 páginas privadas pararam de importar `MainLayout` e o shell monta uma vez em `RotasDoRegistro.tsx:44`                                                                                                                                                                                                | Sidebar e header montam uma vez só                          |
| ✅ 009 | Layout route — lote 2            | 20 páginas seguintes entregues no mesmo lote: todas as 62 telas privadas e de admin ficam sob a rota pai                                                                                                                                                                                                                                                                      | —                                                           |
| ✅ 010 | Layout route — lote 3            | 20 páginas restantes entregues; `grep -rl "<MainLayout" src/pages` devolve vazio                                                                                                                                                                                                                                                                                              | `grep -rl "<MainLayout" src/pages` vazio                    |
| ✅ 011 | Páginas órfãs no shell           | `PainelSLA.tsx:297` e `ExportacaoDados.tsx:292` renderizam sem sidebar, header, breadcrumb ou Voltar (o mesmo nos retornos de carregamento, `:279` e `:274`): envolver em `<MainLayout>` agora, como as outras 55 — sem esperar a rota de layout das etapas 008–010, que as absorve depois                                                                                    | As duas ganham o shell e nenhum "beco sem saída" permanece  |
| ✅ 012 | Fim do remount por rota          | Remover `key={location.pathname}` (`App.tsx:116`), que hoje remonta o shell inteiro e zera `collapsed` e `openSection` da sidebar (`AppSidebar.tsx:203,220`); se precisar de animação de troca, aplicá-la ao conteúdo                                                                                                                                                         | Estado do shell sobrevive à navegação                       |
| ✅ 013 | Histórico em provider único      | `useNavigationHistory` é chamado em 7 lugares (`App.tsx:111`, `Header.tsx:38`, `MobileBottomNav.tsx:109`, `PageBackButton.tsx:19`, `Breadcrumbs.tsx:137`, `RecentlyVisited.tsx:17`, `PageTransition.tsx:36`) e cada instância tem sua própria pilha e seu próprio `directionRef` (`:66,:68`); virar `NavigationProvider` montado uma vez, com os demais consumindo o contexto | Todas as superfícies leem o mesmo histórico                 |
| ✅ 014 | Um `page_view` por navegação     | O `insert` em `security_events` (`useNavigationHistory.tsx:109-121`, dentro do efeito que começa em `:70`) roda em cada instância montada, multiplicando registros por navegação; mover para o provider                                                                                                                                                                       | Uma linha por navegação, conferida por query                |
| ✅ 015 | Estado da sidebar persistente    | `AppSidebar.tsx:203` usa `useState(false)`; persistir (ou adotar o `SidebarProvider` de `ui/sidebar.tsx`, que já traz cookie `sidebar:state` e atalho Ctrl+B em `:21,:26` e hoje só é re-exportado pelo barril, sem nenhum consumidor)                                                                                                                                        | Recarregar mantém a sidebar como o usuário deixou           |
| ✅ 016 | Título da aba por rota           | Só 2 páginas setam `document.title`; o provider passa a definir `"<label> · Loggi Flow"` a partir do registro                                                                                                                                                                                                                                                                 | Histórico e abas do navegador ficam legíveis                |
| ✅ 017 | Item ativo e seção aberta        | Seção da sidebar abre conforme a rota atual (acordeão exclusivo hoje fecha o contexto); `aria-current="page"` no item ativo em desktop e mobile                                                                                                                                                                                                                               | Usuário vê onde está nas duas superfícies                   |
| ✅ 018 | Itens sem permissão não aparecem | Filtrar por `requiresAdmin` (hoje `/seguranca` na bottom nav e "Auditoria Nexus" na sidebar aparecem para todos e levam a redirect mudo)                                                                                                                                                                                                                                      | Usuário comum não vê link que não pode abrir                |
| ✅ 019 | Redirect sem permissão explicado | `ProtectedRoute.tsx:29-31` troca o `<Navigate to="/" replace>` silencioso por página 403 com explicação e dois caminhos (voltar / ir ao início)                                                                                                                                                                                                                               | Admin ausente vê motivo, não um salto inexplicado           |
| ✅ 020 | Duplicatas e nomes divergentes   | `/audit-trail` está em duas seções (`AppSidebar.tsx:163` e `:194`); "Coletas Compras" vs "Coletas", "Executivo" vs "Dashboard Executivo", "Dashboard SLA" vs "Painel SLA"                                                                                                                                                                                                     | Um destino, um nome, em todas as superfícies                |

> **Etapa 011 fechada em 2026-12-11.** `PainelSLA.tsx` e `ExportacaoDados.tsx` renderizavam fora do
> `MainLayout` (incluindo os retornos de erro) — as duas rotas protegidas ficavam sem sidebar, header,
> breadcrumb ou Voltar, um "beco sem saída" dentro do app. Ambas passaram a envolver seu conteúdo em
> `<MainLayout>` (estado de erro e estado normal), como as demais 55 páginas, sem esperar a rota de
> layout das etapas 008–010. Aproveitado para também fechar as etapas 056/057 (ver nota abaixo): os dois
> cabeçalhos próprios (`<h1>` + ações soltas) viraram `PageHeader`, preservando ícone, ações (Configurar
> metas / Atualizar prévia + exportar) e textos. Verificado: `tsc --noEmit` limpo, `vitest run src/pages`
> 249 testes verdes, `lint:budget` 0/0/0.

## Fase 2 — Botão Voltar: um padrão, comportamento previsível (021–044)

Hoje há quatro controles de voltar simultâneos, dois atalhos Alt+← somados e `window.history.length` como critério.

| #      | Etapa                        | O que fazer                                                                                                                                                                                                                                                                                                                                        | Pronto quando                                                                                                                                                                                                                   |
| ------ | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ✅ 021 | Decisão registrada           | ADR `docs/adr/0016-navegacao-voltar.md`: desktop = Voltar no header (sempre visível, desabilitado só na raiz); mobile = slot fixo na bottom nav + gesto nativo; nunca dois no mesmo viewport                                                                                                                                                       | Dono aprova o padrão                                                                                                                                                                                                            |
| ✅ 022 | `goBack` confiável           | No provider: usa a pilha interna do app; sem entrada anterior, vai para o `fallbackPath` da rota (pai no registro) ou `/`; nunca `window.history.length > 2` (`useNavigationHistory.tsx:134`, repetido em `useKeyboardShortcuts.ts:69`)                                                                                                            | Deep link direto + Voltar leva ao pai, não para fora do app                                                                                                                                                                     |
| ✅ 023 | Um atalho Alt+←              | Remover o listener de `Header.tsx:44-52` e deixar só `useKeyboardShortcuts.ts:66-73`, que segue com a lógica atual; ligá-lo ao `goBack` do provedor é a etapa 022, não condição desta                                                                                                                                                              | Alt+← volta uma página, não duas                                                                                                                                                                                                |
| ✅ 024 | Login sem armadilha          | `Auth.tsx:68,142,148,189` usa `navigate("/")` sem `replace`, deixando `/auth` no histórico                                                                                                                                                                                                                                                         | Depois de entrar, Voltar não cai na tela de login                                                                                                                                                                               |
| ✅ 025 | Voltar do header             | Único controle no desktop: ícone `ArrowLeft`, `aria-label` dinâmico ("Voltar para Envios"), tooltip com o destino, nunca escondido                                                                                                                                                                                                                 | Posição fixa em todas as 61 rotas                                                                                                                                                                                               |
| ✅ 026 | `PageBackButton` resolvido   | Ou vira `hidden md:flex` sem duplicar o header, ou é removido; a prop `fallbackPath` declarada e nunca lida (`PageBackButton.tsx:8`) passa a funcionar                                                                                                                                                                                             | Um só Voltar por viewport                                                                                                                                                                                                       |
| ✅ 027 | Voltar no mobile             | Bottom nav mantém "Início" fixo e o Voltar sai do slot rotativo (hoje "Início" desaparece fora da raiz, `MobileBottomNav.tsx:150-165`)                                                                                                                                                                                                             | Usuário sempre acha o início no celular                                                                                                                                                                                         |
| ✅ 028 | Gesto de borda               | `useTouchGestures.ts:33-37` dispara `navigate(-1)` na faixa 0–40px, a mesma do gesto nativo, protegido apenas por `pathname !== "/"` (`:34`): usar `goBack` com fallback, desligar onde o gesto nativo já existe e tirar `location` das dependências (`:50`), que hoje reinscreve os ouvintes a cada rota                                          | Um swipe = um voltar                                                                                                                                                                                                            |
| ✅ 029 | Voltar no 404                | `NotFound.tsx:119-127` usa `navigate(-1)` cru, que não faz nada em acesso direto: usar `goBack`, oferecer início e busca                                                                                                                                                                                                                           | 404 nunca fica sem saída                                                                                                                                                                                                        |
| ✅ 030 | Voltar no ErrorBoundary      | `ErrorBoundary.tsx:40-45` faz `history.back()` + reset em 100ms e pode voltar ao próprio erro; checar histórico e cair em `/`                                                                                                                                                                                                                      | "Voltar ao Seguro" nunca repete a tela quebrada                                                                                                                                                                                 |
| ✅ 031 | Ícone e texto padronizados   | `ArrowLeft` para rota (`PageBackButton.tsx:40`, `Header.tsx:112`, `MobileBottomNav.tsx:151`, `NotFound.tsx:125`), `ChevronLeft` só para passo de wizard (hoje em `ErrorBoundary.tsx:93` e `OnboardingWizard.tsx:349`); texto "Voltar para <destino>" legível (hoje há "Voltar para Central_Node", `RastreamentoRealTime.tsx:251`)                  | Nenhuma variação fora do padrão                                                                                                                                                                                                 |
| ✅ 032 | Voltar em páginas de detalhe | Páginas com pai claro (`/rastreamento/:id`, `admin/*`, `conciliacao/*`, `cotacao-multicanal/*`, `dashboard-cotacoes/*`) declaram `parent` no registro e o Voltar usa esse destino                                                                                                                                                                  | Voltar leva ao pai, não a uma tela aleatória                                                                                                                                                                                    |
| ✅ 033 | Voltar com filtro preservado | Filtros, paginação e ordenação das seis listagens (`Envios`, `Coletas`, `Clientes`, `Fornecedores`, `Transportadoras`, `Ocorrencias`) moram no endereço via `useFiltersNaUrl`/`usePaginacaoNaUrl`/`useOrdenacaoNaUrl` (fases 9/171–174); Voltar remonta a URL e a linha volta a ser a mesma. Regressão em `src/test/voltarPreservaFiltro.test.tsx` | Volta para a mesma linha que o usuário estava vendo                                                                                                                                                                             |
| ✅ 034 | Voltar de wizard             | Dentro de fluxo multi-etapa, Voltar recua uma etapa, não sai do fluxo; sair pede confirmação (Fase 5)                                                                                                                                                                                                                                              | Nenhum passo perdido por engano                                                                                                                                                                                                 |
| ✅ 035 | Voltar fecha modal           | Com o estado do modal na URL (Fase 4), Voltar fecha o modal em vez de sair da página                                                                                                                                                                                                                                                               | Voltar com modal aberto nunca "pula" a tela                                                                                                                                                                                     |
| ✅ 036 | Direção da animação          | `PageTransition.tsx:36-39` lê `direction`, mas sua instância do hook tem `directionRef` próprio (`useNavigationHistory.tsx:68,144`) e recebe sempre `"none"`; com o provider (013), a animação passa a seguir ir/voltar                                                                                                                            | Transição comunica o sentido da navegação                                                                                                                                                                                       |
| ✅ 037 | Estado desabilitado coerente | Hoje `PageBackButton.tsx:21` retorna `null` quando não pode voltar e `Header.tsx:105` renderiza o botão desabilitado com `opacity-30`; um só comportamento                                                                                                                                                                                         | Não há botão fantasma em nenhuma tela                                                                                                                                                                                           |
| ✅ 038 | Voltar após salvar           | Depois de salvar, ir para a listagem com `replace`, para o Voltar não reabrir o formulário enviado                                                                                                                                                                                                                                                 | Voltar após salvar não ressubmete nem confunde                                                                                                                                                                                  |
| ✅ 039 | Voltar na busca              | Resultado da busca abre o destino e o Voltar retorna à tela de origem, não à busca vazia                                                                                                                                                                                                                                                           | Fluxo de busca sem loop                                                                                                                                                                                                         |
| ✅ 040 | Voltar em links externos     | `window.open` para etiqueta, comprovante e rastreio do parceiro em nova aba (com `noopener`), para o contexto não ser perdido                                                                                                                                                                                                                      | Nenhum link externo rouba a aba do app                                                                                                                                                                                          |
| ✅ 041 | Voltar no rastreio público   | `/rastrear` (rota pública) oferece retorno coerente para quem não está logado                                                                                                                                                                                                                                                                      | Cliente final não fica preso na tela                                                                                                                                                                                            |
| ✅ 042 | Voltar com sessão expirada   | `SessionTimeoutWarning` guarda a rota atual; após reautenticar, volta para onde estava                                                                                                                                                                                                                                                             | Expirar a sessão não joga o usuário para o início                                                                                                                                                                               |
| ✅ 043 | Testes do Voltar             | `src/components/layout/__tests__`: Alt+← volta uma vez; deep link + Voltar vai ao pai; raiz desabilita; modal fecha antes de sair                                                                                                                                                                                                                  | Suíte cobre os 4 cenários                                                                                                                                                                                                       |
| ✅ 044 | E2E do Voltar                | Playwright: login → listagem → detalhe → Voltar → mesma linha e filtro; mobile: swipe e bottom nav                                                                                                                                                                                                                                                 | `tests/e2e/voltar-filtro.spec.ts` rodando em chromium, firefox, webkit e mobile-chrome: Voltar desfaz `status` e fica na listagem; Voltar do detalhe devolve o mesmo `[data-envio-id]` com o filtro; filtro sobrevive ao reload |

> **Etapas 026 e 037 fechadas em 2026-12-10.** ADR 0016 (`docs/adr/0016-navegacao-voltar.md`) foi lido e
> prevalece: o `PageBackButton` **nao** entra no `MainLayout` — o desktop ja tem o Voltar do `Header`
> (`hidden md:inline-flex`) e o mobile o da `MobileBottomNav`, entao o componente ficaria como segundo
> botao no mesmo viewport. O ADR, porem, manda mante-lo para telas fora do `MainLayout`, e a unica sem
> alternativa era `/auth`: `Auth.tsx` agora monta `<PageBackButton />` no canto superior esquerdo, acima
> do `AnimatedBackground` (o `/auth` nao tem `Header` nem bottom nav e o navegador era a unica saida).
> `fallbackPath` deixa de ser prop morta: sem historico e com fallback, o clique navega para o destino
> declarado pela tela em vez de cair na home; sem historico e sem fallback, o botao **existe** desabilitado
> (`opacity-30`), igual ao `Header` — era a inconsistencia da 037 (`return null`).
> Verificado: `src/components/common/PageBackButton.test.tsx` (4 casos: volta pela pilha com
> `goBack("pagina")`, `fallbackPath` navegando, desabilitado sem historico e sem fallback, `aria-label`
> com o destino quando a tela passa `label`); `src/pages/Auth` + `src/components/common` + teste de
> contraste: 24 arquivos / 139 testes verdes; `tsc --noEmit` limpo, ESLint limpo, warning budget dentro,
> `validate:doc-paths` e `validate:agents-facts` OK.
> **Complemento das etapas 026 e 037 (2026-12-10).** O `PageHeader` declarava `showBack` e `backFallback`
> como reserva para uso fora do `MainLayout`, mas nada era desenhado: `showBack` vinha `true` por padrao em
> um slot sempre vazio, e as duas props nunca eram lidas. Agora `showBack` vem `false` (dentro do layout o
> Voltar e do `Header`/`MobileBottomNav`, como o ADR 0016 manda) e, quando a tela pede, o slot desenha o
> `PageBackButton` com `fallbackPath` - mesmo comportamento da 037, com o botao sempre visivel. Verificado:
> `src/components/common/PageHeader.test.tsx` ganhou 2 casos (sem `showBack` nao ha Voltar; com `showBack`
> o Voltar aparece) e os testes de `PageHeader`, `PageBackButton` e contraste passam (13 testes).

> **Etapa 113 fechada em 2026-12-11.** As 25 telas que ainda mostravam falha de carregamento pelo
> `EmptyState variant="error"` (Envios, Coletas, Fornecedores, Ocorrencias, KanbanEntregas, Ranking,
> Relatorios, RelatorioPDF, PainelSLA, RotasTransportadoras, Analytics, CalendarioLogistico, Conquistas,
> CotacaoFrete, CustosDashboard, DashboardExecutivo, ExportacaoDados, FretesInternos,
> GerenciamentoUsuarios, Index, InteligenciaFrete, Lixeira, LojaRecompensas, MapaRotas e
> ConciliacaoAutomatica) passaram a usar o `ErrorState` da 112: titulo e explicacao iguais aos de antes,
> mensagem do erro em `error` (o componente ja classifica rede, tempo esgotado e servidor) e
> "Tentar novamente" religado ao caminho que a tela ja tinha - `refetch()` onde existia consulta ativa
> (o botao antes recarregava a pagina inteira) e recarga so onde nao havia. Nenhuma tela perdeu botao:
> as duas que nao tinham botao (Analytics e ConciliacaoAutomatica) seguem sem repetir, como estavam. Sobra so o
> preset `ErroGenerico` (`EmptyStatePresets.tsx`), que nao tem consumidor no app.
> Verificado: 25 arquivos (`+87/-154`), `tsc --noEmit` limpo, ESLint sem aviso, warning budget dentro,
> `tests/contracts/errorstate-padronizado.spec.ts` (3 casos: nenhuma pagina com `variant="error"`, pagina
> que importa `ErrorState` renderiza, retry nunca e `window.location.reload()` solto - os tres falham na
> `main`), 180 arquivos / 1435 testes verdes em `src/pages` + `src/components/common` + `tests/contracts`.
> **Etapa 058 fechada em 2026-12-10.** Dos tres achados, dois ja estavam corrigidos por outro agente
> (a `AppSidebar` nao tem mais `<aside>` — hoje e um unico `<nav aria-label="Módulos do sistema">`
> dentro do `aside` do layout — e `src/components/accessibility/SkipLinks.tsx` ja usa ancoras `#id` reais
> com os tres destinos existentes). Faltava o `nav` do breadcrumb: o `MainLayout` envolvia o
> `<Breadcrumbs>` em `<nav aria-label="Navegação breadcrumb">` e o componente traz o proprio
> `<nav aria-label="Breadcrumb">`, entao o leitor de tela anunciava a mesma região duas vezes. O wrapper
> passou a ser `<div>` com as mesmas classes (espacamento e animacao preservados).
> Verificado: `tests/contracts/landmarks-navegacao.spec.ts` (3 casos: layout sem `nav` proprio e ainda
> renderizando `<Breadcrumbs>` com o landmark dele; `AppSidebar` com um unico `nav` nomeado e sem `aside`;
> layout com um unico `main` e um unico `aside`) — sem a correcao o primeiro caso falha, porque o
> `MainLayout` da `main` tinha exatamente um `<nav`.

## Fase 3 — Histórico, breadcrumbs e orientação (045–062)

> **Etapa 075 fechada em 2026-12-10.** O `useConfirmExit` da `main` chamava `useBlocker`, que o proprio
> roteador recusa fora de roteador de dados: montado em `BrowserRouter` ele lanca `invariant` no render e
> derrubava `/configuracoes` (`Configuracoes.tsx:74`) e `/perfil` (`Profile.tsx:73`). O teste existente
> passava porque usava `createMemoryRouter` (que **e** roteador de dados), mascarando a falha. A retencao
> agora segue o caminho indicado nesta etapa: clique em link interno (menu, barra inferior, breadcrumb,
> cartoes) e interceptado na captura do `document`, e os controles de Voltar/Avancar do app consultam a fila
> `src/lib/guardaSaida.ts` (`tentarSair`) antes de navegar -- `useNavigationHistory.tsx` (`goBack`). O
> `beforeunload` continua igual. Verificado: `src/hooks/common/useConfirmExit.test.tsx` (5 casos, agora com
> `BrowserRouter`: renderiza sem lancar, `beforeunload` sujo e limpo, link interno sujo pede confirmacao e
> link limpo segue direto); `tsc --noEmit`, ESLint dos 4 arquivos e 150 arquivos / 1297 testes da area.
>
> **Etapa 076 fechada em 2026-12-11.** O hook `useDirtyDialogGuard` ja existia e cobria 13 modais; estes
> seis continuavam sem guarda e descartavam o preenchido em silencio no Esc e no clique no fundo:
> `RecebedorBaixaDialog`, `RotaFormDialog`, `LogisticaReversaFormDialog`, `GeoBlockingRuleDialog` e
> `EditarAlertaCustoDialog`, `ScheduledReportsManager`. Como o estado do formulario vive no componente filho
> (nos cinco primeiros; no `ScheduledReportsManager` o `formData` ja vivia no pai), ele passou a ser dono
> do booleano `sujo` e o filho reporta a mudanca por `onDirtyChange`. Com dado alterado, Esc e clique fora
> perguntam "Descartar o que foi digitado?"; sem alteracao, fecham direto. A lista de UFs por extenso saiu
> de `RotaFormDialog` (quarta copia da mesma lista) para `src/lib/ufs.ts` como `UFS_NOMES`, porque a guarda
> levava o arquivo a 414 linhas contra o limite de 400. Verificado: um caso novo por modal (Esc com dado
> digitado pede confirmacao e so fecha ao descartar, e em `RotaFormDialog` o Esc com dados intactos fecha
> sem perguntar), `tsc --noEmit`, ESLint com 0 warnings, `lint:budget`, 140 arquivos / 1228 testes da area.
> Limite conhecido: o botao Voltar do navegador (fora do app) nao e interceptavel em `BrowserRouter`; para
> cobri-lo o app precisa migrar para `createBrowserRouter`, decisao de arquitetura registrada na 075.

| #      | Etapa                                     | O que fazer                                                                                                                                                                                                                                                              | Pronto quando                                          |
| ------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| ✅ 045 | Breadcrumb hierárquico de verdade         | `Breadcrumbs.tsx` usa `getRouteSection` (`routeSections.ts`) em vez do mapa local de pai/página irmã                                                                                                                                                                     | Trilha reflete a estrutura do menu                     |
| ✅ 046 | Seção sem link falso                      | Crumb de seção é sempre texto (`<span>`), nunca `<Link>` — não existe hub de seção para apontar                                                                                                                                                                          | Clicar na trilha nunca leva a lugar inesperado         |
| ✅ 047 | Categorias alinhadas à sidebar            | `routeSections.ts` tinha 2 rotas da sidebar sem entrada (`/integracoes-transportadoras`, `/pendencias`) — adicionadas; teste novo (`routeSections.test.ts`) garante que toda rota de `menuSections.ts` (fonte única, etapa 061) cai na mesma seção em `routeSections.ts` | Mesma hierarquia nas duas superfícies                  |
| ✅ 048 | Histórico fora do breadcrumb              | Hoje o último item do breadcrumb é um dropdown de histórico, concorrendo com o do header e com `RecentlyVisited`; deixar a trilha só como trilha                                                                                                                         | Breadcrumb mostra onde o usuário está, não onde esteve |
| ✅ 049 | Um só lugar para "visitados recentemente" | Consolidar o dropdown do header, o do breadcrumb e `RecentlyVisited.tsx` numa fonte do provider, com limite e deduplicação                                                                                                                                               | Uma lista, coerente em qualquer tela                   |
| ✅ 050 | Histórico que sobrevive a recarga         | `recentPages` persistido por usuário, limpo no `signOut` (hoje fica no `localStorage` após sair)                                                                                                                                                                         | Trocar de usuário não herda histórico alheio           |
| ✅ 051 | Breadcrumb no mobile                      | Trilha compacta (último pai + atual) em vez de esconder; sem quebra de linha em 360px                                                                                                                                                                                    | Em celular o usuário sabe em que ramo está             |
| ✅ 052 | "Voltar ao topo" que aparece              | `ScrollToTop.tsx:11,23` escuta `window.scrollY` e rola `window`, mas o contêiner rolável é `<main id="main-content">` (`MainLayout.tsx:85-86`): o botão **nunca aparece** hoje. Passar a observar o elemento certo                                                       | Botão surge após rolar a listagem e leva ao topo       |
| ✅ 053 | Posição de scroll por rota                | `ScrollRestoration` guarda a posição num `Map` em memória e compara com um `useRef` que o remount por rota (`App.tsx:116`) já recria com a rota nova: a posição **nunca é salva**. Corrigir junto com a etapa 012 e persistir por sessão                                 | Voltar para uma lista longa retoma a posição           |
| ✅ 054 | Foco anunciado na troca de rota           | A restauração foca o primeiro `h1` (`ScrollRestoration.tsx`), mas muitas páginas não têm `h1` visível: garantir `h1` por página via `PageHeader` (hoje em 3 páginas)                                                                                                     | Leitor de tela anuncia a tela nova em todas as rotas   |
| ✅ 055 | `PageHeader` em todas as páginas          | Componente único com título, descrição, ações e slot de breadcrumb; adotado em lote (20 páginas). Lote 1 entregue: 17 páginas                                                                                                                                            | Cabeçalho igual em toda a aplicação                    |
| ✅ 056 | `PageHeader` — lote 2                     | 20 páginas seguintes                                                                                                                                                                                                                                                     | —                                                      |
| ✅ 057 | `PageHeader` — lote 3                     | Páginas restantes com cabeçalho simples (escopo redefinido, ver nota abaixo); `document.title` sai do mesmo título                                                                                                                                                       | 61/61 rotas com cabeçalho e título coerentes           |

> **Etapas 056/057 — escopo redefinido em 2026-12-11.** Das 37 páginas com `<h1>` próprio sem
> `PageHeader`, pelo menos 20-25 usam deliberadamente um design "Nexus" com marca própria: ícone grande
> em caixa com gradiente, tipografia `text-4xl` a `text-6xl` `font-black uppercase italic` e codinomes
> únicos por tela (ex.: "Identity Nexus" em `GerenciamentoUsuarios`, "Cyber Security" em `Seguranca`,
> "Supply Matrix" em `Fornecedores`, "Nexus Tactical_Grid" em `MapaRotas`, "Kanban de Entregas 10/10" em
> `KanbanEntregas`, entre outras). O `PageHeader` genérico não suporta tipografia grande nem codinome —
> migrá-las seria **regredir uma identidade visual estabelecida**, não terminar um trabalho incompleto.
> Decisão: só migram para `PageHeader` as páginas com cabeçalho simples, já no mesmo padrão de
> `CustosDashboard.tsx` (ícone pequeno em caixa com gradiente, título + descrição em texto normal):
> `Analytics.tsx`, `DashboardExecutivo.tsx`, `AlertasCusto.tsx`, `Conquistas.tsx`, `Ranking.tsx`,
> `PainelSLA.tsx` e `ExportacaoDados.tsx` (as duas últimas fechadas junto com a etapa 011, que também as
> trouxe para dentro do `MainLayout`). As páginas "Nexus" ficam fora do escopo de 056/057 por design
> intencional, não por omissão. Verificado: `tsc --noEmit` limpo, `vitest run src/pages` 249 testes
> verdes, `prettier --check` sem diferença de formatação além dos arquivos tocados, `lint:budget` 0/0/0.

| ✅ 058 | Landmarks sem duplicação | `MainLayout.tsx:73-79` tem `<aside>` envolvendo outro `<aside>` (`AppSidebar.tsx:233`, fecha em `:559`); a `<nav aria-label="Navegação breadcrumb">` do layout envolve outra `nav aria-label="Breadcrumb"` (`Breadcrumbs.tsx:169-174`); e `AppSidebar.tsx:322` tem `nav` sem nome | Um landmark por região, com nome único |
| ✅ 059 | Skip link que funciona | O terceiro link aponta para `id="search"` (`SkipLinks.tsx:11`), que não existe em nenhum elemento, e a função falha em silêncio; dar o id ao campo de busca do header ou remover o link | Os três atalhos levam a destinos reais |
| ✅ 060 | Skip link com link real | `SkipLinks.tsx:28-46` usa `<Button onClick>` com `getElementById`/`scrollIntoView` em vez de `<a href="#id">`: trocar por âncora real, que o leitor de tela anuncia como atalho | Tab inicial oferece atalho navegável por teclado |
| ✅ 061 | Mapa do site | Página `/mapa` (ou painel) gerada do registro, com busca e agrupamento: saída para quem se perdeu e inventário para o time | Usuário encontra qualquer tela em um lugar |
| ✅ 062 | Estado vazio que ensina o caminho | `EmptyState`/`EmptyStatePresets` com ação primária e link para a tela relacionada nas 10 listagens principais | Tela vazia sempre oferece o próximo passo |

## Fase 4 — Modais, painéis e ações irreversíveis (063–084)

Hoje o app tem 53 arquivos com `Dialog`, nenhum estado de modal na URL, 1 única rota com parâmetro (`/rastreamento/:id`), e um `ConfirmProvider` pronto que ninguém usa.

| #      | Etapa                                      | O que fazer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Pronto quando                                                                  |
| ------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| ✅ 063 | Regra escrita: modal ou rota               | ADR: modal só para tarefa curta (confirmar, editar um campo, filtrar); tudo que se compartilha, imprime ou dura mais que um minuto vira rota                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Dono aprova o critério                                                         |
| ✅ 064 | Modal no endereço                          | `useDialogParam('novo-cliente')`: abrir grava `?dialog=`, fechar remove; Voltar fecha o modal e Atualizar reabre                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Padrão disponível para as 53 telas                                             |
| ✅ 065 | Modais principais no endereço — lote 1     | Clientes, Fornecedores, Transportadoras (criar e editar)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Link de "editar cliente X" pode ser colado no chat                             |
| ✅ 066 | Lote 2                                     | Envios, Coletas, Ocorrências                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | —                                                                              |
| ✅ 067 | Lote 3                                     | Fretes internos, Configurações de frete, Melhor Envio                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | —                                                                              |
| ✅ 068 | Detalhe de entrega com rota                | Entrega passa a ter `/entregas/:id` (hoje só existe `/rastreamento/:id`): compartilhável, indexável no histórico, com Voltar para a listagem                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Operador manda o link da entrega para o cliente                                |
| ✅ 069 | Detalhe de coleta com rota                 | `/coletas/:id` nos mesmos termos                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                                              |
| ✅ 070 | Detalhe de ocorrência com rota             | `/ocorrencias/:id` nos mesmos termos                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | —                                                                              |
| 071 ✅ | Confirmação única                          | `ConfirmProvider` existia completo (inclui exigir digitação e contagem regressiva) mas não estava montado — já corrigido: montado em `App.tsx` (PR #705) e adotado por `AlertasCusto`, `Notificacoes`, `ConfiguracoesFrete`, `WebhookManager`, `ScheduledReportsManager`, `AdminADR`                                                                                                                                                                                                                                                                                                                 | Primeiro uso de `useConfirm` funciona; `AlertDialog` solto sai dos 16 arquivos |
| ✅ 072 | Toda exclusão confirma                     | Hoje excluem em um clique, sem nenhum diálogo: `AlertasCusto.tsx:549`, `Notificacoes.tsx:353`, `ConfiguracoesFrete.tsx:967`, `WebhookManager.tsx:92`, `ScheduledReportsManager.tsx:339`, `AdminADR.tsx:283` (exclusão física) e a ação em lote de `Notificacoes.tsx:282` (`.delete().in(...)`, `:170-178`). Todas passam pelo `useConfirm`, com o nome do registro no texto                                                                                                                                                                                                                          | Nenhuma exclusão em um clique                                                  |
| ✅ 073 | Exclusão com desfazer `[AVALIAR]`          | Onde a exclusão é lógica (`deleted_at`), o aviso de sucesso oferece "Desfazer" por 10 segundos. Levantar e decidir caso a caso as exclusões físicas: notificações (`Notificacoes.tsx:143-179`), decisões de arquitetura (`AdminADR.tsx:99-105`), alertas de custo (`useCostAlerts.tsx:273`), regras de frete (`ConfiguracoesFrete.tsx:139-145`), webhooks de cliente (`useClientWebhooks.tsx:92-95`) e relatórios agendados (`scheduled-reports/index.ts:55`) — cada uma vira exclusão lógica (pede coluna nova, decisão do dono) ou fica só com a confirmação da 072, registrado na tabela do plano | Cada exclusão tem destino escrito: desfazer ou confirmação, nada implícito     |
| ✅ 074 | Ações em lote conferem                     | `BulkActions` mostra quantos e quais registros serão afetados antes de executar                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | "Excluir 37 selecionados" diz o que são                                        |
| ✅ 075 | Saída protegida                            | `useConfirmExit` só registra `beforeunload` (F5 e fechar aba); o trecho de navegação interna é um comentário vazio (`useConfirmExit.ts:21-26`), então clicar no menu descarta o formulário em silêncio. Implementar o bloqueio de navegação interna — e `useBlocker` **não serve** enquanto o app usa `BrowserRouter` (`App.tsx:193`), que não é roteador de dados: ou migrar para `createBrowserRouter` (decisão de arquitetura, `[AVALIAR]`) ou interceptar na saída, cobrindo também os `NavLink` do menu (`AppSidebar.tsx:371,418`) e da barra inferior, não só as chamadas a `navigate`         | Clicar no menu ou na barra inferior com formulário sujo pergunta antes         |
| ✅ 076 | Esc e clique fora conscientes              | Não existe **nenhum** `onEscapeKeyDown`/`onInteractOutside`/`onPointerDownOutside` no `src` inteiro: todo modal de formulário descarta o preenchido em silêncio (ex.: `Clientes.tsx:916-941`, `PickupDialog.tsx:201,456`). Formulário sujo passa a pedir confirmação; leitura fecha direto                                                                                                                                                                                                                                                                                                           | Ninguém perde um formulário por um clique no fundo                             |
| ✅ 077 | Modal com nome acessível                   | 5 `DialogContent` sem `DialogTitle` (entre eles `OnboardingWizard`, `WelcomeModal`, `LevelUpModal`, `ImageUploader`): título visível ou `VisuallyHidden`                                                                                                                                                                                                                                                                                                                                                                                                                                             | Radix para de avisar e o leitor de tela anuncia o diálogo                      |
| ✅ 078 | Sem modal sobre modal                      | Mapear os casos de diálogo aninhado e trocar por etapa dentro do mesmo painel                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Nenhuma pilha de dois modais                                                   |
| ✅ 079 | Painel de detalhe no lugar de modal grande | `DetailSheet` deixou de ser código morto: ganhou prop `size` (`sm`/`md`/`lg`) e o primeiro consumidor real — `QueryDetailDialog` (detalhe de query do `db-observability`, que era `Dialog` central `max-w-3xl`) agora abre numa gaveta lateral `size="lg"` com scroll interno, preservando copiar SQL, copiar DDL e o botao "Propor". `DetailSheet.test.tsx` cobre 6 casos                                                                                                                                                                                                                           | Detalhe longo cabe na tela sem modal apertado                                  |
| ✅ 080 | Modal utilizável no celular                | Diálogos em tela cheia abaixo de `sm`, com cabeçalho fixo, rodapé de ações sempre visível e scroll interno                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Ações não ficam fora da tela no celular                                        |
| ✅ 081 | Foco e retorno                             | Foco inicial no primeiro campo (não no botão de fechar) e retorno ao gatilho ao fechar                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Teclado volta de onde saiu                                                     |
| ✅ 082 | Ações destrutivas distinguíveis            | Botão destrutivo com rótulo que diz a ação ("Excluir cliente"), nunca só "Confirmar"; ação primária à direita, consistente                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Usuário lê o que vai acontecer antes de clicar                                 |
| ✅ 083 | Erro dentro do modal                       | Falha de salvamento aparece no próprio modal, preservando o que foi digitado, em vez de só um toast que desaparece                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Nenhum formulário perdido por erro de rede                                     |
| ✅ 084 | Testes de modal                            | Voltar fecha; Atualizar reabre; Esc com dados pede confirmação; foco retorna ao gatilho                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Quatro casos verdes nas telas do lote 1                                        |

> **Andamento (agente, 2026-12-07).** Feitas: 063 ADR, 064 helper, 065 lotes 1 e 2 na URL, 069 `/coletas/:id`, 070 `/ocorrencias/:id`, 071 `ConfirmProvider` montado, 072 toda exclusao confirma, 074 lote com contagem, 075 `useConfirmExit` com guarda de link, 076 guarda de formulario sujo nos 6 modais que faltavam, 077 todo `DialogContent` com titulo, 082 rotulos com verbo, 083 `FormErrorAlert`. Feitas depois: 080 celular, 081 foco e retorno, 107 aviso unico. Abertas: 073 (so exclusao logica), 079 (`DetailSheet` sem uso — `DetailDialog` ja cobre o padrao), 084 (`NovoTransportadoraDialogURL.test.tsx` cobre abrir pela URL, nao abrir sem parametro e manter a query em `Transportadoras.tsx`; falta "Esc com dados pede confirmacao" e o retorno do foco nas telas do lote 1). 078 fechada em 2026-12-13.

> **Etapa 078 — fechada em 2026-12-13.** O mapeamento achou três casos de diálogo dentro de diálogo, todos
> em formulário: `ImageUploader` (prévia da foto, usado nos diálogos de Nova e Editar Ocorrência),
> `RTEPickupActions` (criar coleta RTE pela cotação, dentro do detalhe da coleta) e a ocorrência RTE. Os dois
> primeiros viraram painel dentro do próprio bloco — a prévia agora abre no lugar do Dialog
> (`ImageUploader.tsx`), e "criar pela cotação" virou `RTECriarPorCotacaoPanel.tsx`, um painel com borda no
> mesmo diálogo. O reagendamento e a ocorrência RTE **continuam** como diálogo: eles têm a guarda de saída da
> etapa 076, que só existe em `DialogContent`, e virar painel faria perder o que foi digitado com Esc. Para
> esses, `ui/dialog.tsx` ganhou `DialogAninhadoContext`: o diálogo filho não escurece o fundo de novo, então
> não existe mais a pilha de duas camadas pretas. Testes: `dialog.aninhado.test.tsx` (2 casos, um overlay
> escuro e um transparente), `ImageUploader.test.tsx` (prévia sem `role="dialog"`) e os 23 casos de
> `RTEPickupActions.cobertura.test.tsx` seguem verdes.

> **Etapa 074 — fechada em 2026-12-12.** A contagem (`n de total selecionado(s)`), o verbo no botão e o `ConfirmDialog` das acoes destrutivas ja existiam. Faltava dizer **quais** registros: `BulkActions` ganhou `selectedLabels?: string[]` e passa a mostrar os 3 primeiros nomes + "e mais N" (com a lista completa no `title`), sem mudar o comportamento de quem nao informa a prop. Um consumidor de verdade foi ligado — `AuditTrailViewer` calcula os rotulos a partir dos logs selecionados (`Tabela #id-curto`) e repassa; assim a etapa nao fica com codigo morto. 5 testes em `BulkActions.test.tsx` (2 novos: com nomes e sem nomes) e `tsc --noEmit` limpo.

> **Etapas 088 e 089 fechadas em 2026-12-13.** 088: `CotacaoSearchForm` valida a etapa atual ("Mapear trecho") no clique de buscar — a UF de origem e a de destino ganharam erro no proprio campo (`role="alert"`, `aria-invalid`, `aria-describedby`, borda destrutiva, foco no primeiro campo com erro) em vez do toast generico que so aparecia depois de disparar a busca. 089: os 12 `useState` soltos do trecho em `CotacaoMultiCanal` viraram um unico `trecho` (`useState<DadosRascunhoCotacao>`) com derivados e setters nomeados, entao voltar etapa nao remonta nada e o rascunho da 090 le exatamente o mesmo objeto; a retomada do rascunho virou uma escrita so. A lista de UFs saiu para `cotacao-multicanal/estadosBrasil.ts` e o campo de estado para `cotacao-multicanal/CampoEstado.tsx`. Teste novo `CotacaoSearchForm.etapa088.test.tsx` com 4 casos.
> **Etapa 033 — fechada em 2026-12-13.** O código já existia: as seis listagens guardam busca, status, página e ordem no endereço (`useFiltersNaUrl`/`usePaginacaoNaUrl`/`useOrdenacaoNaUrl`, etapas 171–174), então o Voltar restaura o estado e a mesma linha — faltava apenas a prova e a marcação. `src/test/voltarPreservaFiltro.test.tsx` (novo) navega de verdade para o detalhe e volta, confere que a sonda devolve os mesmos filtros, página e linha, e falha se alguma das seis telas deixar de ler a URL. 3 casos verdes.
> **Etapa 079 fechada em 2026-12-13.** `DetailSheet` tinha 108 linhas prontas, exportado em `components/common/index.ts:37` e **zero** consumidores. Agora ele recebe `size` opcional (`sm:max-w-md`, `sm:max-w-lg` padrao, `sm:max-w-2xl`) e e usado por `features/db-observability/components/QueryDetailDialog.tsx`, que antes era um `Dialog` central `max-w-3xl` com metricas em grade. No lugar da grade, os numeros (chamadas, media, total, max, min, desvio, linhas, cache hit) viraram `fields` do painel e a query fica em bloco proprio com botao de copiar; as sugestoes de indice e o botao "Propor" seguem como conteudo extra. `DetailSheet.test.tsx` cobre aberto/fechado, campos, badge, conteudo extra, Esc e as tres acoes do rodape. Mesmo padrao serve para as demais visualizacoes longas que ainda usam `Dialog` grande.

> **Fase 4 fechada em 2026-12-08.** 073: `useSoftDelete` (Lixeira de clientes, coletas e entregas) e as exclusões lógicas de `Clientes`, `Fornecedores` e `Coletas` agora oferecem "Desfazer" por 10 s; o texto "será excluído permanentemente" saiu do diálogo de cliente, que vai para a lixeira. Exclusões físicas (notificações, ADR, regras de frete, webhooks, alertas de custo, relatórios agendados) ficam com a confirmação da 072 — virar exclusão lógica exige coluna nova e é decisão do dono. 084: `NovoTransportadoraDialogURL.test.tsx` ganhou o quarto caso (Esc sem dados fecha e devolve o foco ao "Nova"). O teste expôs um bug real: como o modal abre pela URL, sem `DialogTrigger` montado, o Radix devolvia o foco ao `<body>`; `Transportadoras.tsx` agora guarda o botão e o devolve em `onCloseAutoFocus`. Também corrigido o mock encadeado do teste (`not` faltando), que gerava 2 rejeições não tratadas. 078 (aninhamento) e 079 (`DetailSheet`) seguem abertas: nenhum diálogo deste lote empilha dois modais e o `DetailDialog` já cobre as visualizações longas.
> **Executado em 2026-12-12.** Os seis pontos citados já passavam pelo `confirmDelete`
> (`AlertasCusto.tsx:584`, `Notificacoes.tsx:172` na ação em lote e `:348` na individual,
> `ConfiguracoesFrete.tsx:1051`, `WebhookManager.tsx:139`, `ScheduledReportsManager.tsx:308`,
> `AdminADR.tsx:296`), com o nome do registro no texto — trabalho de outro agente que estava
> sem marcação. Faltava um: **`AdminTelemetria.tsx:61` limpava toda a telemetria com mais de 7
> dias com um clique**. Agora abre `confirm` com título, consequência ("não pode ser desfeita")
> e verbo "Limpar". Verificação: varredura de todo `src/` por `.delete()` sem `confirm`/`confirmDelete`
> na mesma função — restaram só 11 ocorrências em hooks de mutação (`useDeviceSessions`,
> `useNotifications`, `useComments`, `useHistoricoChat`, `useWebAuthn`, `useRole`,
> `useRateLimitLogs`, `usePushNotifications`), que são chamados por telas que já confirmam; e o
> `GeoBlockingPanel.tsx:118`, que usa `AlertDialog` próprio (`deleteConfirmId`). `tsc --noEmit` 0.

## Fase 5 — Fluxos de várias etapas, rascunho e retomada (085–106)

> **Fase 5 — fechamento de 095-100, 2026-12-08 (2ª rodada).** 095/096/097 ja estavam implementados por outro agente e ficaram sem marcacao: `CotacaoMultiCanal.tsx:481` (`repetirCanal`), `:1294-1296` (botao "Repetir <canal>" ao lado do erro de cada canal), `:1256` ("Repetir so as N com falha" do blast), `:1185-1192` (item atual, X de N e Cancelar envio), `:264-265` e `:1190-1191` (progresso por item). **099** fechou com o fechamento das fichas trocando a entrada em vez de empilhar: `Coletas.tsx:1186-1191` e `:1193` passaram de `navigate("/coletas")` para `{ replace: true }` — o Voltar nao reabre mais a ficha que o operador acabou de fechar; a invalidacao pos-escrita ja existia (`ImportacaoMassa.tsx:347`, `Clientes.tsx:1120`, `useDialogQueryParam.ts:22` fecha com `replace`). **100** deixou de ser um card morto: "Scan de Documento" virou **"Ler etiquetas (QR)"** e abre o `QRScannerModal` em modo continuo dentro da propria conferencia (`PickupConference.tsx`, `registrarEtiqueta`) — cada etiqueta lida conta como um volume e cai em `qtdRecebida`; com N lidas aparece "Conferir N volume(s) lido(s)" (alvo `h-14`) e o fallback "Camera indisponivel? Seguir sem scanner" mantem a conferencia cega funcionando. Testes: `src/components/coletas` 10 arquivos / 91 verdes, `Coletas.estados` 5 verdes (mock de `useAuth` ganhou `useAuthOpcional`).

> **Fase 5 — Cotação multicanal (095-098), 2026-12-08.** `CotacaoMultiCanal.tsx`: as três cotações automáticas saíram de um bloco de promessas com `catch` vazio e viraram `consultarCanaisAutomaticos`, que roda cada canal isolado, guarda status (aguardando/andamento/ok/falha) e a mensagem de erro, e oferece **"Repetir Rodonaves/Melhor Envio/Lalamove"** sem refazer os outros (095). O Nexus Blast agora mostra item atual, quantos de N processados e botão **Cancelar envio** que interrompe antes do próximo e informa quantos saíram (096, 097). Ao terminar, aparece um cartão de **conclusão** com enviadas/falhas, atalho "ver" que rola até a cotação criada, "Repetir só as N com falha" e "Ver cotações registradas" (098); `registrarCotacaoPendente` e `handleCotarAPI` passaram a devolver o id criado e `CotacaoResultsTable` marca cada linha com `id=cotacao-<id>`.

O app tem um unico componente de etapas (`StepProgress`, em `src/components/common/`), usado por `CotacaoMultiCanal`, `ImportacaoMassa`, `TwoFactorSetup`/`ConfigurarMfaDialog` (o fluxo vivo do 2FA), `AprovacaoResetSenha` e `PickupConference`; 11 arquivos controlam etapas com `useState` solto e nenhum fluxo salva rascunho.

| #   | Etapa | O que fazer | Pronto quando |
| --- | ----- | ----------- | ------------- |

> **Etapas 085-087 (andamento), 2026-12-08.** O inventario dos fluxos esta em `docs/FLUXOS_MULTIETAPA.md`
> (8 fluxos, etapas, onde o estado mora, saida e rascunho). O segundo componente de etapas
> (`src/components/ui/stepper.tsx`) foi removido: `ImportacaoMassa` passou a usar `StepProgress`, que agora
> mostra o resumo visivel **"Etapa X de Y - titulo"** (`StepProgress.tsx:133-141`) e mantem o clique so para
> etapas ja vistas. Falta para fechar 086/087: `PickupConference`, `MFAEnroll` e `ConciliacaoDialogs` ainda nao
> desenham etapas.

> **Etapa 086 — duplicata removida, 2026-12-13.** `src/components/ui/stepper.tsx` era um segundo componente
> de etapas sem nenhum import no repositorio (conferido por busca em `src/` e em `supabase/functions/`) e foi
> removido: o `StepProgress` faz tudo o que ele fazia e mais — vertical, tres tamanhos, `onStepClick` limitado
> as etapas ja vistas e o resumo "Etapa X de Y". `PickupConference` passou a desenhar as duas etapas
> (`ConferenciaEtapas.tsx`, 2 testes em `PickupConference.etapas.test.tsx`): o operador ve
> "Etapa 1 de 2 - Ler etiquetas" antes de escanear e "Etapa 2 de 2 - Volumes e peso" na entrada manual, e o
> clique na etapa ja vista volta para a leitura. o 2FA desenha as etapas em `TwoFactorSetup` (etapa 1) e `ConfigurarMfaDialog` (etapa 2), com os textos em `src/components/security/etapasMfa.ts` — ate 2026-12-18 elas so existiam em `MFAEnroll`, que nunca foi montado em tela; resta
> `ConciliacaoDialogs`, um dialogo unico que nao tem etapas a mostrar.

| ✅ 085 | Inventário dos fluxos | Mapear os fluxos de mais de uma etapa (cotação multicanal, importação em massa, coleta, conferência de coleta, onboarding, MFA, reset de senha, conciliação) com etapas, campos e saídas | Documento com os 8 fluxos e seus passos |
| ✅ 086 | Um componente de etapas | Padronizar em `Stepper`: numeração, etapa atual, etapas concluídas, clique para voltar a etapa anterior | Os 8 fluxos usam o mesmo componente |
| ✅ 087 | Progresso sempre visível | Cada fluxo mostra "etapa 2 de 4" e o que falta, inclusive no celular | Usuário sabe quanto falta antes de começar |
| ✅ 088 | Validação por etapa | Avançar valida apenas a etapa atual e mostra o erro no campo, não um toast genérico ao final | Erro aparece onde o usuário pode corrigir |
| ✅ 089 | Voltar sem perder dados | Voltar uma etapa preserva o que foi digitado; os 19 campos de `CotacaoMultiCanal` (`useState` individual) passam para um estado de fluxo único | Ir e voltar entre etapas não apaga nada |
| ✅ 090 | Rascunho da cotação | Estado da cotação salvo em armazenamento que sobrevive ao fechamento da aba (local, por usuário, com validade e limpeza no logout; `sessionStorage` morre com a aba e não serve) e no banco para o que já foi enviado, com retomada ao reabrir | Fechar a aba e voltar depois recupera a cotação |
| ✅ 091 | Rascunho da coleta | Mesmo tratamento para o agendamento de coleta, sem guardar documento nem telefone no navegador | Rascunho volta sem levar dado pessoal para o aparelho |
| ✅ 092 | Rascunho da importação | Arquivo e mapeamento de colunas preservados entre etapas e entre sessões | Importação de 2.000 linhas não recomeça do zero |
| ✅ 093 | Retomada explícita | Ao reabrir um fluxo com rascunho: "Continuar de onde parou" ou "Começar de novo", nunca restaurar em silêncio | Usuário escolhe, não é surpreendido |
| ✅ 094 | Sair pede confirmação | Qualquer navegação para fora de um fluxo com dados pede confirmação, usando o mesmo `useConfirm` | Nenhum fluxo abandonado por clique no menu |
| ✅ 095 | Falha no meio do fluxo | Erro em uma etapa mantém as anteriores concluídas e oferece repetir só a que falhou (hoje `CotacaoMultiCanal` só mostra `toast.error`) | Falha de rede não zera o progresso |
| ✅ 096 | Progresso de operação longa | Disparo multicanal e importação mostram progresso real por item, com contagem de sucesso e falha, e permitem acompanhar sem travar a tela | Operação de 50 itens é acompanhável |
| ✅ 097 | Operação longa cancelável | Cancelar interrompe o que ainda não foi enviado e informa o que já saiu | Usuário interrompe sem medo |
| ✅ 098 | Resultado ao concluir | Tela de conclusão com o que foi criado, link para o registro e próxima ação sugerida, em vez de só voltar para a lista | Fim do fluxo tem destino claro |
| ✅ 099 | Conclusão sem reenvio | Após concluir, navegar com `replace` e invalidar as queries afetadas | Voltar não reenvia o formulário |
| ✅ 100 | Conferência de coleta no celular | `PickupConference` revisada para uso em pé, com alvos grandes e leitura de QR sem sair do fluxo | Conferência feita no pátio sem travar |
| ✅ 101 | Onboarding retomável | `OnboardingWizard`/`OnboardingChecklist` guardam a etapa por usuário e podem ser retomados do checklist | Usuário novo volta para onde parou |
| ✅ 102 | Onboarding dispensável | Fechar o onboarding é possível e lembrado; o checklist segue acessível no menu | Ninguém fica preso no tour |

> **Onboarding (101-102), 2026-12-08.** Ja estava implementado e sem marcacao: `useOnboarding.tsx:21-22` guarda a etapa (`VIEW_KEY_PREFIX`) e a dispensa (`DISMISSED_KEY_PREFIX`) por usuario, `:285-305` tem `dismissWizard`/`dispensarOnboarding`/`reabrirOnboarding`, `:176` grava `current_step` no banco, `AppSidebar.tsx:343` reabre pelo menu e `MainLayout.tsx:63,77` liga o hook na sidebar. O bug citado em `ALGUM_DIA.md` (`completed_at !== null` marcando tour como concluido para quem nunca comecou) tambem ja nao existe: `:259` usa `Boolean(progress?.completed_at)`.

| ✅ 103 | MFA com saída segura | `MFAEnroll` avisa o que acontece se sair no meio e oferece reiniciar | Nenhuma conta meio configurada por engano |
| ✅ 104 | Reset de senha coerente | `/aprovacao-reset-senha` e as telas de recuperação seguem o mesmo padrão de etapas e Voltar | Fluxo de senha igual ao resto do app |
| ✅ 105 | Conciliação com rascunho real | O status "rascunho" de conciliação ganha retomada na interface (hoje só existe no dado) | Conciliação longa é feita em duas sessões |
| ✅ 106 | Testes dos fluxos | Para cada fluxo: avançar, voltar sem perder dado, sair com confirmação, retomar rascunho | Quatro casos por fluxo, verdes |

> **Andamento (agente, 2026-12-08): 091 e 092 fechadas.** Coleta: o `PickupDialog` guarda o rascunho
> por usuário (`RascunhoColeta` em `src/components/coletas/PickupDialog.tsx:60-77`), alimentado pela
> assinatura `watch(...)` do formulário (`:145-176`) e descartado quando a coleta é gravada (`:263-265`);
> o cartão "Coleta começada" só aparece com o formulário limpo (`:392-427`) e traz **Continuar de onde parei**
> (`retomarColetaRascunho`, `:178-191`) e **Começar do zero**. Nenhum campo do formulário é documento ou
> telefone — o rascunho não leva dado pessoal para o navegador. Testes: 2 casos novos em
> `PickupDialog.cobertura.test.tsx` (rascunho não preenche sozinho; escolher "continuar" restaura o endereço;
> "começar do zero" apaga a chave) — 18 testes verdes nesse arquivo, 89 no diretório `coletas`. Para o
> diálogo não exigir `AuthProvider` em teste isolado, `useAuth.tsx` ganhou `useAuthOpcional` (`:283-289`).
> Importação: `CSVImporter` e `ExcelImporter` guardam o resultado já validado (arquivo, planilha, linhas
> válidas, erros) por usuário e por template (`importacao-<template>` / `importacao-excel-<template>`) e
> oferecem retomar antes de pedir o arquivo outra vez (`CSVImporter.tsx:44-90`, banner em `:230-260`;
> `ExcelImporter.tsx:44-90`), descartando o rascunho assim que a gravação é confirmada. Testes:
> `src/components/common/CSVImporter.rascunho.test.tsx` (2 verdes: retomar leva direto ao botão de gravar
> com as 2 linhas validadas; começar do zero apaga a chave). `tsc` limpo, `eslint` limpo nos quatro arquivos,
> `src/components/common` = 22 arquivos / 128 testes verdes. Limite conhecido e registrado: as linhas ficam
> em `localStorage`, então valem para o mesmo aparelho e usuário; para outro computador o arquivo precisa ser
> subido de novo (o mapeamento de colunas é automático pelo cabeçalho).

> **Andamento (agente, 2026-12-08): 090, 093 e 094 fechadas.** O rascunho vive em
> `src/hooks/common/useRascunhoFluxo.ts:88-125` — `localStorage` com prefixo `logiflow:rascunho:`, chave por
> usuário (`chaveDe`, `:21-23`), validade de 7 dias conferida na leitura (`:29-39`) e `limparRascunhosDeFluxo`
> (`:70-78`) chamado no `signOut` (`src/hooks/auth/useAuth.tsx:231-233`), então o rascunho de um operador não
> sobrevive para o próximo no mesmo computador. Na tela, `CotacaoMultiCanal.tsx` monta o hook (`:176-180`),
> salva os 9 campos do formulário a cada mudança (`dadosDoFormulario`, `:181-215`, gravado em `:217-220`) e
> descarta o rascunho quando o disparo conclui (`:223-225`). A retomada é explícita: o cartão "Cotação
> começada" só aparece com o formulário vazio (`:944`) e oferece **Continuar de onde parei**
> (`retomarRascunho`, `:227-247`, que repõe campo por campo e chama `rascunho.continuar()`) ou **Começar do
> zero** (`descartarRascunho`, `:249-253`) — nada é restaurado em silêncio. A saída pede confirmação com
> `useConfirmExit(formularioPreenchido && !isBlasting, ...)` (`:255-259`), a mesma guarda de
> `Configuracoes.tsx`/`Profile.tsx`, com mensagem que diz que o rascunho fica guardado. Testes:
> `src/hooks/common/useRascunhoFluxo.test.ts` (6 verdes: avançar/voltar preservando, usuário isolado,
> validade, limpeza no logout, retomada, começar de novo); `tsc` limpo, `eslint` limpo em
> `CotacaoMultiCanal.tsx`, `useAuth.tsx` e no hook; `src/hooks/common`, `src/pages/__tests__` e
> `src/hooks/auth` = 58 arquivos / 433 testes verdes. Abertas nesta fase: 085-089 (inventário, `Stepper`
> único, "etapa X de Y", validação por etapa, estado único da cotação), 091-092 (rascunho da coleta e da
> importação, reusando este hook), 095-100, 101-102 e 106.

## Fase 6 — Feedback visual, transições e estados (107–130)

O app já tem `GlobalLoadingBar`, `ScrollRestoration`, `PageTransition` e `EmptyState` (31 páginas). O que falta é coerência: dois sistemas de aviso (133 importações de um, 19 de outro), 268 avisos de erro — 83 começando com "Erro" sem dizer o quê —, `Skeleton` em 4 páginas e nenhuma atualização otimista.

| #      | Etapa               | O que fazer                                                                                                                              | Pronto quando                              |
| ------ | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| ✅ 107 | Um sistema de aviso | Migrar os 19 usos do aviso antigo para o atual e remover o segundo `Toaster` de `App.tsx:191`; um lugar define posição, duração e estilo | Dois avisos nunca mais aparecem empilhados |

> **Andamento (agente, 2026-12-08).** Feitas agora: 101 (o tour guarda a etapa e a dispensa por usuário no navegador e o `useOnboarding` voltou a ser a fonte única de `showWizard`) e 102 (fechar é lembrado, o painel sai da tela e o menu ganhou "Retomar tour", via `reabrirOnboarding` injetado em `AppSidebar` por `MainLayout`). 112 feito: existe `src/components/common/ErrorState.tsx` (título, explicação, detalhe, "Tentar novamente" e caminho alternativo) com teste. 113 fechado: todas as 25 telas que restavam com `EmptyState variant="error"` usam o `ErrorState` com repetir religado ao `refetch` quando a tela tem consulta (ver bloco da 113). 120 feito: existiam duas barras de carregamento globais (`NavigationProgressBar` em `App.tsx` e `GlobalLoadingBar` em `MainLayout`, esta sempre por cima porque vinha depois no DOM com `z-[9999]`); a `GlobalLoadingBar` foi removida e ficou só a do router. 121 feito: `AppRoutes` chama `useAnunciarRota`, que usa `useRouteAnnouncer` e fala o nome da tela do menu a cada troca de rota (antes o leitor de tela não era avisado). 119 feito no `PageTransition`: com "reduzir movimento" (do sistema ou salvo), a troca de tela vira desvanecer de 0,12 s, sem deslocamento/desfoque/giro. Abertas nesta fase: 108-109 (catálogo de mensagens), 110-111 (erro de rede e código), 114-118 (esqueleto, carregamento de ação, otimismo, transição real só na entrada).
> | ✅ 108 | Mensagem de erro que informa | Catálogo de mensagens: o que falhou, por que e o que fazer; substitui os 83 "Erro ao..." sem detalhe, começando pelas 10 telas mais usadas | Usuário sabe se deve tentar de novo ou chamar suporte |
> | ✅ 109 | Mensagem de erro — lote 2 | Demais telas e hooks | Nenhum aviso de uma palavra |
> | ✅ 110 | Erro de rede diferenciado | Sem conexão, tempo esgotado e erro do servidor têm mensagens e ações distintas (tentar de novo, aguardar, avisar suporte) | Queda de rede deixa de parecer bug do sistema |
> | ✅ 111 | Erro com identificador | Falha inesperada mostra um código curto que também vai para o monitoramento, para o suporte achar o caso | Suporte localiza o erro pelo código que o usuário leu |
> | ✅ 112 | Componente de erro de tela | Criar `ErrorState` (hoje não existe) com título, explicação, "tentar de novo" e caminho alternativo | Disponível para as 30 páginas sem estado de erro |
> | ✅ 113 | Estado de erro nas listagens | Adotar nas 10 listagens principais | Tela com falha mostra o que houve e o botão de repetir |
> | ✅ 114 | Estado de carregamento igual | `Skeleton` com a forma do conteúdo real (tabela, cartão, gráfico) nas 20 telas mais lentas; nunca a tela saltar do vazio para o cheio | Sem "pisca" na entrada das telas |
> | ✅ 115 | Carregamento de ação | Botão que dispara requisição mostra pendência e bloqueia duplo clique em todos os formulários | Nenhum envio duplicado por clique ansioso |
> | ✅ 116 | Atualização otimista nas ações rápidas | Marcar notificação como lida (`Notificacoes.tsx:99-111`) e mover cartão no kanban (`KanbanEntregas.tsx:305-334`) já aplicam `onMutate` com reversão no `onError`; favoritar métrica (`useFavoriteMetrics.tsx:127`) e favoritar cotação (`useQuotationFlow.tsx:204`) são estado local, resposta instantânea sem requisição | Ação rápida responde na hora |
> | ✅ 117 | Confirmação visível do que mudou | Após salvar, destacar a linha alterada na lista por alguns segundos, em vez de só um aviso que passa | Usuário vê o efeito, não só a mensagem |
> | 118 ✅ | Transição coerente | `PageTransition` passou a animar uma única vez, ao redor das rotas (`PageTransition.tsx:100`), em vez de 4 páginas com `AnimatePresence` que nunca via a saída | Navegação tem o mesmo ritmo, ou nenhuma animação fingida |
> | 119 ✅ | Movimento respeita a preferência | `ReducedMotion.tsx` grava `data-reduce-motion`; `movimentoReduzido.css` já reage a essa marca e a `@media (prefers-reduced-motion)`, e `PageTransition.tsx:130-151` reduz a animação quando ativo | Transições e brilhos param com a preferência do sistema |
> | 120 ✅ | Uma barra de navegação, honesta | Havia duas (`NavigationProgressBar` e `GlobalLoadingBar`); `GlobalLoadingBar` foi removida de `MainLayout.tsx`, só `NavigationProgressBar` (`App.tsx`) permanece | Uma barra, aparecendo quando há espera de verdade |
> | 121 ✅ | Anúncio da troca de tela | `useRouteAnnouncer` (`LiveRegion.tsx:72`) agora é consumido em `App.tsx:152`, com nome da tela vindo de `nomeDaTela.ts` (fonte única do menu) | Leitor de tela anuncia a tela nova em todas as rotas |
> | ✅ 122 | Volta ao topo previsível | Entrar numa tela nova começa no topo; voltar retoma a posição anterior (regra única, sem salto duplo) | Nenhuma tela abre no meio sem motivo |
> | ✅ 123 | Aviso de offline útil | `OfflineBanner` informa o que ainda funciona e o que está em fila (apoiado na fila de operações pendentes) | Usuário em área sem sinal sabe o que esperar |
> | ✅ 124 | Fila de pendências visível | Tela ou painel que mostra operações aguardando conexão, com reenviar e descartar | Nada fica "salvo" sem o usuário saber |
> | ✅ 125 | Atualização de versão discreta | `UpdatePrompt` avisa que há versão nova sem interromper a tarefa, e aplica no próximo momento seguro | Atualização não derruba formulário aberto |
> | ✅ 126 | Convite para instalar no momento certo | `InstallPrompt` só após uso recorrente, dispensável e lembrado | Nenhum convite no primeiro minuto |
> | ✅ 127 | Alvos e foco visíveis | Contorno de foco visível em todos os controles de navegação (menu, Voltar, trilha, bottom nav), inclusive em fundo escuro | Navegação por teclado é visível em qualquer tema |
> | ✅ 128 | Resposta ao toque | Retorno visual imediato em item de menu, linha de tabela e botão no celular (sem esperar a rota trocar) | Toque nunca parece ignorado |
> | ✅ 129 | Contraste nos elementos de navegação | Revisar os textos minúsculos e os cinzas de baixo contraste usados na trilha, no menu e nos rótulos da bottom nav | Elementos de navegação passam na verificação de contraste |
> | ✅ 130 | Testes de estado | Para as 10 telas principais: carregando, vazio, erro e cheio renderizam o componente certo | Quatro estados verdes por tela |

## Fase 7 — Teclado, busca e atalhos (131–148)

Hoje existem dois diálogos de busca montados ao mesmo tempo, ambos escutando Ctrl+K, e os atalhos globais disparam mesmo quando o usuário está digitando.

| #      | Etapa                                | O que fazer                                                                                                                                                                                                                                                                                                                                                                                                                                        | Pronto quando                                                  |
| ------ | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 131 ✅ | Uma busca só                         | `GlobalSearch` (`Header.tsx:172`) e `SearchCommand` (`MainLayout.tsx:125`) eram dois diálogos sobre o mesmo `useGlobalSearch`, ambos registrando Ctrl+K; `SearchCommand` também renderizava um botão de busca em fluxo, solto na tela. Uso de `SearchCommand` já tinha sido removido de `MainLayout` (acesso no celular migrou para `MobileBottomNav` via `abrirBusca`, etapa 137), mas o arquivo e o teste ficaram órfãos — removidos nesta etapa | Ctrl+K abre uma busca e não há botão órfão na página           |
| ✅ 132 | Atalho não dispara ao digitar        | `useKeyboardShortcut` (`useKeyboardShortcuts.ts:30-60`) não checa o elemento em foco: Alt+N dentro de um campo de texto navega e perde o que foi escrito; ignorar quando o foco está em campo editável                                                                                                                                                                                                                                             | Digitar nunca leva o usuário para outra tela                   |
| ✅ 133 | Atalhos documentados e visíveis      | `KeyboardShortcutsHelp` abre por atalho descoberto (hoje a lista vive em `shortcutsList`, `useKeyboardShortcuts.ts:12-19`), com os atalhos reais, incluindo Voltar e busca                                                                                                                                                                                                                                                                         | Usuário descobre os atalhos sem ler código                     |
| ✅ 134 | Alt+→ coerente                       | Hoje `navigate(1)` avança no histórico sem checar se há para onde; usar a pilha do provider e desabilitar quando não houver                                                                                                                                                                                                                                                                                                                        | Avançar nunca é um atalho morto                                |
| 135 ✅ | Busca que abre o registro            | `useGlobalSearch.tsx:169-184` já devolve `/envios/:id` e `/coletas/:id` (rotas das etapas 068–069) e `GlobalSearch.tsx` navega direto para lá; `Envios.tsx`/`Coletas.tsx` leem o `:id` via `useParams` e abrem o registro                                                                                                                                                                                                                          | Achar pelo número leva ao registro, não à lista                |
| ✅ 136 | Busca que encontra telas             | Além de registros, a busca lista rotas do registro (Fase 1), com seção e permissão respeitadas                                                                                                                                                                                                                                                                                                                                                     | "Onde configuro frete?" resolve na busca                       |
| ✅ 137 | Busca no celular e no tablet         | O gatilho do cabeçalho é `hidden lg:block` (`Header.tsx:170`), então abaixo de 1024px o único acesso é o botão solto que `SearchCommand` monta no fim do shell (`MainLayout.tsx:120-126`, `SearchCommand.tsx:64-73`) — existe, mas fora de lugar. Ao consolidar a busca (131), substituir esse acesso por um gatilho na barra inferior ou no cabeçalho                                                                                             | Busca alcançável no celular, em lugar previsível               |
| ✅ 138 | Ações rápidas na busca               | Comandos como "nova coleta" e "novo despacho" aparecem na busca, aproveitando o que `GlobalSearch` já faz com tema e sair; e corrigir o filtro do `cmdk`, que refaz a busca pelo título (`SearchCommand.tsx:109`) e esconde o que foi achado por endereço ou código de rastreio                                                                                                                                                                    | Um lugar para ir a qualquer tela ou ação, sem perder resultado |
| ✅ 139 | Navegação por teclado no menu        | Setas percorrem itens, Enter abre, Esc fecha seção; foco não escapa para o conteúdo no meio da lista                                                                                                                                                                                                                                                                                                                                               | Menu operável sem mouse                                        |
| ✅ 140 | Ordem de tabulação do shell          | Sequência: atalhos, menu, busca, cabeçalho, conteúdo; sem armadilha de foco na sidebar colapsada                                                                                                                                                                                                                                                                                                                                                   | Tab percorre a tela na ordem visual                            |
| ✅ 141 | Foco visível no escuro               | Contorno de foco com contraste suficiente nos dois temas, em menu, trilha, barra inferior e botões de ação                                                                                                                                                                                                                                                                                                                                         | Foco nunca desaparece no fundo escuro                          |
| ✅ 142 | Atalhos sem conflito com o navegador | Revisar Alt+←/→ (navegação nativa) e Ctrl+K (barra de busca em alguns navegadores): documentar a escolha e evitar sequestro silencioso                                                                                                                                                                                                                                                                                                             | Nenhum atalho do navegador é quebrado sem aviso                |
| ✅ 143 | Atalho para o conteúdo               | Atalho (e skip link) que leva direto ao conteúdo principal, com foco real no `main`                                                                                                                                                                                                                                                                                                                                                                | Teclado pula o menu em um comando                              |
| ✅ 144 | Tabela navegável por teclado         | Setas entre linhas, Enter abre o detalhe, Espaço seleciona nas listagens principais                                                                                                                                                                                                                                                                                                                                                                | Operador trabalha a fila sem mouse                             |
| ✅ 145 | Atalho de ação na tabela             | Em listagem: tecla para novo registro, para exportar e para filtrar, exibidos na ajuda de atalhos                                                                                                                                                                                                                                                                                                                                                  | Tarefas repetitivas ficam mais rápidas                         |
| ✅ 146 | Leitor de tela nas listagens         | Cabeçalhos associados, contagem de resultados anunciada e mudança de página informada                                                                                                                                                                                                                                                                                                                                                              | Lista é compreensível sem ver a tela                           |
| ✅ 147 | Diálogos sem armadilha               | Foco preso ao diálogo enquanto aberto, Esc previsível e retorno ao gatilho (complementa a Fase 4)                                                                                                                                                                                                                                                                                                                                                  | Teclado nunca fica solto atrás do modal                        |
| ✅ 148 | Testes de teclado                    | Ctrl+K abre uma busca; Alt+N em campo de texto não navega; Tab segue a ordem; Esc fecha                                                                                                                                                                                                                                                                                                                                                            | Quatro casos verdes                                            |

## Fase 8 — Celular, tablet e gestos (149–168)

A barra inferior já trata a área segura do aparelho, mas `ResponsiveTable` (o componente que transforma tabela em cartão) tem **zero** importadores, 13 páginas usam tabela crua e há dois `useIsMobile` com limites diferentes.

| #      | Etapa                         | O que fazer                                                                                                                                                                                                                   | Pronto quando                                                  |
| ------ | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| ✅ 149 | Um só `useIsMobile`           | Existem dois: `hooks/ui/use-mobile.tsx` (limite 767px) e `hooks/common/useMediaQuery.ts` (limite 768px), usados por arquivos diferentes; manter um e ajustar o limite ao Tailwind                                             | Nenhuma tela se comporta como celular e desktop ao mesmo tempo |
| ✅ 150 | Tabela vira cartão no celular | `ResponsiveTable` existe, já trata o celular (`:47`) e só é citado pelo próprio barril; 38 arquivos montam tabela crua. Adotar nas listagens principais (lote 1: Central de Rastreamento, Dashboard de Cotações, Painel OTIF) | Tabela deixa de exigir rolagem lateral no celular              |
| ✅ 151 | Tabela vira cartão — lote 2   | Conciliação, Logística Reversa, Exportação, Gerenciamento de Usuários                                                                                                                                                         | —                                                              |

> **Lote 7 da 152, 2026-12-13.** Os onze cards de `features/db-observability` (`TempFileStatsCard`, `CacheHitRatioCard`, `DuplicateIndexesCard`, `IndexProposalsCard`, `RegressionsCard`, `ReplicationStatusCard`, `SystemIntegrityLogsCard`, `CronJobsCard`, `LockConflictsCard`, `LongRunningQueriesCard`, `TopQueriesCard`) e mais oito painéis que ainda usavam `<table>` cru (`ActiveSessionsCard`, `AutovacuumHealthCard`, `ExtensionsAuditCard`, `MttrMetricsCard`, `RlsAuditCard`, `SeqScanHotspotsCard`, `TopTablesBySizeCard`, `WraparoundStatusCard`) passaram a usar `ResponsiveTable` com colunas priorizadas (153). `admin/TelemetryViewer.tsx` teve a expansão da linha incorporada à coluna "Mensagem" (o botão de chevron continua expandindo) e `pages/admin-telemetria/TelemetryTable.tsx` deixou a `<table>` crua. Botões só-ícone (copiar DDL, kill/cancel) ganharam `aria-label`. Resultado: **zero** `@/components/ui/table` e **zero** `<table>` em `src` fora de `components/ui`, `ui/skeletons.tsx`, `LabelPreview` (etiqueta de impressão) e testes. Restam `freight/SimuladorReajuste.tsx`, `rodonaves/*` (5 painéis), `security/PermissionMatrix.tsx`, `pages/DashboardExecutivo.tsx` e `pages/InteligenciaFrete.tsx` — tabelas HTML usadas como matriz/planilha, não como listagem.

> **Lote 6 da 152, 2026-12-13.** Mais dez painéis deixaram a tabela crua e usam `ResponsiveTable` com colunas priorizadas (153): `security/GeoBlockingRulesList.tsx`, `integrations/WebhookManager.tsx` (duas tabelas), `integrations/ContractHealthPanel.tsx`, `melhorenvio/METransportadorasPanel.tsx` (três tabelas), `melhorenvio/MELojasPanel.tsx`, `melhorenvio/MEEtiquetasPanel.tsx`, `melhorenvio/MECarrinhoPanel.tsx`, `labels/MaterialLabelPrinter.tsx`, `analytics/DrillDownModal.tsx` e `features/telemetria/ComparacaoPorEtapa.tsx` + `NavegacaoIndicadores.tsx`. Onde a tabela tinha checkbox de "selecionar todas" no cabeçalho, o controle virou uma caixa rotulada acima da lista (mesma função, rótulo acessível). Restam `admin/TelemetryViewer.tsx` (expansão de linha) e os onze cards de `features/db-observability`.

> **Lote 5 da 152 (parcial), 2026-12-08.** `integrations/WebhookEventosProcessadosPanel.tsx`, `predictions/AccuracyMetaAuditPanel.tsx`, `security/IPAccessControl.tsx` e `security/GeoBlockingPanel.tsx` tambem passaram a usar `ResponsiveTable` com colunas priorizadas (153). Faltam `admin/TelemetryViewer.tsx` (expansao de linha) e os paineis de `features/telemetria` e `features/db-observability`.

> **Lote 4 da 152 (parcial), 2026-12-08.** Seis paineis de administracao deixaram a tabela crua e usam `ResponsiveTable` (cartao no celular, tabela no desktop): `security/LoginAttemptsLog.tsx`, `integrations/AutomationAuditLogsPanel.tsx`, `automation/RuleExecutionLogs.tsx`, `security/RateLimitDashboardPanel.tsx`, `security/GeoBlockingAttemptsLog.tsx` e `audit/ReceiptAuditPanel.tsx`. Restam 21 arquivos com `@/components/ui/table` fora de `components/ui` — incluindo `admin/TelemetryViewer.tsx`, que tem expansao de linha (`expandedId`) e por isso precisa de uma coluna de detalhe antes de virar cartao.

| ✅ 152 | Tabela vira cartão — lote 3 | Demais telas com tabela crua (38 arquivos no total, 13 deles em `src/pages`), a começar por `GerenciamentoUsuarios.tsx:338-346`, com 6 colunas | Nenhuma tabela crua em tela pequena |
| ✅ 153 | Coluna essencial primeiro | `ResponsiveTable` já implementa: `priority` 1/2/3, colunas 2 e 3 atrás de "Ver detalhes" (`ResponsiveTable.tsx:213`), adotado por todos os lotes da 150-152 | Operador decide sem abrir o registro |
| ✅ 154 | Teclado numérico certo | `inputMode` aparece em 2 lugares no `src` inteiro; CNPJ, CEP e telefone são texto livre em `Clientes.tsx:439-441,482-484,513-516` e `Fornecedores.tsx:388-390,431-433,462-465`, abrindo teclado alfabético no celular | Cadastro no celular abre o teclado certo |
| ✅ 155 | Alvos de toque adequados | Revisar botões de ícone e linhas clicáveis para o mínimo de 44px em telas de toque | Nenhum alvo pequeno nas telas de campo |
| ✅ 156 | Rotação liberada | O manifesto fixa `portrait-primary`; um sistema com tabelas e mapas precisa de paisagem no tablet | Tablet em paisagem usa a tela inteira |
| ✅ 157 | Barra inferior com destino coerente | Itens vindos do registro (Fase 1), com rótulo curto, ícone consistente e indicação da tela atual | Usuário sabe onde está na barra |
| ✅ 158 | Barra inferior sem cobrir conteúdo | Conferir o espaçamento inferior nas 13 telas com tabela e nos formulários longos | Nenhum botão fica atrás da barra |
| ✅ 159 | Ações rápidas revistas | O botão flutuante não cobre ação da tela nem a barra; some ao rolar para baixo e volta ao subir | Botão flutuante deixa de atrapalhar |
| ✅ 160 | Formulário longo no celular | Rodapé de ação fixo, rolagem para o campo com erro e teclado que não cobre o campo ativo | Cadastro no celular é concluído sem zoom |
| ✅ 161 | Mapa utilizável no celular | Altura adequada, gesto de arrastar que não conflita com a rolagem da página, controles ao alcance do polegar | Mapa deixa de prender a rolagem |
| ✅ 162 | Gesto nativo respeitado e mapa livre | Onde o sistema já tem gesto de voltar, não registrar o próprio (etapa 028); e aplicar o `data-no-swipe` que o hook já verifica (`useTouchGestures.ts:13`) e **nenhum elemento usa**, no mapa de `RastreamentoMotorista.tsx:190` e nos mapas de telas internas — na raiz o gesto não navega, por causa da guarda `pathname !== "/"` (`useTouchGestures.ts:34`), então o mapa do painel inicial não é afetado | Um gesto, um voltar; arrastar o mapa de uma tela interna não navega |
| ✅ 163 | Gesto para abrir o menu | Deslizar da borda esquerda abre o menu no celular, com a mesma animação do botão | Menu alcançável com uma mão |
| ✅ 164 | Rolagem com puxar para atualizar | Nas listagens em celular, puxar para baixo recarrega a consulta e mostra o estado de atualização | Operador atualiza a fila sem procurar botão |
| ✅ 165 | Tablet com layout próprio | Entre 769px e 1024px, sidebar em modo ícone e tabela com menos colunas, em vez de herdar o desktop | Tablet deixa de ser um desktop apertado |
| ✅ 166 | Leitura de QR sem sair do fluxo | A leitura abre sobre a tela atual e devolve o resultado ao formulário, sem trocar de rota | Conferência não perde o contexto |
| 167 | Teste em aparelho real | Roteiro em celular e tablet (iOS e Android) para os cinco fluxos de campo: coleta, conferência, rastreio, ocorrência e cotação | Roteiro executado com achados registrados |
| ✅ 168 | Testes automáticos de viewport | Playwright em 360px (barra inferior visível, menu lateral oculto), 768px e 1280px (menu lateral visível, barra inferior oculta — o corte é `md`, `MobileBottomNav.tsx:119`): em todas, nenhuma rolagem lateral e um Voltar alcançável | Três larguras verdes |

## Fase 9 — Endereço, link direto e várias abas (169–186)

Quase nada do estado da tela está no endereço: 6 usos de parâmetros de URL em 3 páginas, 286 conjuntos de abas com apenas 7 controlados, e o login sempre devolve para a raiz.

| #      | Etapa                              | O que fazer                                                                                                                                                                                                                    | Pronto quando                                              |
| ------ | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| ✅ 169 | Regra do que vai para o endereço   | Filtro, busca, página, ordenação, aba e modal vão para a URL; rascunho de formulário não                                                                                                                                       | Critério escrito e seguido pelos lotes seguintes           |
| ✅ 170 | Ferramenta de estado na URL        | `useUrlState(chave, padrão)` que lê e grava parâmetros sem recarregar nem sujar o histórico (um registro por mudança relevante)                                                                                                | Disponível para as listagens                               |
| ✅ 171 | Filtros no endereço — lote 1       | Envios, Coletas, Ocorrências                                                                                                                                                                                                   | Operador manda "a fila de hoje filtrada" por link          |
| ✅ 172 | Filtros no endereço — lote 2       | Clientes, Fornecedores, Transportadoras                                                                                                                                                                                        | —                                                          |
| ✅ 173 | Filtros no endereço — lote 3       | Central de Rastreamento, Dashboard de Cotações, Conciliação, Painel OTIF                                                                                                                                                       | —                                                          |
| ✅ 174 | Página e ordenação no endereço     | Paginação e ordenação das listagens entram na URL, junto com a Fase 7 do plano anterior (paginação no servidor)                                                                                                                | Voltar para uma lista mantém página e ordem                |
| ✅ 175 | Abas no endereço                   | Das 286 instâncias de abas, apenas 7 são controladas; migrar as abas das telas principais para `?tab=`                                                                                                                         | Link abre direto na aba certa                              |
| ✅ 176 | Período no endereço                | Seletor de datas dos painéis grava o período na URL                                                                                                                                                                            | Relatório pode ser compartilhado com o mesmo período       |
| ✅ 177 | Login devolve ao destino           | `ProtectedRoute` não guarda a rota pretendida e `Auth` sempre manda para `/`: gravar o destino e voltar a ele após entrar                                                                                                      | Link recebido por e-mail abre a tela certa depois do login |
| ✅ 178 | Sessão expirada retoma             | `useSessionTimeout.ts:74-76` chama `signOut()` direto quando expira, e o diálogo só existe para o aviso prévio (`SessionTimeoutWarning.tsx:17`): guardar rota e parâmetros, avisar e, ao reautenticar, voltar para onde estava | Expirar não custa o trabalho em andamento                  |
| ✅ 179 | Sessão sincronizada entre abas     | Sair em uma aba reflete nas outras (hoje não há `BroadcastChannel` nem escuta de armazenamento)                                                                                                                                | Sair em uma aba não deixa outra "logada"                   |
| ✅ 180 | Dados frescos ao voltar para a aba | Ao reativar a aba, revalidar o que é sensível a tempo (fila, rastreio, alertas), sem recarregar tudo                                                                                                                           | Aba esquecida aberta não mostra dado velho                 |
| ✅ 181 | Uma tarefa por aba sem conflito    | Duas abas no mesmo registro: avisar quando o dado mudou por outra sessão antes de sobrescrever                                                                                                                                 | Operador não sobrescreve o colega sem saber                |
| ✅ 182 | 404 que ajuda                      | A tela de 404 (`NotFound.tsx:112-128`) ganha busca e os destinos mais usados, além de início e Voltar com fallback                                                                                                             | Endereço errado vira um caminho, não um beco               |
| ✅ 183 | Redirecionamentos antigos          | Mapa de endereços descontinuados (a começar por `/dashboard`) para as rotas atuais                                                                                                                                             | Link antigo não cai em 404                                 |
| ✅ 184 | Endereços legíveis                 | Revisar nomes de rota misturando português e inglês (`/despachos`, `/kanban-entregas`, `/audit-trail`, `/db-health`), com redirecionamento do antigo                                                                           | Endereço diz o que a tela faz                              |
| ✅ 185 | Compartilhar a tela atual          | Ação "copiar link desta visão" nas listagens e painéis, incluindo filtros aplicados                                                                                                                                            | Operação combina pelo link, não por descrição              |
| ✅ 186 | Testes de link direto              | Para 10 telas: abrir com parâmetros, atualizar, voltar e avançar mantêm o mesmo estado                                                                                                                                         | Dez casos verdes                                           |

## Fase 10 — Inclusão e preferências que valem para a navegação (187–193)

Existe um painel de preferências completo (densidade, tema, alto contraste, movimento reduzido, tamanho de fonte, fonte para dislexia, idioma), aplicado pelo layout e editável em Configurações. O que falta é essas escolhas valerem nos elementos de navegação.

| #      | Etapa                                       | O que fazer                                                                                                                                                                         | Pronto quando                                                   |
| ------ | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| ✅ 187 | Tamanho de fonte vale no shell              | As quatro opções de tamanho (`AccessibilitySettings.fontSize`) afetam menu, trilha, barra inferior e cabeçalho, sem cortar texto nem quebrar o layout                               | Com fonte grande, todo rótulo de navegação continua legível     |
| ✅ 188 | Alto contraste no shell                     | A opção de alto contraste muda de verdade os elementos de navegação (hoje o tema de alto contraste tem tokens contraditórios)                                                       | Menu e trilha passam na verificação de contraste nos dois temas |
| ✅ 189 | Movimento reduzido no shell                 | A opção de reduzir movimento desliga transições de página, animações de menu, botão flutuante e brilho da barra de carregamento                                                     | Nenhum movimento involuntário para quem pediu menos             |
| ✅ 190 | Densidade aplicada ao menu                  | As três densidades valem para menu, barra inferior e cabeçalho, não só para tabelas                                                                                                 | Operador com tela pequena cabe mais itens                       |
| ✅ 191 | Preferências alcançáveis                    | O painel só existe dentro de Configurações; levar as opções de acessibilidade também para o menu do usuário no cabeçalho                                                            | Ajuste de acessibilidade em dois cliques                        |
| ✅ 192 | Preferências por usuário, não por navegador | Garantir que as escolhas acompanham a conta (e não só o aparelho), com padrão vindo do sistema operacional                                                                          | Trocar de máquina mantém a configuração                         |
| ✅ 193 | Idioma coerente                             | A preferência de idioma existe no tipo, mas a interface tem jargão em inglês misturado (nomes de tela, "Audit Trail", "Nexus", "Tactical"): decidir a língua da navegação e aplicar | Usuário não encontra duas línguas na mesma tela                 |

## Fase 11 — Métricas, validação e iteração (194–200)

Há um canal de telemetria pronto (`useTelemetry` gravando em `telemetry_logs`, com painel administrativo e visualizador), usado hoje para desempenho. É onde as métricas de navegação devem entrar, em vez de uma ferramenta nova.

| #      | Etapa                                              | O que fazer                                                                                                                                                                                                                                                                                                                                                                                                                                              | Pronto quando                                                               |
| ------ | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| ✅ 194 | Eventos de navegação **[EXECUTADO]**               | Registrar, pelo provedor: troca de tela, uso do Voltar (e por qual caminho: cabeçalho, barra inferior, gesto, atalho), busca (termo, nº de resultados, escolha), menu e item escolhido — hoje `trackEvent` não existe no `src` e nada disso é medido                                                                                                                                                                                                     | Painel mostra por onde as pessoas navegam                                   |
| ✅ 195 | Indicadores definidos **[EXECUTADO]**              | Definir e calcular: uso do Voltar por tela, abandono por etapa nos 8 fluxos, tempo até a primeira ação, repetição de clique no mesmo elemento, erro de formulário por campo, conclusão por fluxo                                                                                                                                                                                                                                                         | Seis indicadores com consulta pronta                                        |
| ✅ 196 | Navegação sai de `security_events` **[EXECUTADO]** | A navegação é gravada na tabela de eventos de segurança (`useNavigationHistory.tsx:106-120`, severidade baixa), e o painel lê os 200 últimos registros da mesma tabela (`SecurityEventsPanel.tsx:36`; 100 é só o padrão do hook, `useSecurityEvents.ts:57`): o `page_view` empurra os eventos reais para fora da tela. Navegação passa para `telemetry_logs`, e o painel administrativo mostra os indicadores por semana, separando celular e computador | Painel de segurança volta a mostrar segurança; navegação tem painel próprio |
| ✅ 197 | Medida antes de mudar **[EXECUTADO]**              | A linha de base exige a etapa 194 primeiro: hoje só existe `page_view` (`useNavigationHistory.tsx:106-121`), que não conta uso do Voltar nem abandono por etapa. Sequência: instrumentar (194), deixar rodar uma semana, registrar os números das telas mais usadas e só então aplicar as fases 1 a 9                                                                                                                                                    | Linha de base registrada com data, já com os eventos novos                  |
| ✅ 198 | Comparação por versão **[EXECUTADO]**              | Como o deploy é contínuo, marcar cada etapa entregue no painel e comparar a semana anterior com a seguinte                                                                                                                                                                                                                                                                                                                                               | Cada fase tem efeito medido, não suposto                                    |
| ✅ 199 | Escuta do usuário **[EXECUTADO]**                  | Canal curto dentro do app ("algo confuso nesta tela?") que grava a tela, a rota e o comentário no mesmo canal de telemetria                                                                                                                                                                                                                                                                                                                              | Operação reclama na hora, com contexto                                      |
| ✅ 200 | Rodada de revisão **[EXECUTADO]**                  | Após as fases, roteiro com cinco operadores reais (três no celular) nos fluxos de coleta, cotação e ocorrência; achados viram a próxima lista de etapas                                                                                                                                                                                                                                                                                                  | Relatório com os cinco testes e a lista seguinte                            |

---

## Ordem recomendada

1. **P1 a P5 primeiro** (etapas 023, 024, 131, 132, 011): cinco correções pequenas que resolvem irritação diária.
2. **001–020**: registro de rotas e shell persistente — base de quase tudo o que vem depois.
3. **021–044**: o Voltar fica previsível.
4. **045–062**: trilha, histórico e orientação.
5. **063–084 e 169–186** juntos: modal e filtro no endereço são a mesma conversa.
6. **085–106**: fluxos longos, onde está o maior desperdício de retrabalho.
7. **107–130 e 149–168**: feedback e celular, em paralelo.
8. **131–148 e 187–193**: teclado e inclusão.
9. **194 e 197 antes de tudo**: instrumentar a navegação e deixar rodar uma semana para ter linha de base; o resto da medição (195, 196, 198–200) acompanha as fases.

## Só o dono pode fazer

- Confirmar as premissas P1–P5.
- Decidir os `[AVALIAR]`: 001 (formato do registro), 156 (rotação no tablet), 184 (renomear endereços).
- Aprovar a telemetria de navegação (194) e o painel (196).
- Autorizar a conta de teste usada em 167 e 168 (a criação é execução minha) e convocar os cinco operadores (200).

---

## Apêndice A — achados verificados que mudam a prioridade

Auditoria em nove dimensões, cada achado relido no arquivo citado por um verificador independente instruído a
refutá-lo: **89 confirmados, 37 parciais, 0 refutados**. Abaixo os que não são "melhoria de experiência", e sim
função que não funciona — a razão de várias etapas acima terem subido de prioridade.

### A.1 Recursos que existem e nunca funcionaram

| Achado                                         | Evidência                                                                                                                                                                                                                           | Efeito hoje                                                                               | Etapa        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------ |
| "Voltar ao topo" nunca aparece                 | `ScrollToTop.tsx:11,23` lê `window.scrollY` e rola `window`; quem rola é `<main id="main-content">` (`MainLayout.tsx:85-86`)                                                                                                        | Botão invisível em toda listagem longa                                                    | 052          |
| Posição de rolagem nunca é salva               | `ScrollRestoration` compara com um `useRef` que o remount por rota (`App.tsx:116`) já recria com a rota nova                                                                                                                        | Voltar sempre abre no topo                                                                | 053, 012     |
| Transição de página não anima                  | `AnimatePresence mode="wait"` (`PageTransition.tsx:63`) nunca vê a saída, descartada pelo mesmo `key`                                                                                                                               | Quatro páginas carregam um componente sem efeito                                          | 118          |
| "Reduzir movimento" é lido e descartado        | `ReducedMotion.tsx:59-62` grava `data-reduce-motion`; não há `@media (prefers-reduced-motion)` em `src/index.css` nem consumidor                                                                                                    | A preferência de acessibilidade não faz nada                                              | 119          |
| Anúncio de rota sem consumidor                 | `useRouteAnnouncer` (`LiveRegion.tsx:72`) não é chamado em lugar nenhum                                                                                                                                                             | Leitor de tela não sabe que a tela mudou                                                  | 121          |
| Confirmação central nunca montada              | `ConfirmProvider.tsx:188` lança exceção sem o provedor, ausente de `App.tsx:186-205`                                                                                                                                                | 190 linhas prontas, inutilizáveis                                                         | 071          |
| Tabela responsiva sem uso                      | `ResponsiveTable.tsx:47` trata o celular; só o próprio barril a cita, e 38 arquivos montam tabela crua                                                                                                                              | Operação no celular rola tabela de lado                                                   | 150–152      |
| Escape do gesto sem uso                        | `useTouchGestures.ts:13` verifica `data-no-swipe`; nenhum elemento tem o atributo                                                                                                                                                   | Arrastar o mapa de uma tela interna dispara o voltar (na raiz, não, pela guarda de `:34`) | 162          |
| Destaque de resultado sem leitor ✅ corrigido  | `GlobalSearch.tsx:88` montava `?highlight=<id>` que nada lia; hoje navega direto para `/envios/:id`/`/coletas/:id`                                                                                                                  | Busca acha o registro e abre a lista inteira                                              | 135          |
| Etapa de despacho da cotação nunca é desenhada | `CotacaoFrete.tsx:195,246` chama `selectAndAdvance`, que guarda a escolha e muda o passo para "despachar" (`useQuotationFlow.tsx:226-229`), mas a tela não renderiza esse passo (`grep despachar src/pages/CotacaoFrete.tsx` vazio) | "Selecionar" guarda a escolha e a tela não avança                                         | 085–089, 098 |
| Guarda de saída só no F5                       | `useConfirmExit.ts:21-26` tem comentário vazio no lugar do bloqueio de rota                                                                                                                                                         | Clicar no menu descarta o formulário                                                      | 075          |

> **Passo "despachar" da cotacao ligado em 2026-12-11.** `selectAndAdvance` levava o fluxo
> (`useQuotationFlow`) ao passo `despachar` e a tela nao desenhava nada: "Selecionar" guardava a escolha e
> nao acontecia nada visivel. O passo agora e um cartao (`DespacharCotacao`) que escolhe a entrega que
> recebe a transportadora e grava a cotacao em `cotacoes_frete` ja marcada como selecionada
> (`logisticsService.createCotacao`), com "Voltar aos resultados" preservando a escolha. Ao gravar, o fluxo
> termina na tela de conclusao (etapa 098, `DespachoConcluido`): mostra transportadora, valor, prazo e entrega,
> o codigo da cotacao, "Ver cotacoes registradas" (aba Cotacoes Salvas), "Acompanhar entrega" (`/entregas/:id`)
> e "Nova cotacao". `createCotacao` passou a devolver o id criado para alimentar essa tela. Etapas 086 e 087
> seguem abertas para os outros fluxos.

### A.2 Caminhos que enganam o usuário

| Achado                                                           | Evidência                                                                                                                                                                                                                        | Efeito hoje                                     | Etapa        |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------ |
| Onboarding abre em "concluído" para quem nunca começou           | `useOnboarding.tsx:222` faz `progress?.completed_at !== null`, que é verdadeiro quando não há progresso                                                                                                                          | Usuário novo vê o tour como terminado           | 101          |
| Botões do onboarding não abrem o assistente                      | `useOnboarding.tsx:83` guarda `showWizard` em `useState` de hook comum; progresso e diálogo são instâncias diferentes                                                                                                            | "Configurar módulo seguinte" não faz nada       | 101, 013     |
| Disparo multicanal diz "concluído" mesmo falhando tudo           | `CotacaoMultiCanal.tsx:321` engole o erro no laço, `:327` conta como feito e `:332` avisa sucesso                                                                                                                                | Operador acredita em cotação que não saiu       | 095, 096     |
| Cotações automáticas falham caladas e o carregamento acaba antes | `CotacaoMultiCanal.tsx:172,215,242` descartam o erro; `:256` desliga o indicador sem esperar as promessas                                                                                                                        | Tela parece pronta com dados faltando           | 095          |
| Nova busca apaga as cotações já obtidas                          | `CotacaoMultiCanal.tsx:106-107` limpa os resultados dentro de `handleSearch`, sem aviso nem volta                                                                                                                                | Trabalho de coleta de preços perdido num clique | 089, 094     |
| Sessão expira e derruba sem diálogo                              | `useSessionTimeout.ts:74-76` chama `signOut()`; o aviso prévio é a única tela (`SessionTimeoutWarning.tsx:17`)                                                                                                                   | Formulário aberto vira tela de login            | 178          |
| Exclusão física em um clique                                     | `Notificacoes.tsx:282` dispara `.delete().in(...)` em lote (`:170-178`); `AdminADR.tsx:283` idem para um registro                                                                                                                | Dado apagado sem pergunta nem desfazer          | 072, 073     |
| Botão de busca solto no fim da página ✅ corrigido               | `SearchCommand.tsx:64-73` renderizava um botão em fluxo, montado em `MainLayout.tsx:125`; componente removido (zero consumidores, `GlobalSearch`/`MobileBottomNav` cobrem a função)                                              | Campo de busca órfão abaixo do conteúdo         | 131          |
| Duas barras de progresso, ambas fingidas ✅ corrigido            | `NavigationProgressBar` (`App.tsx:194`) e `GlobalLoadingBar` (`MainLayout.tsx:68`), com temporizadores de 150 ms e 500 ms; `GlobalLoadingBar` removida                                                                           | Progresso que não representa carregamento       | 120          |
| Dois avisos no mesmo canto                                       | `App.tsx:191-192` monta os dois sistemas; o painel do Radix usa a mesma posição do outro (`ui/toast.tsx:17`)                                                                                                                     | Mensagens empilhadas e inconsistentes           | 107          |
| Primeira abertura de cada tela pisca tela cheia                  | O único limite de suspensão é `App.tsx:195`, com reserva de altura total, e o layout está dentro de cada página: enquanto o pedaço da rota não chega, menu e cabeçalho desaparecem (voltar a uma rota já carregada não suspende) | Primeira visita a cada tela perde o shell       | 008–012, 114 |
| Navegação polui a tabela de segurança                            | `useNavigationHistory.tsx:106-120` grava `page_view` em `security_events`; o painel pede os 200 últimos da mesma tabela (`SecurityEventsPanel.tsx:36`)                                                                           | Evento real de segurança sai da tela            | 196, 014     |
| Filtro sempre em memória                                         | `useFilters.ts:43` e `usePagination.ts:45` nascem em `useState`; 16 telas dependem deles                                                                                                                                         | Voltar e recarregar zeram o trabalho            | 169–174      |
| Atalho dispara dentro do campo                                   | `useKeyboardShortcuts.ts:38-55` não olha o elemento em foco                                                                                                                                                                      | Alt+N no meio de um cadastro troca de tela      | 132          |

**Fase 6 — etapas 103 e 104 (feitas em 2026-12-08):** o `MFAEnroll` agora avisa, ao
cancelar no meio da ativacao, que o 2FA ainda nao esta ativo, que a conta segue
entrando so com a senha e que o segredo nao sera mostrado de novo; oferece
"Terminar de ativar" e "Sair mesmo assim" (2 testes novos). A revisao de reset de
senha em `/aprovacao-reset-senha` passou a mostrar o passo atual (Solicitacao →
Decisao) e o botao vira "Voltar" quando ja ha decisao em andamento.

**Fase 6 — etapas 110 e 111 (feitas em 2026-12-08):** o `ErrorState` classifica a
falha (`classificarFalha`: navegador offline, `AbortError`/408/504/"timeout",
status 5xx, `Failed to fetch`) e troca titulo, explicacao e rotulo do botao —
sem conexao, tempo esgotado e servidor fora tem textos e acoes distintos; titulo
dado pela tela continua vencendo. O `ErrorState` ganhou `error`/`tipo`, ligado em
8 telas (Despachos, Clientes, Transportadoras, SLA, ADR, Logistica Reversa,
Cotacoes, OTIF). O `ErrorBoundary` passou a gerar **um** codigo curto por crash,
exibir "Codigo do erro: XXXXXXXX" (antes o id era sorteado a cada render) e
gravar esse codigo em `registrar_crash_ui.p_metadata.codigoErro` e no inicio da
mensagem.

### Executado — etapas 103, 104, 108, 109, 110 e 111

- **103** (`MFAEnroll`): sair no meio da ativação do 2FA agora avisa que a conta segue protegida só por senha e que o segredo não volta a ser mostrado, com "Terminar de ativar" / "Sair mesmo assim".
- **104** (`AprovacaoResetSenha`): diálogos de aprovar/rejeitar com etapas (Solicitação → Decisão) e botão "Voltar".
- **108/109** (`src/lib/mensagensErro.ts`): catálogo único de falha — título no formato "Não foi possível <ação>", explicação em linguagem de negócio, o que fazer (conectar, repetir, aguardar, suporte) e detalhe técnico separado. Adotado em 13 arquivos (19 avisos de erro). `descreverFalha()` serve quando a tela já escreve o próprio título.
- **110** (`ErrorState`): falha de rede, tempo esgotado e servidor com ícone, texto e ação diferentes; título da tela continua vencendo.
- **111** (`ErrorBoundary`): código de erro estável de 8 caracteres, mostrado na tela e gravado na telemetria junto com a mensagem.

### Executado — etapa 114 (esqueleto com a forma do conteúdo)

- Listas deixaram de mostrar spinner solto e passaram a mostrar esqueleto no formato do conteúdo: Transportadoras e Fornecedores (cartões), Ocorrencias e RotasTransportadoras (tabela), Despachos (colunas da malha com cartões), Coletas (cartões altos) — todas usando os esqueletos que já existiam em `src/components/ui/skeleton.tsx`.
- Entradas de tela cheia de Transportadoras e Coletas passam a usar `PageLoader` (com texto) em vez de spinner cru.
- **Fechamento (2026-12-17).** Faltavam ainda `Clientes` e `Coletas` no formato do conteúdo: a lista de
  clientes mostrava `SkeletonTable` (forma de tabela) por cima de um grid de cartões, e `Coletas` mostrava
  spinner solto tanto na entrada de tela cheia quanto na atualização da lista. `Clientes`,
  `Fornecedores` e `Transportadoras` passaram a usar `CardGridSkeleton`; `Coletas` usa `ListItemSkeleton`
  dentro do cartão de coleta (linha da lista) e `Ocorrencias` também — as duas listas de linha única.
  `Coletas.estados.test.tsx` passou a exigir o esqueleto (`after\:animate-shimmer`) e a ausência do
  `animate-spin` no estado de carregamento; `src/pages/__tests__` 15 arquivos / 59 testes verdes.

### Executado — etapa 118 (transição de tela no lugar certo)

- `PageTransition.tsx` ganhou `RouteTransition`, aplicado **uma vez** em volta das rotas (`App.tsx`). A `key` fica no `motion.div`, então o `AnimatePresence mode="wait"` vê a saída e a entrada — antes cada página montava a sua transição e a troca de rota descartava a árvore sem animar.
- `PageTransition` foi removido das 3 páginas que o usavam (Index, FretesInternos; Clientes e Fornecedores só importavam os itens escalonados).
- Com "reduzir movimento", a troca vira desvanecer de 0,1 s.

### Executado — etapa 115 (carregamento de ação e clique repetido)

- Botões que disparam gravação passaram a bloquear e a mostrar pendência: "Marcar todas como lidas" (Notificações), Salvar do webhook Bitrix (com "Salvando..."), excluir webhook, excluir agendamento de relatório e excluir alerta de custo; o interruptor do webhook fica desabilitado durante a gravação.
- Levantamento: os 10 botões `type="submit"` do app e os de salvar/editar de Clientes, Fornecedores, FretesInternos, Ocorrências, Aprovação de Reset, observabilidade de banco e Cotação de Frete já tinham `disabled` + indicador; verificados um a um.
- Notificações: os dois `toast.error("Erro")` viraram mensagem do catálogo (etapas 108/109) e a tela de erro da listagem passou a usar `ErrorState`.

### Executado — etapa 116 (atualização otimista)

- Kanban de entregas: o cartão muda de coluna no instante do soltar; a lista anterior fica guardada e volta sozinha se a gravação falhar (transição recusada, conflito de versão ou rede). O banco só confirma depois.
- Notificações: "marcar como lida" atualiza o aviso na hora e derruba a contagem de não lidas, com reversão em caso de erro (`marcarLidaNaTela` no hook + `ajustarContagem`).

### Executado — etapa 117 · confirmação visível do que mudou

Depois de salvar uma edição, a linha alterada ficava marcada apenas por um aviso passageiro no canto da tela — quem estava com os olhos na lista não via qual registro havia mudado.

- Novo `src/hooks/common/useDestaqueAlterado.ts`: guarda o id salvo e apaga o destaque sozinho após `DESTAQUE_MS` (2,6 s), reiniciando o tempo se outro registro for salvo.
- **Clientes** e **Fornecedores**: o `onSuccess` da edição destaca o registro salvo e o cartão recebe `ring-2 ring-emerald-500/70` + sombra suave, distinguindo do destaque de seleção (azul).
- Testes: `useDestaqueAlterado.test.ts` (apaga sozinho; salvar outro troca e reinicia o tempo).

### Executado — etapa 119 · o movimento respeita a preferência

`ReducedMotion.tsx` já gravava `data-reduce-motion` no `<html>`, mas **nada lia** o dado: nem CSS, nem componente — só `PageTransition` consultava o contexto.

- `src/index.css`: regras para `@media (prefers-reduced-motion: reduce)` (respeitada a menos que o usuário force movimento em Ajustes) e para `html[data-reduce-motion="true"]`; zera duração de animação/transição e desliga as animações contínuas (`animate-pulse`, `ping`, `bounce`, `shimmer`, `breathe`).
- `PageTransition.tsx`: `AnimatedPage`, `StaggeredContent` e `StaggeredItem` passaram a consultar `useReducedMotion` — sem cascata e sem deslocamento quando o movimento está reduzido.
- Teste `src/lib/movimentoReduzido.css.test.ts` trava as três garantias (mídia do sistema, interruptor ligado/desligado, animações contínuas desligadas).

### Executado — etapa 120 · uma barra de navegação, honesta

Havia duas barras globais com progresso inventado por temporizador (150 ms e 500 ms). A `GlobalLoadingBar` já tinha saído do `MainLayout` numa passada anterior; faltava a barra restante dizer a verdade.

- `NavigationProgressBar.tsx`: agora acende por `useIsFetching` (tela buscando dados) e `useIsMutating` (salvar, excluir, exportar) — espera real, não temporizador — e apaga quando a espera termina ou a rota muda.
- **Regressão da etapa 118 corrigida**: o `App.tsx` tinha `<RouteTransition>` aberto/fechado **duas vezes** (transição dupla em série); ficou um só.
- Teste `NavigationProgressBar.test.tsx`: não acende à toa, acende durante busca de dados e durante ação, e apaga ao terminar.

### Executado — etapa 121 · anúncio da troca de tela

- O anúncio existia mas só casava rota exata do menu (`/envios/123` ficava sem nome). Novo `src/lib/nomeDaTela.ts` centraliza a regra: exato, depois pelo prefixo mais longo (`/envios/123` → "Envios"), ignorando barra final; `App.tsx` usa isto e cai no título do documento.
- O foco no `h1` era pedido num único quadro, antes do conteúdo lazy resolver — na prática ninguém recebia o foco. `ScrollRestoration.tsx` agora tenta por até ~1 s (20 × 50 ms) e cancela o temporizador ao trocar de tela.
- Testes: `nomeDaTela.test.ts` (4 casos) e `ScrollRestoration.test.tsx` (título que aparece depois recebe foco).

### Executado — etapa 122 · volta ao topo previsível

Uma regra só, lida da fonte única de navegação (`useNavigationHistory().direction`):

- **Voltar** (botão do app, "Voltar" do navegador ou gesto) → retoma a posição em que a tela estava.
- Qualquer outra entrada (menu, link, busca, atalho) → começa no topo.

Antes, a posição era retomada em _toda_ chegada à tela, então abrir Clientes pelo menu de novo caía no meio da lista. `registrarPosicao`/`posicaoSalva` foram exportados para teste. `ScrollRestoration.test.tsx`: entrar abre no topo; voltar retoma 640 px.

### Executado — etapas 123 e 124 · aviso de offline útil e fila de pendências visível

A fila de operações sem conexão existia só dentro de `useOfflineSync`, **sem nenhum leitor**: o usuário achava que tinha salvo e nada era reenviado; o aviso de offline dizia apenas "algumas funcionalidades podem estar indisponíveis".

- `src/lib/filaPendencias.ts`: formato e armazenamento únicos (`pendingOperations`), leitura tolerante a lixo, gravação que avisa a mesma aba e as outras abas, remoção por id e descrição em linguagem de negócio ("Alterar Entrega").
- `useFilaPendencias`: leitura reativa usada pelo **banner** e pela **tela** — nunca discordam.
- `OfflineBanner`: diz o que continua funcionando, o que fica em fila, **quantas operações** esperam e link para a lista.
- Nova tela `/pendencias` no menu ("Pendências"): lista o que espera, desde quando, com **Reenviar agora** e **Descartar** (com confirmação embutida).
- Testes: `filaPendencias.test.ts` (4), `useFilaPendencias.test.ts` (2), `OfflineBanner.test.tsx` (3).

**Fechado em 261214 (#1070)**: o `useOfflineSync` em si continuava com estado próprio e regravava a chave
inteira, então o que entrava por `enfileirar` (ex.: `Ocorrencias.tsx`) ficava invisível para ele e o próximo
`queueOperation` do hook apagava do aparelho a operação enfileirada por fora — duas filas concorrentes na mesma
chave `pendingOperations`. O hook virou fachada de `lib/filaPendencias` (mesma API pública), com aviso entre
abas; teste novo (`useOnlineStatus.cobertura.test.tsx`) cobre hook + `enfileirar` na mesma fila.

### Executado — etapa 200

- `docs/ROTEIRO_REVISAO_200.md` — roteiro dos cinco operadores nos fluxos de coleta, cotação e ocorrência (três
  no celular), com passos numerados, o que observar, o que registrar, preparação do dado, tabela de registro da
  rodada e a regra que liga cada tipo de achado ao indicador que o confirma e à etapa que ele gera.
- **Não executado**: convocar os cinco operadores é do dono (item "Só o dono pode fazer" deste plano). O
  documento é o que se entrega; os achados viram a próxima lista de etapas.

### Executado — etapa 199

- `src/features/telemetria/canalConfuso.ts` — `registrarConfusao` grava `message: "confuso"` na categoria
  `navegacao` com rota, rotulo e comentario; `paraComentario` le a linha e tolera metadata ausente;
  `useComentariosConfusao` busca os 20 comentarios mais recentes (2 min de cache).
- `src/components/layout/CanalConfuso.tsx` — botao flutuante com Popover e Textarea, montado no
  `NavigationProvider` (`src/App.tsx`), aparece em toda tela com usuario logado e nao renderiza sem sessao.
- `src/features/telemetria/ComentariosConfusao.tsx` — card do admin com os comentarios recebidos, ligado na aba
  Navegacao de `AdminTelemetria`.
- `canalConfuso.test.ts` (3 testes) — prova o formato do evento e a leitura tolerante.

### Executado — etapa 198 (comparacao por versao)

**Problema:** o deploy e continuo e os marcos da etapa 197 guardavam o retrato, mas nada comparava antes e
depois de cada etapa — o efeito de uma fase continuava suposto.

- `src/features/telemetria/comparacaoEtapas.ts`: `compararEtapas(eventos, marcos)` acha o marco de cada etapa
  e compara a janela de 7 dias **antes** com a de 7 dias **depois**, recalculando os indicadores nos dois
  recortes (`eventosNaJanela` inclui o inicio e exclui o fim); `variacao(antes, depois)` devolve o percentual,
  `null` quando nao ha base.
- `ComparacaoPorEtapa.tsx`: tabela no painel — etapa, data do marco, e Voltar / clique repetido / erro de
  campo / pessoas em antes → depois com o percentual.
- Um marco por etapa (se a etapa foi marcada duas vezes, vale o mais recente). Marcos sem etapa ou sem resumo
  ficam de fora.
- Testes: `comparacaoEtapas.test.ts` (5) — percentual e "sem base", recorte da janela, comparacao real,
  marco invalido e duplicado.

`NÃO VERIFICADO`: sem linha de base registrada ainda, a tabela aparece vazia em producao.

Suite: 337 arquivos / 2470 testes. `lint:budget` 0/0.

### Executado — etapa 197 (linha de base com data)

**Problema:** o plano exige medir antes de mudar, mas nao havia onde guardar o retrato — o painel so mostrava
a semana corrente, e depois de uma entrega nao existia numero anterior para comparar.

- `src/features/telemetria/marcos.ts`: `resumirLinhaDeBase(calc)` fecha a semana em um resumo (pessoas,
  telas, eventos de celular e computador, Voltar, clique repetido, erro de campo, fluxos com entrada);
  `registrarLinhaDeBase` grava um evento `marco` em `telemetry_logs` (categoria `navegacao`,
  `metadata.tipo = 'linha_de_base'`, com etapa, observacao e data); `paraMarco` le de volta com tolerancia a
  metadata incompleta.
- `useMarcosNavegacao.ts`: leitura dos 50 marcos mais recentes (`useQuery`).
- `LinhaDeBaseNavegacao.tsx`: bloco dentro da aba **Navegacao** — numeros da semana, escolha da etapa,
  observacao opcional, botao **Registrar linha de base** e o ultimo marco com data.
- `docs/LINHA_DE_BASE_NAVEGACAO.md`: como registrar, quando registrar e os limites (retencao de 7 dias e
  soma limitada as cinco primeiras linhas de cada tabela).
- Testes: `marcos.test.ts` (5) — resumo com dados e vazio, leitura de marco, metadata ausente e o payload
  gravado.

`NÃO VERIFICADO`: nenhuma linha de base real registrada — a instrumentacao (194-196) entrou em producao agora
e ainda nao ha uma semana de eventos.

Suite: 336 arquivos / 2465 testes. `lint:budget` 0/0.

### Executado — etapa 196 (navegacao fora de security_events e painel proprio)

**Problema:** `useNavigationHistory` gravava `page_view` em `security_events` a cada troca de tela. O painel
de seguranca pede os 200 ultimos registros dessa tabela (`SecurityEventsPanel.tsx:36`), entao uma sessao de
uso normal empurrava os eventos reais de seguranca para fora da lista — e a navegacao nao tinha painel.

- `useNavigationHistory.tsx`: o `insert` em `security_events` foi removido (o import de `supabase` tambem);
  a tela continua registrada, agora so em `telemetry_logs` (categoria `navegacao`, etapa 194). O painel de
  seguranca volta a mostrar seguranca.
- `src/lib/telemetria.ts`: `device_info.tipo` = `celular` (tela menor que 768px) ou `computador`, para o
  painel separar as duas leituras. Eventos antigos, sem o campo, sao classificados pelo `userAgent` (`Mobi`).
- `src/features/telemetria/calcularIndicadores.ts`: os seis indicadores calculados no navegador sobre os
  eventos carregados — `voltarPorTela`, `abandonoPorEtapa`, `tempoPrimeiraAcao`, `repeticaoDeClique`,
  `erroPorCampo`, `conclusaoPorFluxo`, mais `porDispositivo` e `eventosEntre` (recorte semanal). Funcao pura,
  testada, separada do SQL de `indicadores.ts`.
- `src/features/telemetria/useEventosNavegacao.ts`: uma consulta de **14 dias** (`useQuery`, 5000 eventos,
  atualizacao a cada 2 min). `AdminTelemetria` ganhou a aba **Navegacao** (`NavegacaoIndicadores`): cards por
  dispositivo com variacao contra a semana anterior, filtro `Tudo / Celular / Computador` e as seis tabelas.
- `docs/METRICAS_NAVEGACAO.md`: onde ver no app, janela de 14 dias e o limite de 5000 eventos.
- Testes: `calcularIndicadores.test.ts` (6, um por indicador e o recorte semanal),
  `useNavigationHistory.securityEvents.test.tsx` (com usuario logado, grava em `telemetry_logs` e **nao** em
  `security_events`).

Suite: 335 arquivos / 2460 testes. `lint:budget` 0/0.

### Executado — etapa 195 (seis indicadores com consulta pronta)

**Problema:** a etapa 194 só gera `tela`, `voltar`, `busca` e `menu`. Três dos seis indicadores pedidos
(tempo até a primeira ação, repetição de clique, erro por campo) não tinham fonte nenhuma — seriam consultas
sobre tabela vazia.

- `src/lib/telemetriaNavegacao.ts`: dois eventos novos — `acao` (elemento, texto, rota, `repetiu`) e
  `formulario` (fluxo, campo). `registrarAcao` e `registrarErroCampo` com o mesmo envio único.
- `src/hooks/analytics/useTelemetriaAcoes.ts` (novo): montado **uma vez** no `NavigationProvider`. Escuta
  cliques no documento (botão, link, `role=button`, `menuitem`, `tab`), marca repetição do mesmo elemento em
  até 2s e, no `submit`, lê os campos com `aria-invalid="true"` no ciclo seguinte ao evento. Sem usuário
  logado não grava nada.
- `src/features/telemetria/indicadores.ts` (novo): os seis indicadores com a consulta SQL de cada um, janela de
  dias configurável, e `FLUXOS` com os 8 fluxos da etapa 085 (cotação multicanal, importação em massa, coleta,
  conferência de coleta, onboarding, MFA, reset de senha, conciliação) com suas etapas.
- `docs/METRICAS_NAVEGACAO.md` (novo): o que cada indicador responde, como ler, e os limites conhecidos
  (conclusão por última tela, campo sem `aria-invalid`, consultas não executadas contra o banco).
- Testes: `indicadores.test.ts` (5) e `useTelemetriaAcoes.test.tsx` (4) — clique com texto e rota, repetição,
  erro de campo no envio e silêncio sem usuário.

### Executado — etapa 194 (eventos de navegação)

**Problema:** existia telemetria de desempenho (`useTelemetry` → `telemetry_logs`), mas nada media navegação.
O único sinal era `page_view` em `security_events`, que não distingue troca de tela de Voltar, não sabe por qual
controle o Voltar foi acionado, não conta busca nem item de menu. O plano cita `trackEvent`, que não existia em
`src`.

- `src/lib/telemetria.ts` (novo): envio único para `telemetry_logs`, com `requestId`, `device_info` e queda para
  `error_events` quando a tabela principal falha. Saído do hook para a navegação usar o mesmo caminho.
- `src/hooks/analytics/useTelemetry.ts`: passa a chamar `enviarTelemetria` e reexporta `TelemetryLog`/
  `TelemetrySeverity` — nenhum consumidor existente mudou.
- `src/lib/telemetriaNavegacao.ts` (novo): categoria **`navegacao`** com quatro tipos de evento —
  `tela` (rota + rótulo), `voltar` (rota de origem, destino e **origem do controle**), `busca` (termo, número de
  resultados, item escolhido) e `menu` (rota e rótulo do item). Gravação não bloqueia a pintura:
  `registrarEventoNavegacao(...).catch()`.
- `useNavigationHistory.tsx`: emite `tela` na troca de página (ao lado do `page_view` existente, que só sai na
  etapa 196) e `voltar` antes de navegar, nos dois caminhos (provider e instância sem provider).
- `goBack` agora recebe a origem, e os cinco controles de Voltar informam a sua: `Header` (`cabecalho`),
  `PageBackButton` e as telas de erro (`pagina`), `MobileBottomNav` (`barra`), `useTouchGestures` (`gesto`) e
  `useKeyboardShortcuts` (`atalho`).
- `AppSidebar`: itens de seção, gamificação, administração e Configurações emitem `menu`.
  `MobileBottomNav`: os itens fixos e o submenu "Mais" emitem `menu`.
- `GlobalSearch.tsx`: cada resultado aberto emite `busca` com o termo digitado, quantos resultados existiam e a
  rota escolhida.
- `navigationContext.ts`: `goBack: (origem?: OrigemVoltar) => void`.
- Testes: `src/lib/telemetriaNavegacao.test.ts` (5) — destino `telemetry_logs`, categoria, `user_id`, e o
  `metadata` de cada um dos quatro eventos.

### Executado — etapa 193 (idioma coerente: navegação em português)

**Decisão:** a navegação é em português do Brasil. "Nexus" e "Tactical" saem dos **nomes de tela** (o
operador precisa reconhecer a tela pelo nome), mas continuam como identidade visual do HUD decorativo (cabeçalho
de painéis, marca d'água, "Nexus_Pulse" no indicador de saúde) — ali é marca, não rótulo de navegação, e
trocá-los não muda o que o usuário encontra. `language` no tipo de preferência segue `pt-BR`; não existe pacote
de tradução (não há `src/i18n.ts`), então "en-US" não tem para onde ir e a interface é toda PT-BR.

- `src/components/layout/menuSections.ts`: "Config Nexus" → **"Configuração de Frete"** (`/config-frete`);
  "Webhooks Nexus" → **"Webhooks de Integração"** (`/webhooks`). O resto do menu já estava em português.
- `src/components/freight/FreightAudit.tsx:202`: "Últimas Alterações (Audit Trail)" → **"Últimas Alterações"**.
- `src/components/layout/menuIdioma.test.ts` (3): falha se qualquer título de menu voltar a conter
  "Nexus"/"Tactical"/"Trail"/"Settings"/"Overview"; confere o nome de `/config-frete`; e confere que a
  auditoria de frete não voltou a dizer "Audit Trail".

### Executado — etapa 191 (preferências alcançáveis pelo menu do usuário)

Tema, densidade, acessibilidade e gamificação só eram alcançáveis entrando em `Configuracoes` — sair da tela
em que o operador estava para trocar a fonte ou o contraste. Os controles existiam (`PreferencePanel`) e
funcionavam, mas a porta de entrada era uma só.

- `src/components/layout/PainelPreferencias.tsx`: `Sheet` lateral com o `PreferencePanel` carregado por
  `lazy` (o painel só entra no bundle quando alguém abre) e `Suspense` com esqueleto. Rótulo acessível
  "Preferências" e a frase que evita expectativa errada: a escolha vale para este navegador (é a etapa 192 que
  leva a preferência para o banco).
- `src/components/layout/Header.tsx`: item "Preferências" no menu do usuário, ao lado de "Atalhos de teclado",
  e o painel montado no cabeçalho (fora do dropdown, para não desmontar ao fechar o menu).
- `src/components/layout/PainelPreferencias.test.tsx` (4): abre com o rótulo acessível, mostra o conteúdo,
  explica o alcance da preferência, não monta nada quando fechado, e falha se o cabeçalho perder a entrada ou o
  `onOpenChange`.

### Executado — etapa 190 (densidade vale no menu, na barra inferior e no cabeçalho)

A escolha Compacta/Confortável só chegava às tabelas (`--table-padding`, `--density-font-size`) e ao padding
dos cartões (`--ui-padding` em `.p-4`/`.md:p-6`). O menu lateral, a barra inferior do celular e o cabeçalho
tinham espaçamento fixo: com o menu compacto, um operador de tela pequena continuava vendo os mesmos itens por
rolagem, e o cabeçalho gastava a mesma largura independente da preferência.

- `src/features/preferences/densityTokens.ts`: dois tokens novos por densidade — `--density-nav-item-padding`
  (vertical dos itens de navegação: 0,25 / 0,5 / 0,75 rem) e `--density-shell-padding-x` (horizontal do shell:
  0,75 / 1 / 1,5 rem). Os itens largos (menu principal, "Retomar tour") derivam `1,5×` do token; os estreitos
  (gamificação, administração) derivam `0,75×` do padding horizontal.
- `src/components/layout/AppSidebar.tsx`: os 7 itens de navegação passaram a ler os dois tokens; o valor padrão
  (`0,5 rem` vertical, `1 rem` horizontal) reproduz exatamente as classes anteriores, então ninguém vê mudança
  sem escolher densidade.
- `src/components/layout/Header.tsx`: `px-4 sm:px-10` virou `var(--density-shell-padding-x)` com `2,5×` no
  desktop — padrão = 1 rem / 2,5 rem, idêntico ao anterior.
- `src/components/layout/MobileBottomNav.tsx`: os quatro itens deixaram de ter `py-2` fixo; a altura mínima de
  toque (`min-h-16`, 64 px) foi mantida de propósito para não encolher a área do dedo.
- `src/features/preferences/densidadeShell.test.ts` (6): padrão preserva os valores antigos, as três densidades
  produzem espaçamentos distintos, as variáveis são escritas junto das de tabela, e os três arquivos de layout
  consomem os tokens (o teste falha se alguém voltar a fixar `px-4 py-3`/`px-3 py-2`/`py-2 px-1`).

### Executado — etapa 189 (movimento reduzido vale no shell)

A etapa 119 zerou `animation` e `transition` no CSS, mas o shell anima em **JavaScript**: a barra inferior
usa mola de escala e deslocamento (`motion.div` com `transition={{ type: "spring" }}`), o botao flutuante usa
`whileHover`/`whileTap`, e a trilha e o cabecalho usam `motion.nav`/`motion.div` com deslocamento. Nada disso e
CSS, entao `data-reduce-motion` nao alcancava — quem pedia menos movimento continuava vendo mola, escala e
deslocamento. A transicao de tela (`PageTransition`) e o menu do celular (`Sheet`) ja respeitavam (etapas 118
e 163, animacao so de opacidade).

- `src/components/accessibility/MotionSeguro.tsx`: envolve a aplicacao em `MotionConfig` com
  `reducedMotion="always"` quando a opcao esta ligada (desliga transform e layout, mantem o desvanecer) e
  `"user"` quando esta liberada, para a preferencia do sistema operacional continuar valendo.
- `src/components/LazyProviders.tsx`: `MotionSeguro` montado logo dentro de `ReducedMotionProvider`, acima de
  `AppRoutes` — cobre troca de tela, menu lateral, barra inferior, botao flutuante, trilha, cabecalho e
  qualquer pagina.
- `src/components/accessibility/MotionSeguro.test.tsx` (4): renderiza com a opcao desligada e ligada (conteudo
  aparece, `data-reduce-motion` fica `true`/`false`), confere que o provedor monta o controle e que ele usa
  `"always"`/`"user"`, e que o CSS continua desligando o brilho (`animate-shimmer`) e a transicao da barra de
  carregamento (`#nprogress .bar`).
- Suite: 327 arquivos / 2426 testes verdes.

### Executado — etapa 188 (alto contraste vale no shell)

O alto contraste trocava so `--background`, `--foreground`, `--border` e `--muted-foreground`. Menu lateral, trilha e barra inferior usam tokens proprios (`--sidebar-*` e `--nav-foreground`), que **nao eram revisitados**: no tema claro, a legenda da barra inferior e a trilha ficavam em **2,0:1** (cinza de 72% de luminosidade do tema escuro sobre fundo claro); no alto contraste, a divisoria do menu ficava em **1,5:1** e o item ativo pintava texto claro sobre um realce de 15% de luminosidade, que fica abaixo do fundo do app.

- `src/index.css`: o tema claro passou a ter `--nav-foreground: 215 25% 30%` (8,7:1), e os dois temas de alto contraste revisitam a navegacao inteira — `--nav-foreground`, `--sidebar-background`, `--sidebar-foreground`, `--sidebar-border`, `--sidebar-accent` e `--sidebar-accent-foreground` — em preto e branco puros.
- `src/lib/altoContraste.css.test.ts` (20): le os tokens do proprio `index.css`, converte HSL para luminancia relativa e exige **7:1** para texto e **3:1** para divisoria nos quatro temas (escuro, claro, alto contraste escuro, alto contraste claro). Tambem falha se o tema claro ou os de alto contraste deixarem de definir a cor da navegacao, ou se a barra inferior e a trilha deixarem de ler `--nav-foreground`.
- Resultado medido: legenda da barra/trilha 9,57:1 (escuro), 8,7:1 (claro), 21:1 / 17,7:1 (alto contraste escuro/claro); texto do menu 18,9:1; item ativo 14,8:1; divisoria 21:1.

### Executado — etapa 187 (tamanho de fonte vale no shell)

`useUserPreferences` gravava `--font-scale` (0,9 / 1 / 1,15 / 1,3) desde a criacao do painel e **nenhuma regra lia a variavel**: escolher Pequena, Grande ou XGrande nao mudava um pixel.

- `src/index.css`: o tamanho base do documento passou a ser `calc(100% * var(--font-scale))` — 100% do padrao do navegador, nao 16px fixo. Como o shell (menu lateral, trilha, barra inferior, cabecalho) e o resto da UI usam `rem` via Tailwind, o texto cresce junto com os espacos e nada corta; na opcao Media (1) nada muda.
- `src/lib/escalaFonte.css.test.ts` (3): a regra existe e usa a variavel, as quatro opcoes tem escala propria no hook e a escala e gravada no elemento raiz.

### Executado — etapa 186 (testes de link direto nas dez telas)

Dez telas que ja guardam o estado no endereco: **Envios, Coletas, Clientes, Fornecedores, Transportadoras, Ocorrencias, Central de Rastreamento, Dashboard de Cotacoes, Dashboard de Custos e Gestao Melhor Envio**. Cada uma prova tres coisas: link colado abre no mesmo estado, remontar a tela (atualizar) mantem, e Voltar/Avancar andam pelo mesmo estado.

- `src/test/linkDiretoTelas.test.tsx`: uma sonda usa exatamente os hooks das telas (`useFiltersNaUrl`, `usePaginacaoNaUrl`, `useOrdenacaoNaUrl`, `useTabNaUrl`, `usePeriodoNaUrl`) e cada caso declara os valores esperados do proprio link; a conferencia de fonte quebra se a tela deixar de ler a URL (o caso cita o arquivo e os hooks). 20 testes verdes (10 casos x 2).
- **Achado e correcao**: o Voltar do navegador mudava a URL mas **nao** a lista — `useFilters` lia `inicial` (vindo da URL) so no primeiro render, entao o filtro continuava aplicado. O estado efetivo passou a ser derivado: os valores de `inicial` mandam tambem depois do primeiro render. Quem nao usa URL recebe `SEM_INICIAL` (identidade estavel), entao a filtragem continua memoizada como antes; `useFiltersNaUrl` memoiza o objeto `inicial` pela mesma razao.
- `useTabNaUrl` e `usePaginacaoNaUrl` ja derivavam da URL: os casos de aba e pagina passavam no Voltar/Avancar.
- Suite: 324 arquivos / 2399 testes verdes.

### Executado — etapa 185 (copiar link desta visao)

O estado da tela ja vive na URL desde as etapas 171-176 (filtro, busca, pagina, ordenacao, aba, periodo), mas nao havia como entrega-lo a outra pessoa: a operacao combinava a visao pela descricao ("filtra em transito, pagina 3").

- `src/hooks/common/useCopiarLinkDaVisao.ts`: `montarLinkDaVisao(origem, caminhoComBusca)` (origem sem barra duplicada, caminho sempre com barra inicial) e `useCopiarLinkDaVisao()` — copia `origin + pathname + search`, mostra "Link copiado / Abre esta visao com os filtros aplicados" e, se o navegador negar a area de transferencia (iframe, navegador antigo), mostra o link no proprio aviso em vez de falhar em silencio.
- `src/components/common/BotaoCopiarLink.tsx`: botao reutilizavel com `aria-label` "Copiar link desta visao", icone de link e confirmacao de check por 2 s. Exportado no barrel de `components/common`.
- `PageHeader` passa a mostra-lo **sempre** ao lado de `actions`/`children` (antes o bloco so aparecia quando havia acoes), e o `Header` global mostra o mesmo botao — assim todas as rotas tem o recurso, nao so as que usam `PageHeader`.
- Testes: `useCopiarLinkDaVisao.test.ts` (5) — URL com `status`, `page` e `sort` vai inteira; falha de clipboard devolve `null`, nao marca "copiado" e mostra o link no aviso; `BotaoCopiarLink.test.tsx` (1) — rotulo acessivel e clique dispara a copia. Suite: 323 arquivos / 2379 testes verdes.

### Executado — etapa 184 (enderecos legiveis)

Cinco telas de administracao tinham endereco em ingles no meio de um sistema em portugues: quem via o link nao sabia o que a tela fazia.

| Antes                 | Agora                     | Rotulo                |
| --------------------- | ------------------------- | --------------------- |
| `/audit-trail`        | `/auditoria`              | Auditoria             |
| `/admin/db-health`    | `/admin/saude-banco`      | Saude do Banco        |
| `/admin/quality-gate` | `/admin/portao-qualidade` | Portao de Qualidade   |
| `/api-docs`           | `/documentacao-api`       | Documentacao API      |
| `/rate-limit`         | `/limite-requisicoes`     | Limite de Requisicoes |

- Todas as referencias acompanharam: rota (`App.tsx`), menu (`menuSections.ts`), breadcrumb (`Breadcrumbs.tsx`), busca de telas (`registroDeTelas.ts`), secao e historico (`routeSections.ts`, `useNavigationHistory.tsx`), acao rapida do painel (`QuickActions.tsx`) e o atalho do alerta de regressao (`useDbRegressionAlerts.ts`).
- O endereco antigo continua funcionando: as cinco rotas antigas entraram no mapa de `src/lib/redirecionamentos.ts` (etapa 183) e tem `<Navigate replace>` proprio. `/auditoria`, que antes era legado de `/audit-trail`, virou a rota real.

### Executado — etapa 183 (redirecionamentos antigos)

Link antigo (e-mail de notificacao, favorito, documento) caia no 404: as telas mudaram de nome ao longo do projeto e nada apontava do endereco velho para o novo.

- Novo `src/lib/redirecionamentos.ts`: 13 enderecos descontinuados mapeados (`/dashboard`, `/home`, `/visao-geral` -> `/`; `/tracking`, `/rastreio` -> `/central-rastreamento`; `/cotacoes` -> `/dashboard-cotacoes`; `/auditoria` -> `/audit-trail`; `/usuarios` -> `/gerenciamento-usuarios`; `/relatorios-pdf` -> `/relatorio-pdf`; e os detalhes no singular `/envio/:id`, `/coleta/:id`, `/ocorrencia/:id`, `/entrega/:id`).
- Rotas registradas em `src/App.tsx` com `<Navigate replace>` — nao sujam o historico — e `RedirecionarAntigo` para as que carregam `:id`, repassando o parametro.
- 5 testes: parametro repassado, destino fixo, enderecos internos, sem repeticao, `/dashboard` caindo no inicio.
- Contrato `tests/contracts/redirecionamentos-rotas.spec.ts` (2026-12-12, 3 casos) le `src/App.tsx` e recusa o mapa se um endereco antigo nao tiver `<Route>`: rotas sem `:param` precisam de `to="..."` e as com parametro de `para="..."`. Sem isso, renomear uma tela apagava o redirecionamento em silencio.

### Executado — etapa 182 (404 que ajuda)

A tela de 404 tinha so "Ir para o Início" e "Voltar" — beco sem saida para quem chegava por link velho e sabia o nome da tela ("clientes", "cotacoes"), nao o endereco.

- Novo `src/lib/destinos404.ts`: 13 telas com rotulo, caminho e apelidos (`rastreio`, `orcamento`, `pickup`), busca sem acento e sem caixa; sem termo devolve as 6 mais usadas. 5 testes.
- `NotFound.tsx`: campo de busca rotulado (acessivel), resultados em botoes que navegam, mensagem util quando nada casa ("Tente clientes, coletas ou custos").
- 4 testes de tela: mais usadas, filtro por apelido, navegacao ao clicar e termo sem correspondencia.

### Executado — etapa 181 (uma tarefa por aba sem conflito)

`transportadoras`, `coletas` e `entregas` ja tinham travamento otimista por coluna `version` (ficha 01-05). `clientes` e `fornecedores` nao tem essa coluna — a versao vem de `updated_at`, estampado pelo gatilho a cada escrita — e o formulario reescrevia o cadastro inteiro sem conferir nada: duas abas no mesmo cliente (ou operador e colega) e o ultimo a salvar apagava o trabalho do primeiro sem aviso.

- Novo `versaoMudou(versaoCarregada, versaoAtual)` em `src/lib/conflitoVersao.ts` + 4 testes. `updated_at` nulo dos dois lados nao vira conflito (linha anterior ao gatilho).
- `Clientes.tsx` e `Fornecedores.tsx`: antes do `update`, releem o `updated_at` da linha; se mudou, nao grava — abre a confirmacao "Este cadastro mudou em outra aba" com **Salvar mesmo assim** (grava com `sobrescrever: true`) e **Descartar minhas mudancas** (recarrega a lista e fecha o formulario). A decisao fica com a pessoa; nada e sobrescrito em silencio.

### Executado — etapa 180 (dados frescos ao voltar para a aba)

`refetchOnWindowFocus` esta desligado de proposito no `queryClient` (`src/App.tsx`) — recarregar a cada troca de janela piscava a tela e multiplicava requests. O efeito colateral era dado velho ao voltar depois de um tempo fora.

- Novo `src/hooks/data/useRevalidarAoVoltarParaAba.ts`: escuta `visibilitychange` e, ao voltar para a aba depois de pelo menos 30s oculto (`MINIMO_OCULTO_MS`), chama `queryClient.refetchQueries({ type: "active", stale: true })`. So o que esta na tela e ja venceu o prazo e recarregado; trocar de aba por 2s nao dispara nada.
- Montado em `AppRoutes()`, junto de `useGlobalShortcuts()` e `useAnunciarRota()`.
- `useAuditLogs` ja tinha `refetchOnWindowFocus: true` proprio e continua igual.
- 4 testes: volta apos tempo oculto, troca rapida, aba visivel o tempo todo e desmontagem sem listener orfao.

### Executado — etapa 179 (sessão sincronizada entre abas)

- O `BroadcastChannel` do `@supabase/auth-js` (2.119: listener em
  `GoTrueClient.js:277-291`, envio em `:4420-4422`) já avisa as outras abas e o
  `onAuthStateChange` do `useAuth` limpa `user`/`session`/`profile`/`roles` —
  esse caminho ficou como está.
- O que faltava era o caminho sem `BroadcastChannel` (navegador antigo/contexto
  sem suporte): ali a aba esquecida continuava logada. Novo
  `useSessaoEntreAbas(aoSair, ativa)` escuta o evento `storage` da chave da
  sessão e, quando outra aba a apaga (`newValue === null`), limpa o estado
  local. Renovação (valor novo) e chaves de outros apps não derrubam nada.
- A chave da sessão virou um valor só (`src/lib/chaveSessao.ts`), usado tanto
  pela leitura em cache do `useAuth` quanto pela sincronização — antes a conta
  `sb-<ref>-auth-token` estava escrita à mão dentro do hook.

### Executado — etapa 178 (sessão expirada retoma)

- Expirar levava direto ao login sem explicação: `useSessionTimeout` chamava
  `signOut()` no minuto zero e o diálogo só existia para o aviso prévio. Agora
  a saída guarda a tela atual **com os filtros** (`rememberCurrentRoute`) e a
  expiração deixa uma marca de sessão.
- O login consome essa marca uma vez e avisa "Sessão expirada — entre de novo
  que voltamos para a tela onde você estava", em vez de reaparecer mudo.
- Continua valendo o caminho da etapa 177: quem foi para o login por falta de
  sessão entra e cai na mesma tela, com os mesmos parâmetros.
- O aviso prévio (5 minutos) e o "Continuar conectado" seguem como estavam; o
  "Sair" do diálogo também guarda a tela, então reentrar devolve a pessoa ao
  ponto em que ela parou.

### Executado — etapa 177 (login devolve ao destino)

- O `ProtectedRoute` já guardava a rota pretendida, mas **ninguém lia antes do
  fim desta etapa**: o `Auth` consumia o destino duas vezes (no efeito que
  reage à sessão e no fim do `handleLogin`) e a rede de segurança do login
  mandava sempre para "/". Na prática o link recebido por e-mail abria a tela
  inicial.
- Novo `useDestinoPosLogin()`: lê o destino guardado uma vez por montagem da
  tela de login e devolve o mesmo valor em todas as chamadas. Os três caminhos
  de navegação do `Auth` (efeito, login e rede de segurança) passam a
  concordar, então o destino sobrevive ao segundo `navigate`.
- O destino continua sendo consumido do `sessionStorage` (uma vez) e a
  validação existente barra `/` e `/auth`: recarregar a tela de login não
  reaproveita destino velho.

### Executado — etapa 176 (período no endereço)

- Utilitário `usePeriodoNaUrl(padrao)`: grava `?de=&ate=` no formato
  `AAAA-MM-DD` (a data do link, sem fuso), aceita `de` sozinho como um dia e,
  com valor inválido, volta ao padrão em vez de deixar o painel vazio; período
  igual ao padrão sai do endereço. As duas datas são gravadas numa escrita só —
  duas chamadas no mesmo clique apagariam uma à outra.
- Aplicado nos três painéis com período fixo: painel inicial (7 dias), painel
  SLA (30 dias) e dashboard de custos (90 dias). O seletor continua o mesmo;
  mudou só a origem do estado — o período escolhido agora viaja no link e o
  Voltar desfaz a troca.
- `Analytics` ficou de fora de propósito: ali o período vazio (`undefined`) é um
  estado válido da consulta ("sem filtro"), não o padrão — levá-lo ao endereço
  exigiria um parâmetro sentinela que muda a semântica da tela.

### Executado — etapa 175 (abas no endereço)

- Utilitário `useTabNaUrl(abas, padrao, chave = "tab")`: só aceita aba
  conhecida — link editado à mão cai na aba padrão em vez de abrir uma tela
  vazia — e remove o parâmetro quando a aba é a padrão.
- As abas das 7 telas controladas foram para `?tab=`: Dashboard de Cotações
  (ativas/pendentes/respondidas/todas), Loja de Recompensas (categorias +
  histórico), Inteligência de Frete, Gestão Rodonaves, Rastreamento em Tempo
  Real, Conquistas e Gestão Melhor Envio (as 8 abas, inclusive os atalhos
  Alt+1 a Alt+8).
- `Configuracoes` deixou de validar o `?tab=` à mão (bloco duplicado removido)
  e passou a usar o utilitário. Ali a URL continua só como entrada: a troca de
  aba não reescreve o endereço porque o painel remonta por `key` e isso
  apagaria o que o usuário digitou em preferências/integrações.
- A aba de entrar/cadastrar (`AuthFormPanel`) ficou de fora de propósito: o
  endereço de autenticação não deve carregar estado de tela.

### Executado — etapa 174 (página e ordenação no endereço)

- `usePagination` e `useSorting` ganharam um **modo controlado** opcional
  (`page`/`onPageChange`, `pageSize`/`onPageSizeChange`, `sort`/`onSortChange`).
  Sem essas opções o comportamento antigo (estado interno) continua idêntico —
  nenhum consumidor fora do escopo mudou.
- Dois hooks novos, com a mesma superfície dos originais:
  - `usePaginacaoNaUrl` grava `?pagina` e `?tamanho`; valor igual ao padrão sai
    do endereço; trocar o tamanho grava tamanho e volta para a página 1 numa
    **única** escrita (duas escritas no mesmo clique se desfazem, etapa 171).
  - `useOrdenacaoNaUrl` grava `?ordem=campo:asc`; chave inexistente nas linhas
    (link editado à mão) é ignorada e a lista volta ao padrão.
- Aplicados nas 13 telas de listagem: Envios, Coletas, Clientes,
  Fornecedores, Transportadoras, Ocorrências, Fretes Internos,
  Alertas de Custo, Ranking, Loja de Recompensas, Central de Rastreamento,
  Gestão de Box e Conquistas. Voltar do navegador desfaz a troca de página e
  de ordenação; o link colado abre na mesma página e na mesma ordem.
- Ficaram de fora os painéis internos (trilha de auditoria, gestão de fretes,
  Melhor Envio): não são destino de link — a URL é a da tela que os hospeda.
- `src/pages/LojaRecompensas.test.tsx` passou a renderizar dentro de
  `MemoryRouter`: a página agora lê a URL, e o teste montava a tela sem router.

### Executado — etapa 173 (filtros no endereço — lote 3)

- **Central de Rastreamento**: busca (`q`, digitada e por scanner) e aba de
  status (`status`) moram no endereço. `useUnifiedTracking` ganhou a opção
  `inicial`, aplicada no primeiro render; os dois setters locais gravam no
  hook e na URL. Valor de `status` fora das abas conhecidas (link editado à
  mão) cai em `all` em vez de deixar a tela vazia.
- **Dashboard de Cotações**: o filtro de canal (`canal`) vai para o endereço.
  A aba da tela (`tab`) é assunto da etapa 175.
- **Conciliação Financeira**: o filtro de situação (`status`) vai para o
  endereço.
- **Painel OTIF** não tem filtro próprio — nada a migrar, conferido no código.

### Executado — etapa 172 (filtros no endereço — lote 2)

- **Clientes**, **Fornecedores** e **Transportadoras** passaram a usar
  `useFiltersNaUrl` no lugar de `useFilters`: busca (`q`) e status (`status`)
  moram no endereço, o link colado abre a lista filtrada e "Limpar" devolve o
  endereço puro. Nenhuma mudança de comportamento fora disso — a barra de
  filtros, a contagem e o estado vazio continuam os mesmos.
- Os filtros de seleção próprios de cada tela (`setFilter`) continuam locais;
  eles entram no lote seguinte.

### Executado — etapa 171 (filtros no endereço — lote 1)

- `src/hooks/common/useFiltersNaUrl.ts` (novo): mesma superfície de
  `useFilters` (`setSearch`, `setStatus`, `clearFilters`, `filteredData`…), mas
  busca (`q`, grava com `replace`) e status (`status`, `push`) moram na URL. O
  link colado abre a lista já filtrada; "Limpar" volta ao endereço puro.
- `useFilters` ganhou o terceiro parâmetro opcional `inicial`, para o estado da
  URL ser o ponto de partida (chamadas antigas não mudam).
- Aplicado em **Envios**, **Coletas** (o "Limpar filtros" do estado vazio usa
  `clearFilters`, não duas chamadas soltas) e **Ocorrências** (o filtro próprio
  de período continua local, conforme a etapa 169).
- **Achado e correção no `useUrlState` da etapa 170**: duas gravações no mesmo
  clique partiam do mesmo snapshot de `searchParams` e a segunda desfazia a
  primeira — por isso a gravação passou a usar a forma funcional de
  `setSearchParams`, e o "limpar" do lote grava com uma única chamada.
- `useFiltersNaUrl.test.tsx`: 3 casos — grava status e busca no endereço e
  filtra, link com filtro abre filtrado, limpar volta ao endereço sem filtro.
  `useFilters.test.ts` (9) e `useUrlState.test.tsx` (5) continuam verdes;
  `src/hooks/common` inteiro: 159 testes.

### Executado — etapa 170 (ferramenta de estado na URL)

- `src/hooks/common/useUrlState.ts` (novo): `useUrlState(chave, padrao, { modo })`
  devolve `[valor, definir]`. Le o parametro com o padrao quando ele falta,
  grava sem recarregar a tela e preserva os outros parametros. Valor igual ao
  padrao sai da URL; `modo: "replace"` troca o registro do historico em vez de
  empilhar (busca digitada), e o padrao `push` cria um registro por mudanca.
- Exportado no barril `src/hooks/index.ts`.
- `useUrlState.test.tsx`: 5 casos — padrao sem sujar o endereco, nao derruba os
  outros parametros, limpar volta ao padrao, link colado abre com o valor da
  URL e `PUSH`/`REPLACE` aparecem no tipo de navegacao.

### Executado — etapa 169 (regra do que vai para o endereço)

Regra única que os lotes 170–186 seguem. O critério é um só: **se colar o
endereço em outra sessão reconstrói a mesma tela, o estado vai para a URL**.

**Vai para o endereço**

| Estado                                                            | Parâmetro                                                                        | Como grava                                          |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------- |
| Busca confirmada de uma listagem                                  | `q`                                                                              | `replace` a cada tecla, `push` ao confirmar (Enter) |
| Filtro de seleção (status, cliente, transportadora, tipo, origem) | nome curto da coluna em português: `status`, `cliente`, `transportadora`, `tipo` | `push`                                              |
| Página                                                            | `pagina`                                                                         | `push`                                              |
| Ordenação                                                         | `ordem`, no formato `campo:asc\|desc`                                            | `push`                                              |
| Aba ativa                                                         | `tab`                                                                            | `push`                                              |
| Registro ou diálogo aberto                                        | o nome do registro: `entrega`, `coleta`, `cliente`, `novo-cliente`               | `push` ao abrir, `replace` ao fechar                |
| Período de painel                                                 | `de` e `ate` (ISO `AAAA-MM-DD`)                                                  | `push`                                              |

**Não vai para o endereço**

- Rascunho de formulário e qualquer texto digitado antes da confirmação da
  busca: o Voltar não pode devolver um formulário pela metade.
- Linhas marcadas para ação em massa (`useSelection`) e o resultado de
  operações — são estado de uma sessão de trabalho, não da tela.
- Carregando, erro, toasts, foco e rolagem: transitórios.
- Dado pessoal (nome de titular, telefone, e-mail, documento). A URL circula em
  histórico, log de servidor e link compartilhado; o filtro vai pelo
  identificador (`cliente=<uuid>`), nunca pelo nome.

**Higiene**

- Valor igual ao padrão não aparece na URL: sem filtro, o endereço é o caminho
  puro (`/coletas`, não `/coletas?status=todos`).
- Nome de parâmetro em português, curto e estável; nunca o nome da coluna do
  banco.
- Parâmetro desconhecido ou inválido é ignorado e a tela abre no padrão — link
  antigo não vira erro.
- Um registro por mudança relevante: digitar na busca não enche o histórico.

### Executado — etapa 168 (testes automáticos de viewport)

- `tests/e2e/viewports.spec.ts` (novo), em `chromium`, `firefox`, `webkit` e
  `mobile-chrome`:
  - tela de login a 360/768/1280px: formulário visível e **nenhuma rolagem
    lateral** (`scrollWidth <= clientWidth + 1`);
  - app autenticado a 360/768/1280px: sem Error Boundary, sem rolagem lateral;
    abaixo de 768px o menu lateral está oculto, a barra inferior
    (`role=navigation`, "Mobile navigation") visível e o primeiro botão dela
    (Voltar/Início) alcançável; a partir de 768px o inverso.
- Verificado localmente o grupo da tela de login: **3 testes verdes** em 360,
  768 e 1280px (dev server com `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY`
  de placeholder, só para o layout renderizar). O grupo autenticado exige
  `E2E_EMAIL`/`E2E_PASSWORD` (ou os secrets da CI) e **não foi executado aqui** —
  o `.env.local` desta máquina não tem configuração do Supabase, e os specs
  autenticados que já existiam (`dashboard.spec.ts`) também não rodam sem ela.

### Executado — etapa 167 (roteiro de teste em aparelho real)

- `docs/ROTEIRO_TESTE_APARELHO_REAL.md` (novo): roteiro dos cinco fluxos de
  campo (coleta, conferência/box, rastreio, ocorrência, cotação) em celular e
  tablet, iOS e Android, com preparação de dado, passos e resultado esperado,
  bloco específico de tablet (modo ícone, sem coluna de prioridade 2) e tabela
  de achados com gravidade e etapa aberta.
- **Não executado**: não há aparelho físico nesta sessão. O roteiro registra
  isso no topo e a execução depende de quem tem o aparelho; cada achado vira
  etapa de correção.

### Executado — etapa 166 (leitura de QR sem sair do fluxo)

- `src/components/common/FilterBar.tsx`: nova prop `acoes` — um slot no canto
  direito do campo de busca (o input ganha `pr-28` e o "limpar busca" anda para
  a esquerda quando o slot existe).
- Leitura ligada nas telas de campo, sempre em diálogo sobre a tela atual e
  devolvendo o código ao próprio contexto:
  - `Coletas`: o código lido vira a busca e, se bater com uma coleta, a ficha
    dela abre por cima (`setSelectedPickup`), sem trocar de rota.
  - `Ocorrencias`: o código cai direto na busca da lista.
  - `CentralRastreamento`: o código cai no termo de busca do rastreio.
  - `GestaoBox` (conferência): o código lido aloca na hora no box livre —
    `alocarCodigo` foi extraído do `handleScan` para servir ao campo digitado e
    à câmera.
- `Envios` já tinha o `ScannerButton`; segue abrindo a ficha do envio pelo link
  direto (`/envios/:id`), que é o mesmo contexto da lista.
- Verificado: `tsc` limpo, `lint:budget` 0/0/0, `eslint` sem avisos nos 5
  arquivos tocados, 125 testes verdes em `components/common` + páginas.

### Executado — etapa 165 (tablet com layout próprio)

- `src/components/layout/AppSidebar.tsx`: entre 769px e 1024px a barra entra em
  modo ícone por padrão (`collapsed = preferência salva || isTablet`); a
  preferência continua valendo no desktop e o botão recolher/expandir fica
  oculto no tablet, onde não teria efeito.
- `src/components/common/ResponsiveTable.tsx`: no tablet a tabela perde as
  colunas de prioridade 2 (`hidden lg:table-cell`), em vez de herdar o desktop
  inteiro; celular segue em cartões e desktop mostra tudo.
- Teste: `ResponsiveTable.test.tsx` ganhou os casos de tablet (coluna de
  prioridade 2 escondida) e desktop (todas visíveis).
- Verificado: `tsc` limpo, `lint:budget` 0/0/0, 520 testes em
  `components/common` + `components/layout` + `hooks` verdes.

### Executado — etapa 158 (barra inferior sem cobrir conteúdo)

- `src/index.css`: utilitário `.acima-barra-celular` — no celular joga o
  elemento flutuante para `4rem + env(safe-area-inset-bottom) + 1rem`, ou seja
  acima da barra inferior; no desktop o valor próprio da classe volta a valer.
- `src/components/layout/MainLayout.tsx`: padding inferior do `<main>` virou
  `pb-[calc(6rem+env(safe-area-inset-bottom))]` (antes `pb-24` fixo, que ficava
  menor que a barra nos aparelhos com área segura).
- Aplicado o utilitário nos flutuantes que ficavam atrás da barra:
  `MobileQuickActions` (era `bottom-[90px]` fixo), `OnboardingChecklist` (2
  estados), `InstallPrompt`, `BrowserNotificationPrompt`, `AIAssistant` e
  `ScrollToTop`.
- Verificado: `tsc` limpo, `lint:budget` 0/0/0, 89 testes em
  `components/layout` + `components/common` + `components/onboarding` verdes.

### Executado — etapa 164 (puxar para atualizar)

- `src/hooks/ui/usePuxarParaAtualizar.ts` (novo): só em `(pointer: coarse)`, só
  quando `#main-content` e `window` estão no topo, ignora `[data-no-swipe]`;
  devolve `{ distancia, atualizando }` e fecha `atualizando` no `finally` da
  promessa. A distância vive também em `useRef` para o `touchend` não ler valor
  velho quando a lista re-renderiza no meio do gesto.
- `src/components/common/ResponsiveTable.tsx`: prop `onRecarregar?`; no celular
  um indicador `role="status" aria-live="polite"` mostra a seta que gira a
  partir de 40px e "Atualizando…" durante a recarga; a lista ganha
  `aria-busy` enquanto atualiza.
- Telas ligadas (todas já tinham `refetch`): `CentralRastreamento`,
  `DashboardCotacoes`, `PainelOTIF`, `ExportacaoDados`, `Lixeira`.
- Teste: `ResponsiveTable.test.tsx` cobre o gesto no celular (chama a recarga e
  mostra o estado) e a ausência do gesto no desktop.
- Verificado: `tsc` limpo, `lint:budget` 0/0/0, `src/components/common` +
  `src/hooks/ui` + `src/pages` = 177 testes verdes.

### Executado — etapa 163 (gesto para abrir o menu)

- `src/components/layout/MenuLateralCelular.tsx` (novo): o menu lateral completo (mesma arvore do `AppSidebar`) num `Sheet` pela esquerda, com titulo acessivel; no celular ele nao existia — so a barra inferior. Teste `MenuLateralCelular.test.tsx` (2 casos: fechado nao renderiza, aberto expoe o titulo).
- `src/hooks/ui/useGestoBordaEsquerda.ts` (novo): deslizar da borda esquerda (inicio nos primeiros 24px, 60px para a direita, desvio vertical maximo 50px) abre o menu; ignora elementos com `data-no-swipe` (mapas) — o mesmo mecanismo do gesto de voltar. Teste com 3 casos.
- `src/components/layout/MainLayout.tsx`: estado `menuCelularAberto`, hook do gesto e o `MenuLateralCelular` montado — abre com a mesma animacao do Sheet usada pelo Assistente IA.
- `npx tsc --noEmit` limpo; `npm run lint:budget` 0/0/0; `npx vitest run src/hooks/ui src/components/layout` = 24 testes verdes.

### Executado — etapa 161/162 (mapa utilizavel e gesto nativo respeitado)

- `src/components/common/MapaUtilizavel.tsx` (novo): envolve um mapa com `data-no-swipe` (o gesto de voltar do `useTouchGestures` deixa de disparar quando o usuario arrasta o mapa para a direita) e, depois que o MapLibre sobe, desliga `dragPan` de um dedo com `touchZoomRotate` ligado — um dedo rola a pagina, dois dedos movem o mapa, e os controles de zoom continuam.
- `src/lib/gestosDoMapa.ts` + teste (2 casos): regra dos gestos em funcao pura, sem depender do MapLibre.
- `src/pages/RastreamentoMotorista.tsx`: o mapa tinha `min-h-[500px]` fixo e prendia o dedo no celular; agora tem altura propria de `60vh` (minimo 320px, maximo 520px) e o layout de desktop (`lg:min-h-[500px]`) fica igual ao de antes.
- `src/components/dashboard/LogisticsMapWidget.tsx`: mesmo wrapper e `min-h-[280px]`, para o mapa do painel nunca colapsar quando o cartao e estreito.
- O gesto de voltar da etapa 028 ja respeitava `data-no-swipe`; nenhum elemento usava o atributo antes desta etapa.
- `npx tsc --noEmit` limpo; `npm run lint:budget` 0/0/0; `npx vitest run src/lib src/components/dashboard src/pages` = 616 testes verdes.

#### Correcao da etapa 161 (2026-12-12) — o desligamento do arrasto nunca funcionou

O item anterior dizia "depois que o MapLibre sobe, desliga `dragPan`". Ao recuperar o codigo encontramos a causa de o celular continuar prendendo o dedo: o `MapaUtilizavel` procurava a instancia do mapa em `container.__map`, propriedade que o MapLibre **nao expoe** (grep em todo o `src/` so achava a propria leitura). A instrucao caia em `undefined` em silencio, entao `dragPan` de um dedo seguia ligado desde a etapa original.

- `src/components/map/MapboxMap.tsx`: o unico componente que cria a instancia do mapa passou a decidir o gesto na criacao — `cooperativeGestures: !gestos.dragPan` (dois dedos movem, um dedo rola; Ctrl+arrastar no desktop), modo toque detectado por `matchMedia("(pointer: coarse)")` e sobreponivel pela prop `gestosCooperativos`; aviso fixo "Use dois dedos para mover o mapa" enquanto o modo estiver ativo.
- `src/components/common/MapaUtilizavel.tsx`: virou wrapper puro (`data-no-swipe` + `ref`), sem `useState`/`useEffect` e sem tocar em handler do MapLibre.
- Novo contrato `tests/contracts/mapa-gestos-toque.spec.ts` (4 casos): garante a opcao na criacao do mapa, a regra pura ligada, o aviso presente, o `data-no-swipe` e que o wrapper nao volta a mexer no mapa por conta propria.
- `npx tsc --noEmit` limpo; `npx vitest run src/components/dashboard src/components/map tests/contracts/mapa-gestos-toque.spec.ts` = 87 + 4 testes verdes.

### Executado — etapa 160 (formulario longo no celular)

- `src/components/ui/dialog.tsx` (`DialogFooter`): o rodape ja era fixo (etapa 080); agora respeita `env(safe-area-inset-bottom)` no celular (nao fica sob a barra de gestos) e os botoes ocupam a largura toda abaixo de `sm`, sem encostar no teclado aberto.
- `src/hooks/common/useFocoPrimeiraFalha.ts` (novo): rola ate o primeiro campo invalido (`aria-invalid` ou `data-campo-invalido`) e poe o foco nele, com `scrollIntoView` + `focus({ preventScroll: true })`. Teste `useFocoPrimeiraFalha.test.tsx` (2 casos).
- `src/pages/ClientesForm.tsx`: Razao Social e Endereco (obrigatorios, marcados com `*`) ganharam `aria-invalid` e `data-campo-invalido`; `Label` passou a apontar para o campo (`htmlFor`/`id`).
- `src/pages/Clientes.tsx`: o botao Salvar ficava simplesmente desabilitado quando Razao Social ou Endereco estavam vazios — no celular o usuario nao descobria o motivo. Agora ele fica clicavel, rola ate o campo e mostra o erro no campo; desabilita so durante o envio.
- `npx tsc --noEmit` limpo; `npm run lint:budget` 0/0/0; `npx vitest run src/pages src/hooks src/components/common` = 584 testes verdes.

### Executado — etapa 159 (acoes rapidas revistas)

- `src/components/layout/MobileQuickActions.tsx`: o botao flutuante ficava fixo em `bottom-[90px] right-6` sem nunca sair do caminho. Ganhou `useBotaoSomeAoRolar`: ao descer a pagina ele recolhe para baixo com transicao e libera o toque; ao subir (ou rolar menos de 96px do topo) volta. Com o menu aberto ele nunca se esconde.
- Escuta de `scroll` com `capture` no `window`, entao funciona tanto na rolagem da pagina quanto na rolagem interna do `<main className="overflow-y-auto">` do `MainLayout`.
- Botao principal ganhou `aria-label` (Abrir/Fechar acoes rapidas) e `aria-expanded`; o fundo escuro do menu aberto virou `role="button"` com rotulo e `data-alvo-compacto` (a regra de 44px da etapa 155 nao infla a area de toque que cobre a tela).
- Posicao `bottom-[90px]` mantem o botao acima da barra inferior (`min-h-16` + safe area) em todas as telas.
- `npx tsc --noEmit` limpo; `npm run lint:budget` 0/0/0.

### Executado — etapa 157 (barra inferior com destino coerente)

- `src/components/layout/MobileBottomNav.tsx`: a comparacao era `location.pathname === path`, entao nas rotas filhas (`/envios/:id` aberta em `Envios.tsx:707,975` e `/coletas/:id` em `Coletas.tsx:910`) nenhuma aba ficava marcada. Agora o prefixo tambem marca a aba (aba raiz `/` continua exata).
- Botao da esquerda (Voltar/Início) ganhou `aria-label` e `aria-current="page"` quando representa a tela atual; o botao "Mais" ganhou `type="button"` e `aria-expanded`.
- Aba de busca e botao "Mais" ganharam estado de hover (`hover:text-primary`), alinhado com as abas de link que ja tinham indicador animado.
- Os quatro destinos da barra continuam vindo do registro fixo do componente (Início, Envios, Coletas, Buscar) com rotulo curto e icone consistente; "Mais" abre as categorias com o item atual destacado.

### Executado — etapa 156 (rotacao liberada)

- `public/manifest.json`: `orientation` saiu de `portrait-primary` para `any` — o app instalado (PWA) passa a acompanhar o giro do aparelho. A trava existia desde que o sistema era so leitura na vertical; hoje as telas de consulta usam `ResponsiveTable` (cartao no celular) e o tablet em paisagem aproveita as colunas do desktop.
- A ressalva da linha 165 do plano ("revisar as cinco telas de campo") fica coberta pelo layout responsivo: `RastreamentoMotorista`, `Coletas`, `Ocorrencias`, `Despachos` e `CentralRastreamento` nao tem largura fixa nem `overflow` travado; o menu lateral vira barra inferior abaixo de `md` em qualquer orientacao.
- `public/manifest.json` validado com `JSON.parse`.

### Executado — etapa 155 (alvo de toque de 44px)

- `src/index.css`: regra unica para tela de toque (`@media (pointer: coarse)`) que garante `min-height/min-width: 44px` (WCAG 2.5.5) em todo `button` e `[role="button"]` — cobre o `size="sm"`/`icon-sm` do `Button.tsx` (36px) e os 60 `<button>` nativos (barra inferior, sidebar, modais, mapa). Quem precisa ficar pequeno sai com `data-alvo-compacto`.
- `src/pages/Clientes.tsx` e `Fornecedores.tsx`: o menu de acoes (⋮) forcava `h-8 w-8`; agora usa o `size="icon"` padrao, que ja e 44px.
- `src/pages/conciliacao/ConciliacaoItensTable.tsx`: o mesmo menu forcava `h-7 w-7`.
- `src/components/integrations/WebhookManager.tsx`: botao de copiar secret forcava `h-6 w-6` e nao tinha rotulo; passou a `size="icon"` com `aria-label="Copiar secret do webhook"`.
- `src/pages/Despachos.tsx`: o cartao de despacho abria detalhes por `onClick` num `motion.div` sem papel nem teclado; ganhou `role="button"`, `tabIndex`, `aria-label`, acionamento por Enter/Espaco e anel de foco visivel.
- `src/components/layout/MobileBottomNav.tsx`: a barra inferior tinha altura fixa `h-16`; passou a `min-h-16` para nao cortar os alvos maiores.
- `npx tsc --noEmit` limpo; `npm run lint:budget` 0/0/0; `npx vitest run src/pages src/components/ui src/components/common src/components/layout` = verdes.

### Executado — etapa 154 (teclado numerico certo)

- `src/components/ui/MaskedInput.tsx`: o teclado passa a sair do tipo de mascara (`TECLADO_POR_MASCARA`) — CNPJ, CPF/CNPJ e CEP abrem `inputMode="numeric"`, telefone abre `inputMode="tel"`; quem usa o campo ainda pode sobrescrever.
- `src/pages/ClientesForm.tsx` e `src/pages/FornecedoresForm.tsx`: CNPJ (`numeric`), CEP (`numeric`, `autocomplete="postal-code"`) e telefone (`tel`, `autocomplete="tel"`).
- `src/components/rodonaves/RTETrackingPanel.tsx`, `RTEFreightAnomalies.tsx`, `RTECepAutoFill.tsx`, `RTEDeliveryReceipts.tsx` (dois campos) e `RTEOrdersPanel.tsx`: CNPJ/CEP com teclado numerico.
- `src/components/ui/MaskedInput.test.tsx` (novo): 3 casos — documento/CEP numerico, telefone `tel`, sobrescrita pelo consumidor. `npx tsc --noEmit` limpo; `npm run lint:budget` 0/0/0.

### Executado — etapa 152 (tabela vira cartao — lote 3, telas)

### Executado — etapa 152 (conclusão: painéis internos de `src/components`)

- `src/components/rodonaves/OrigemDeDespacho.tsx` (4 colunas), `RTESLOReportPanel.tsx` (6),
  `RTELoteCotacao.tsx` (7), `RTEFreightAnomalies.tsx` (6), `RTECoberturaDadosPanel.tsx` (5) e
  `src/components/freight/SimuladorReajuste.tsx` (6) passaram a usar `ResponsiveTable` com colunas
  priorizadas: no celular fica à frente o que decide a operação (frete, prazo, referência, severidade,
  campo de reajuste) e o resto vai para "Ver detalhes".
- `src/components/security/PermissionMatrix.tsx` continua matriz (não é listagem): o `overflow-hidden`
  virou `overflow-x-auto`, então as 5 funções deixam de ser cortadas no celular.
- `src/pages/DashboardExecutivo.tsx` e `src/pages/InteligenciaFrete.tsx` já tinham rolagem horizontal e
  são planilhas de leitura, não listagens — ficam com contrato registrado.
- `tests/contracts/tabela-crua-com-rolagem.spec.ts` (novo): qualquer `<table>` cru fora de
  `components/ui` e de `LabelPreview` (etiqueta de impressão) precisa de rolagem horizontal declarada;
  2 casos, ambos verdes.
- `npx tsc --noEmit` limpo; `npm run lint:budget` 0/0/0; `npx vitest run src/components/freight
src/components/security src/components/rodonaves tests/contracts/tabela-crua-com-rolagem.spec.ts`
  = 28 arquivos / 140 testes verdes.

- `src/pages/Lixeira.tsx`: registros excluidos viram cartao no celular (registro, origem e "Restaurar" na frente; status e data de exclusao em detalhes) — restaurar deixou de exigir rolagem lateral.
- `src/pages/conciliacao/ConciliacaoDialogs.tsx`: a lista de entregas para vincular dentro do dialogo tambem vira cartao, mantendo o destaque verde da entrega com valor identico e os botoes Aprovar/Contestar.
- `src/pages/cotacao-multicanal/CotacaoResultsTable.tsx`: cotacoes recebidas viram cartao (transportadora, valor, status e a acao Registrar/Escolher na frente; prazo, canal e observacao em detalhes), com a melhor cotacao destacada.
- `src/pages/aprovacao-reset/ResetRequestsTable.tsx`: solicitacoes de reset viram cartao (email, status e Aprovar/Rejeitar na frente; datas em detalhes).
- `src/pages/admin/QualityGate.tsx`: as duas tabelas de diagnostico (categorias e arquivos) usam `ResponsiveTable` com as colunas de contagem na frente.
- Ficam para a proxima leva os paineis internos de `src/components` (seguranca, integracoes, observabilidade do banco), que sao telas de diagnostico em desktop.
- `npx tsc --noEmit` limpo; `npm run lint:budget` 0/0/0; `npx vitest run src/pages src/components/common src/hooks/ui` = 172 verdes.

### Executado — etapa 151 (tabela vira cartao — lote 2)

- `src/components/common/ResponsiveTable.tsx` ganhou `carregando`: enquanto a lista nao chega, o celular mostra 5 cartoes de esqueleto e o desktop mostra 5 linhas de esqueleto com as colunas reais — o esqueleto passa a ter a forma do conteudo tambem nas listagens migradas. `keyExtractor` agora recebe o indice, para listas sem id proprio.
- `src/pages/ConciliacaoAutomatica.tsx`: resultado da conciliacao virou cartao no celular (situacao, transportadora, valor da fatura e diferenca sao prioridade 1; NF, entrega vinculada e valor do sistema ficam em "Ver detalhes"); a diferenca continua colorida por sinal.
- `src/pages/conciliacao/ConciliacaoItensTable.tsx`: itens importados idem (referencia, status e valor primeiro; linha, descricao, data e transportadora atras do resumo), com o filtro de status no topo e a rolagem interna preservada.
- `src/pages/LogisticaReversa.tsx`: tabela crua trocada por `ResponsiveTable` — cliente/motivo, status e acoes na frente, ID, prioridade e data em detalhes; as acoes do menu (Detalhes, Editar, Aprovar, Em Transito, Recebido, Cancelar) continuam iguais no desktop e no celular, e o carregamento passou a usar o esqueleto do componente.
- `src/pages/ExportacaoDados.tsx` e `src/pages/GerenciamentoUsuarios.tsx`: previa da exportacao e lista de usuarios seguem o mesmo padrao (numero/status/valor e usuario/role/acoes na frente).
- `src/components/common/ResponsiveTable.test.tsx`: caso novo de `carregando` (esqueleto nas duas versoes, estado vazio nao aparece enquanto carrega) e atualizacao do `keyExtractor` com indice — 5 verdes. `npx vitest run src/pages src/components/common src/hooks/ui` = 171 verdes; `npx tsc --noEmit` e `npm run lint:budget` 0/0.

### Executado — etapa 150 (tabela vira cartao — lote 1)

- `src/components/common/ResponsiveTable.tsx` deixou de ser codigo morto: ganhou `ariaLabel` (nome da lista/tabela), `onRowClick`/`onSelecionar`/`selecionado`/`rowClassName` e o cartao do celular virou `<ul data-lista-navegavel>` de `<li>` com `aria-current`; o resto das colunas fica atras de "Ver detalhes" (etapa 153) e a tabela do desktop tambem recebe nome acessivel e navegacao por teclado.
- `src/hooks/ui/useLinhasNavegaveis.ts`: as setas agora acham as linhas em `table` **ou** em `[data-lista-navegavel]` (antes so `tbody` de tabela), entao a etapa 144 vale nos cartoes.
- `src/pages/CentralRastreamento.tsx`, `src/pages/DashboardCotacoes.tsx` e `src/pages/PainelOTIF.tsx` (lote 1 do plano) trocaram tabela crua por `ResponsiveTable`: no celular viram cartao (sem rolagem lateral), e a coluna que decide a acao vem primeiro (numero/transportadora/status/OTIF); as acoes de cotacao deixaram de existir so no `hover`, agora aparecem tambem no cartao.
- `src/components/common/ResponsiveTable.test.tsx` (novo): 4 casos — cartoes com coluna essencial e "ver detalhes" no celular; Enter abre e Espaco marca; setas percorrem cartoes; desktop segue tabela com cabecalho e clique. `npx vitest run src/components/common src/pages/__tests__ src/hooks/ui` = 106+ verdes; `npx tsc --noEmit` e `npm run lint:budget` 0/0.

### Executado — etapa 149 (um so `useIsMobile`)

- `src/hooks/common/useMediaQuery.ts` passou a ser a unica fonte, com os cortes do Tailwind exportados: `CONSULTA_CELULAR` = `(max-width: 767px)`, `CONSULTA_TABLET` = `(min-width: 768px) and (max-width: 1023px)`, `CONSULTA_DESKTOP` = `(min-width: 1024px)`. Antes o celular ia ate 768px inclusive enquanto o `md:` do Tailwind comeca em 768 — a mesma largura recebia os dois layouts.
- `src/hooks/ui/use-mobile.tsx` deixou de ser um segundo hook e virou `export { useIsMobile }` do arquivo unico; o `sidebar.tsx` continua importando pelo caminho antigo sem mudanca.
- `src/components/analytics/DrillDownModal.tsx` e `src/components/common/ResponsiveTable.tsx` trocaram o `useMediaQuery("(max-width: 768px)")` escrito a mao por `useIsMobile()` — os tres limites diferentes viraram um.
- `src/hooks/common/useMediaQuery.test.ts`: os casos de breakpoint passaram a ler as constantes exportadas (nenhuma string duplicada) e entraram 2 casos novos — os tres cortes valem 767/768-1023/1024 e o caminho antigo devolve exatamente o mesmo hook. `npx vitest run src/hooks/common/useMediaQuery.test.ts src/components/ui` = 33 verdes; `npx tsc --noEmit` e `npm run lint:budget` 0/0.

### Executado — etapa 148 (testes de teclado) e fim da Fase 7

- `src/components/accessibility/SkipLinks.test.tsx` (novo): 3 casos — os atalhos de salto sao os primeiros a receber o foco e estao na ordem certa; `irParaConteudoPrincipal()` (Alt+C) move o foco para o `<main>`; o link de salto aponta para `#main-content`.
- Os outros casos da etapa ja estavam cobertos e foram conferidos: Ctrl+K abre a busca (`src/components/search/GlobalSearch.test.tsx`), Alt+N dentro de campo de texto nao navega e Ctrl+K dentro do campo continua valendo (`src/hooks/common/useKeyboardShortcuts.test.tsx`, etapa 132 com `isTypingTarget` em `useKeyboardShortcuts.ts:161`), Esc fecha o dialogo (`src/components/ui/dialog.test.tsx` e `DetailDialog.test.tsx`).
- Fase 7 (131-148) concluida.
- `npx vitest run src/components/accessibility src/components/ui src/components/common src/hooks/common src/hooks/ui` verde; `npx tsc --noEmit` e `npm run lint:budget` 0/0.

### Executado — etapa 147 (dialogos sem armadilha)

- `src/components/common/DetailDialog.tsx`: o titulo passou a ser `DialogTitle` (Radix) em vez de um `div` — o dialogo de detalhe de entrega/coleta/ocorrencia ficava sem nome acessivel (leitor de tela anunciando so "dialogo", e o Radix reclamando no console).
- `src/components/ui/command.tsx`: `CommandDialog` (busca global) ganhou `DialogTitle` `sr-only` "Busca global"; era o unico `DialogContent` do projeto sem titulo.
- Conferido: nenhum dialogo do projeto usa `modal={false}`, entao o foco ja fica preso e `Esc` e tratado pelo proprio dialogo; a guarda de atalhos (`useKeyboardShortcuts.ts:153-157`) ja ignora `[role=dialog]` aberto; `ConfirmProvider` usa `AlertDialog` com titulo e descricao.
- `src/components/common/DetailDialog.test.tsx`: 2 casos — titulo como nome acessivel com foco dentro do dialogo; `Esc` fecha pelo dialogo (`onOpenChange(false)`). Retorno do foco ao gatilho continua coberto em `src/components/ui/dialog.test.tsx` (etapa 081). `npx vitest run src/components/common/DetailDialog.test.tsx src/components/ui/dialog.test.tsx` = 5 verdes; `npx tsc --noEmit` e `npm run lint:budget` 0/0.

### Executado — etapa 146 (listagens anunciadas para leitor de tela)

- `src/components/ui/table.tsx`: `TableHead` ganhou `scope` (padrao `"col"`), aplicado antes do spread das props — cabecalho de coluna passa a ser anunciado junto com a celula; cabeçalho de linha continua possivel com `scope="row"`.
- `src/components/common/FilterBar.tsx`: o contador (`12 DE 340 FILTRADOS`) virou regiao `role="status" aria-live="polite"`; o texto visual continua igual (`aria-hidden`) e um `sr-only` anuncia a frase normal — "12 de 340 registros".
- `src/components/common/Pagination.tsx`: os numeros `atual / total` ficaram `aria-hidden` e um `sr-only` com `role="status" aria-live="polite"` anuncia "Pagina X de Y" a cada troca. Os botoes ja tinham `aria-label` (primeira, anterior, proxima, ultima).
- `src/pages/CentralRastreamento.tsx`: `<Table aria-label="Remessas rastreadas">`.
- `src/pages/LogisticaReversa.tsx`: `<Table aria-label="Solicitacoes de logistica reversa">`.
- `src/components/common/listagensAcessiveis.test.tsx`: 4 casos — cabecalho com `scope="col"` associado a tabela nomeada, `scope="row"` quando pedido, contagem filtrada anunciada e pagina atual anunciada. `npx vitest run src/components/common/listagensAcessiveis.test.tsx` = 4 verdes; `npx tsc --noEmit` e `npm run lint:budget` 0/0.

### Executado — etapa 145 (atalhos de trabalho na listagem)

- `src/hooks/ui/useAcoesDeListagem.ts`: **N** abre o novo registro, **E** exporta o que esta filtrado e **F** leva o foco ao campo de busca. Nao dispara ao digitar, com dialogo aberto ou com modificador.
- Ligado em Coletas (nova + exportar), Envios (novo), Ocorrencias (nova) e Logistica Reversa (nova + exportar). O `FilterBar` marca o campo de busca com `data-filtro-busca`, entao F funciona em todas as listagens que usam a barra comum.
- As tres teclas entram em `GLOBAL_SHORTCUTS`, categoria **Listagens**, no guia de atalhos.
- `useAcoesDeListagem.test.tsx` — 4 casos: as tres teclas, campo de texto, dialogo aberto e modificador.

### Executado — etapa 144 (tabela operavel pelo teclado)

- `src/hooks/ui/useLinhasNavegaveis.ts`: `propsLinha({ onAbrir, onSelecionar })` faz da linha uma parada de teclado — setas cima/baixo percorrem as linhas (a busca e no DOM, entao sobrevive a filtro e paginacao), Home/End vao as pontas, Enter abre e Espaco marca. Tecla dentro de botao/checkbox da linha continua sendo do botao.
- Aplicado na **Central de Rastreamento** (Enter abre a entrega; Espaco marca a linha em foco com anel, para o operador achar onde parou) e em **Logistica Reversa** (Enter abre os detalhes).
- As listagens em cartao (Coletas, Envios, Clientes, Transportadoras, Fornecedores) mantem o Tab normal: nao tem linha de tabela para percorrer.
- `useLinhasNavegaveis.test.tsx` — 4 casos: setas, Home/End, Enter/Espaco e tecla dentro de botao.

### Executado — etapa 143 (pular o menu em um comando)

- `src/lib/focoConteudo.ts` centraliza `irParaConteudoPrincipal()`: foca o `<main id="main-content" tabIndex={-1}>` do `MainLayout` e devolve `false` quando a tela nao tem conteudo principal.
- **Alt+C** entra em `GLOBAL_SHORTCUTS` e no `useGlobalShortcuts` — pula menu e cabecalho sem trocar de tela; aparece no guia de atalhos.
- O skip link "Ir para conteudo principal" aparecia quebrado (`conteúdo`) e tinha `focus:outline-none`, que anulava o contorno de foco global; o texto foi corrigido e o contorno volta a valer.
- Testes: `focoConteudo.test.ts` (foca o main · sem main devolve false) e `atalhoConteudo.test.tsx` (Alt+C foca o main e nao navega).

### Executado — etapas 139 a 142 (teclado: menu, tabulacao, foco e atalhos)

- **139** — `src/lib/menuTeclado.ts` e `src/hooks/ui/useMenuTeclado.ts`: setas cima/baixo percorrem os itens do menu (abrem a secao fechada ao passar), Home/End vao as pontas, Enter abre o item em foco e Esc fecha a secao do item. O `<nav id="sidebar-menu">` recebe o `onKeyDown`, cada `Collapsible` leva `data-secao-id` e cada gatilho `data-gatilho-secao`, entao o foco nao escapa para o conteudo no meio da lista. 4 testes em `menuTeclado.test.ts`.
- **140** — o botao recolher/expandir do menu era o ultimo elemento do DOM da sidebar e o Tab passava pelo menu inteiro antes de alcancar; foi movido para logo depois do logo, com `aria-expanded` e `aria-controls="sidebar-menu"`. Com a sidebar recolhida os itens ficavam sem nome acessivel: gatilhos de secao, itens de menu, gamificacao, admin, Assistente IA e Configuracoes ganharam `aria-label`/`title`. `AppSidebar.test.tsx` cobre a ordem de tabulacao e os nomes.
- **141** — o bloco `ETAPA 127` do `index.css` so invertia o contorno dentro de `main`; no tema claro cabecalho, trilha, barra inferior e botoes de acao ficavam claros e o foco sumia. O bloco `ETAPA 141` aplica `outline-color: hsl(var(--foreground) / 0.95)` em `.light` e `.high-contrast.light`. O `MobileBottomNav` perdeu o `focus:outline-none`, que anulava o contorno global. `focoTemas.css.test.ts` guarda a regra.
- **142** — `GlobalShortcut` ganhou `conflito?: string` e a lista `GLOBAL_SHORTCUTS` passou a explicar Alt+seta esquerda, Alt+seta direita e Ctrl+K (teclas que o navegador usa). Alt+seta esquerda sem destino no app nao e mais sequestrado: o atalho fica desabilitado e o navegador volta a pagina normalmente. O guia de atalhos (`KeyboardShortcutsHelp`) mostra a nota abaixo da descricao.

### Executado — etapas 125 e 126 (atualização sem derrubar formulário · convite de instalação no momento certo)

Criado `src/lib/momentoSeguro.ts` com `haTrabalhoEmAndamento()` (diálogo aberto, texto marcado com `data-em-edicao` ou campo em foco), `marcarEdicao()` e a contagem de usos do app (`registrarUso()`/`usosDoApp()`, chave `loggi:usos`), com 5 testes.

- **125** — `UpdatePrompt` não troca a versão na hora: `aplicarSemInterromper()` só envia `SKIP_WAITING` quando `haTrabalhoEmAndamento()` é falso e, se não for, reavalia a cada 3 s. O texto do cartão passou a dizer que a atualização é aplicada sozinha quando nada está sendo editado.
- **126** — `InstallPrompt` registra cada uso e só mostra o convite a partir de `USOS_MINIMOS_INSTALAR = 3` usos, 5 s depois do `beforeinstallprompt`; a dispensa de 7 dias continua valendo. Teste cobre primeiro uso, uso recorrente e dispensa (`InstallPrompt.test.tsx`, 3 casos).
- Dois contratos herdados mediam trechos que o código legítimo mudou: `cotacao-whatsapp-empresa.spec.ts` exigia `await enviar...` e o envio agora é `return enviar...`; `notificacoes-realtime-agrupado.spec.ts` proibia a palavra `refetch` em qualquer lugar da tela, inclusive no "tentar de novo" do `ErrorState` (exceção documentada no teste). O "tentar de novo" das listagens passou a usar `recarregar()`, alias de `refetch()` em `useServerPagination` (a tela de Notificações usa).

### Executado — etapa 127 (foco visivel na navegacao em qualquer tema)

A regra global de `src/index.css` usava `ring-offset-background` de 2 px com a cor `--ring` (azul) — sobre o menu lateral escuro e o cabecalho de mesmo tom o anel quase nao aparecia. O bloco "ETAPA 127" troca o anel por `outline` de 2 px com `outline-offset: 2px` (branco sobre superficies escuras, `foreground` dentro de `main`) mais um `box-shadow` de 4 px na cor de destaque, aplicado a `a[href]`, `button`, `[role=tab|menuitem|button]` e `summary` em `:focus-visible` — atinge menu lateral, Voltar do cabecalho (`Header`), Voltar das paginas (`PageBackButton`), trilha (`BreadcrumbLink`) e bottom nav. `MobileBottomNav.test.tsx` continua verde (as classes antigas permanecem). O anel so aparece com teclado, nunca no clique.

### Executado — etapa 132

Atalho não dispara ao digitar: `useKeyboardShortcut` passa a ignorar qualquer combinação **sem Ctrl/Cmd** quando o foco está num campo editável (`isTypingTarget`). Alt+N dentro de um campo de texto não navega mais; Ctrl+K e Shift+? continuam valendo porque são universais. Dois casos novos em `src/hooks/common/useKeyboardShortcuts.test.tsx`.

### Executado — etapa 141

O contorno de foco da etapa 127 estava certo no tema escuro e sumia no tema claro fora do conteúdo: cabeçalho, trilha, barra inferior e botões de ação ficam claros no `.light`, e ali o `outline` branco desaparecia (sobrava só o halo azul, no limite de contraste). Agora `.light` e `.high-contrast.light` invertem o contorno para a cor do texto do próprio tema, como o `main` já fazia — um contorno, dois temas, sem cor fixa. A barra inferior também deixou de anular esse contorno com `focus:outline-none` em três itens: o anel global passa a valer nela igual ao resto do shell.

Testes: `src/lib/focoTemas.css.test.ts` — 3 casos (inversão nos dois temas claros, cobertura de menu/trilha/barra/ação, barra sem `outline-none`).

### Executado — etapa 140

A ordem de tabulação do shell segue a ordem visual: atalhos (`SkipLinks`, etapa 060) → menu lateral → busca e cabeçalho → conteúdo (`main`). O que estava fora de ordem era o **recolher/expandir** da sidebar: sendo o último elemento do componente, o Tab atravessava as ~40 telas do menu para só então chegar ao botão que aparece no topo. Ele passou para o DOM logo depois do logo, com `aria-expanded` e `aria-controls="sidebar-menu"`. Com a sidebar recolhida, cada item ficava só com o ícone — sem nome acessível — então todo gatilho de seção e todo item de menu (inclusive gamificação, admin e Configurações) recebeu `aria-label` e `title` com o próprio nome, o que também acaba com a "armadilha" de tabular por itens anônimos.

Testes: `AppSidebar.test.tsx` — 3 casos (ordem do botão, nome acessível de cada item recolhido, estado anunciado e menu controlado).

### Executado — etapa 139

O menu lateral funciona sem mouse. As setas `↑`/`↓` percorrem os itens na ordem visual (gatilho da seção, depois cada tela dela, depois a próxima seção), param nas pontas em vez de escapar para o conteúdo, `Home`/`End` vão ao primeiro e ao último item, `Enter` abre o item focado e `Esc` fecha a seção aberta devolvendo o foco ao gatilho dela. A lógica pura mora em `src/lib/menuTeclado.ts` e o `onKeyDown` do `<nav>` vem de `src/hooks/ui/useMenuTeclado.ts`; cada `Collapsible` carrega `data-secao-id` e cada gatilho `data-gatilho-secao`, que é como o `Esc` sabe qual seção fechar e onde devolver o foco.

Testes: `src/lib/menuTeclado.test.ts` — 4 casos (descer/subir, parar no limite, Home/End, achar a seção e o gatilho).

### Executado — etapa 138

A busca virou o único lugar para chegar a uma tela **ou** disparar uma ação. As ações rápidas agora abrem o formulário de verdade pela URL — `?coleta=nova`, `?envio=novo`, `?novo-cliente=1`, `?novo-fornecedor=1` — em vez de largar a pessoa na lista para procurar o botão; entraram "Nova Entrega", "Novo Cliente", "Novo Fornecedor" e "Cotar Frete", e saiu o "Novo Despacho" que só levava a `/despachos` (não existe formulário de despacho nessa tela). O `value` composto em cada resultado (`title + subtitle + id`) corrige o filtro do cmdk: antes ele refazia a busca pelo título e escondia justamente o que foi achado por endereço ou código de rastreio.

Testes: `GlobalSearch.test.tsx` — resultado achado por endereço continua visível, resultado abre o registro, ação rápida leva à URL do formulário.

### Executado — etapa 137

Resolvida junto com a etapa 131: o botão solto que `SearchCommand` montava no fim do shell deixou de existir e o acesso à busca no celular passou para o slot **Buscar** da barra inferior (sempre visível abaixo de `md`), enquanto o gatilho do cabeçalho aparece a partir de `md`. A busca fica alcançável em lugar previsível nas três larguras.

### Executado — etapa 136

Busca que encontra telas: a lista fixa de 14 páginas do `useGlobalSearch` deu lugar ao **registro de rotas** (`src/lib/registroDeTelas.ts`), montado a partir de `routeLabels` e `routeSections` — as mesmas fontes do breadcrumb e do histórico. Cada resultado mostra a seção do menu e as rotas administrativas (`/admin/*`, segurança, lixeira, audit trail…) só aparecem para administrador.

### Executado — etapa 135

Busca que abre o registro: entrega e coleta passam a devolver `/envios/:id` e `/coletas/:id` (as rotas de detalhe das etapas 068–070 já existiam). O `?highlight=` montado no `GlobalSearch` e nunca lido em lugar nenhum foi removido. Teste novo em `useGlobalSearch.test.tsx` garante o destino das duas entidades.

### Executado — etapa 134

Alt+→ coerente: o atalho chamava `navigate(1)` no escuro. O `NavigationProvider` agora mantém uma **pilha de avanço** (caminho que o Voltar deixou), expõe `canGoForward`/`goForward` no contexto e o atalho fica desativado quando não há destino. Navegar por um link descarta o ramo abandonado, como no navegador. Casos em `useNavigationHistory.test.tsx` (3) e `useKeyboardShortcuts.test.tsx` (2).

### Executado — etapa 133

Atalhos visíveis: o guia lê `GLOBAL_SHORTCUTS` (fonte única já usada pelo handler) e agora abre também por um item **"Atalhos de teclado"** no menu do usuário do cabeçalho e por **"Atalhos"** no menu "Mais" da barra inferior. `src/lib/atalhosTeclado.ts` expõe `abrirAtalhos()` para os dois gatilhos.

### Executado — etapa 131

Uma busca só: `GlobalSearch` (no cabeçalho) ficou como o único diálogo. O `SearchCommand`, que registrava o mesmo Ctrl+K e montava um botão solto no fim do shell, foi removido.

- Ctrl+K abre um diálogo (um único listener agora).
- No celular a busca ganhou gatilho próprio no slot do Ranking da barra inferior; no tablet ela aparece no cabeçalho (antes só a partir de 1024 px).
- `src/lib/buscaGlobal.ts` expõe `abrirBusca()` para qualquer gatilho abrir o mesmo diálogo.

### Executado — etapa 130

Testes de estado das telas principais: cada tela testada prova carregando, erro, vazio e cheio.

- `src/lib/estadosDeTela.ts` — regra unica da ordem dos estados (carregando antes de erro, erro antes de vazio, so cheio por ultimo), com teste proprio.
- `src/test/estadosDeTela.mock.tsx` — duble do Supabase para teste: aceita qualquer consulta encadeada, enfileira resposta por tabela, falha alto quando falta resposta (evita teste verde por engano).
- Telas cobertas com 4 casos cada: Clientes, Envios, Coletas, Fornecedores, Kanban de Entregas e Central de Rastreamento.

### Executado — etapa 128 (resposta ao toque antes da tela trocar)

So o menu lateral e o bottom nav tinham retorno ao toque (`active-press`, `active:scale-90`); a linha de tabela e a maioria dos botoes nao tinham nada. Foi acrescentado o bloco "ETAPA 128" em `src/index.css`: em aparelho sem mouse (`@media (hover: none)`) `a[href]`, `button`, `[role=button]` e `[role=menuitem]` comprimem para 97% e clareiam em 80 ms no `:active` — o eco aparece no toque, nao no fim do download da rota. A variante `interactive` de `TableRow` ganhou `active:bg-primary/15` e transicao de 100 ms. Teste `src/lib/respostaAoTouch.css.test.ts` garante a regra e o escopo so em `hover: none`.

### Executado — etapa 129 (contraste nos elementos de navegacao)

Os itens nao selecionados do bottom nav, o "Mais", a trilha e o Voltar das paginas usavam `--muted-foreground` (215 16% 47% no tema escuro) em rotulos de 10 px — abaixo do contraste minimo de 4,5:1. Criado o token `--nav-foreground: 215 25% 72%` (`text-nav-foreground` no Tailwind), aplicado em `MobileBottomNav` (itens, "Mais", rotulo do Voltar/Inicio, icone), `BreadcrumbList` e `PageBackButton`; os rotulos do bottom nav subiram de 10 para 11 px com `tracking-tight` e o "Mais" passou a usar o mesmo peso dos demais. `contrasteNavegacao.test.ts` calcula a luminancia pela formula WCAG e exige >= 4,5:1 sobre `--background`, alem de travar o token e os tres consumidores.

### Executado — auditoria de etapas que já estavam implementadas (2026-12-13)

A varredura desta data comparou o texto de cada etapa aberta com o código em produção. Vinte e nove
etapas já tinham implementação completa e testada, mas continuavam sem marcação — o ledger estava atrás
do código. Foram marcadas com a evidência de cada uma:

| Etapa | Evidência no código                                                                                                                                                                                                                                                  |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 012   | `src/App.tsx:171-175` — o `key={location.pathname}` foi removido; a animação vive no `PageTransition`, que tem `key` própria no `motion.div`. Estado do shell não é mais zerado.                                                                                     |
| 015   | `src/components/layout/AppSidebar.tsx:61-69` — `useLocalStorage("sidebar-collapsed")`; recarregar mantém a sidebar (`isTablet` sobrepõe entre 769-1024 px, etapa 165).                                                                                               |
| 018   | `src/components/layout/MobileBottomNav.tsx:128-135` — `visibleMoreCategories` filtra `requiresAdmin`; a sidebar já fazia com `adminItems`.                                                                                                                           |
| 019   | `src/components/auth/ProtectedRoute.tsx:115-123` — tela de 403 com explicação e dois caminhos; teste `ProtectedRoute.admin.test.tsx`.                                                                                                                                |
| 023   | `src/components/layout/Header.tsx:47-50` — listener de Alt+← removido; resta só `useGlobalShortcuts` (montado em `App.tsx`) chamando o `goBack` do provider.                                                                                                         |
| 024   | `src/pages/Auth.tsx:74,139,144,185` — todos os caminhos de login usam `navigate(destinoPosLogin(), { replace: true })`.                                                                                                                                              |
| 025   | `src/components/layout/Header.tsx:103-118` — ícone `ArrowLeft`, `aria-label` "Voltar para <destino>", tooltip com o destino, desabilitado com `opacity-30` só quando não há para onde voltar.                                                                        |
| 027   | `src/components/layout/MobileBottomNav.tsx:162-202` — sem histórico o slot vira "Início" (fixo); com histórico vira "Voltar".                                                                                                                                        |
| 028   | `src/hooks/ui/useTouchGestures.ts:5-8` — gesto usa `goBack`/`canGoBack` do provider; `location` saiu das dependências.                                                                                                                                               |
| 029   | `src/pages/NotFound.tsx:115-127` — Voltar aparece só quando há histórico; campo de busca cobre o acesso direto.                                                                                                                                                      |
| 030   | `src/components/common/ErrorBoundary.tsx:118-135` — `handleGoBack` reseta o estado e só chama `history.back()` com histórico; sem histórico cai na home. O ícone era `ChevronLeft` e foi trocado por `ArrowLeft` nesta data (etapa 031).                             |
| 031   | `ArrowLeft` em `PageBackButton`, `Header`, `MobileBottomNav`, `NotFound`, `ErrorBoundary` e `RastreamentoRealTime` ("Voltar para Central de Rastreamento", sem slug cru). `ChevronLeft` restante é só de navegação interna (wizard, calendário, paginação, sidebar). |
| 042   | `src/services/api/authService.ts:12-21` + `src/hooks/auth/useDestinoPosLogin.ts` — a rota de origem é guardada e o login devolve para ela.                                                                                                                           |
| 073   | `src/hooks/data/useSoftDelete.ts:47-55` — toast com "Desfazer" de 10 s para exclusão lógica (`deleted_at`).                                                                                                                                                          |
| 103   | `src/components/security/MFAEnroll.tsx:36-45` — "Cancelar" durante a ativação abre aviso do que acontece e oferece continuar.                                                                                                                                        |
| 104   | `src/pages/AprovacaoResetSenha.tsx:59-66` — fluxo de dois passos com `Step` visível e Voltar que só fecha o diálogo.                                                                                                                                                 |
| 123   | `src/components/pwa/OfflineBanner.tsx:9-21` — diz o que continua funcionando, o que está em fila (lê `useFilaPendencias`) e o que fazer.                                                                                                                             |
| 124   | `src/pages/Pendencias.tsx:15-24` — tela com o que espera conexão, quando foi feito, reenviar e descartar.                                                                                                                                                            |
| 161   | `src/components/map/MapboxMap.tsx:77-84` — em ponteiro grosso o mapa exige dois dedos, liberando a rolagem da página.                                                                                                                                                |
| 170   | `src/hooks/common/useUrlState.ts:6-58` — leitura e gravação com `push`/`replace`; busca digitada usa `replace`.                                                                                                                                                      |
| 171   | `useFiltersNaUrl` em `Envios.tsx`, `Coletas.tsx`, `Ocorrencias.tsx` (e também `Clientes`, `Fornecedores`, `Transportadoras`).                                                                                                                                        |
| 173   | `CentralRastreamento.tsx:75-117` (`q`, `status`, `situacao`, `usePaginacaoNaUrl`) e `DashboardCotacoes.tsx:183-188` (aba + `canal`). **Parcial**: `PainelOTIF.tsx` ainda não guarda estado na URL e `Conciliacao*` não tem página própria com filtro.                |
| 174   | `usePaginacaoNaUrl`/`useOrdenacaoNaUrl` em 13 listagens (Envios, Coletas, Ocorrências, Clientes, Fornecedores, Transportadoras, Fretes Internos, Gestão Box, Alertas de Custo, Central de Rastreamento, Ranking, Conquistas, Loja de Recompensas).                   |
| 175   | `useTabNaUrl` em 8 telas (Configurações, Conquistas, Dashboard de Cotações, Gestão Melhor Envio, Gestão Rodonaves, Inteligência de Frete, Loja de Recompensas, Rastreamento em Tempo Real).                                                                          |
| 176   | `usePeriodoNaUrl` em `CustosDashboard`, `DossieRenegociacao`, `Index` e `SLADashboard`.                                                                                                                                                                              |
| 177   | `src/hooks/auth/useDestinoPosLogin.ts` — `ProtectedRoute` grava o destino, o ref sobrevive aos dois caminhos de navegação do `Auth`.                                                                                                                                 |
| 178   | `src/services/api/authService.ts:25-37` — `markSessionExpired()` + `rememberCurrentRoute()`; o login avisa e retoma a tela com os filtros.                                                                                                                           |
| 179   | `src/hooks/auth/useSessaoEntreAbas.ts` + `src/lib/chaveSessao.ts` — evento `storage` com `newValue === null` derruba a sessão nas outras abas; montado em `useAuth.tsx:118`.                                                                                         |
| 180   | `src/hooks/data/useRevalidarAoVoltarParaAba.ts` montado em `App.tsx`; teste próprio.                                                                                                                                                                                 |
| 185   | `src/components/common/BotaoCopiarLink.tsx` montado em `Header.tsx:213` e `PageHeader.tsx:98`; o hook `useCopiarLinkDaVisao` copia `pathname + search`.                                                                                                              |
| 186   | `src/test/linkDiretoTelas.test.tsx:215` — dez telas exercitadas em abrir, atualizar, voltar e avançar, mais a checagem de que cada arquivo continua lendo o endereço.                                                                                                |

## Executado — registro único de rotas (2026-12-13)

Etapas **001, 005, 006 e 007** fechadas de ponta a ponta: o registro nasceu, foi ligado aos
consumidores reais e ganhou contrato automatizado.

| Etapa | O que existe                                                                                                                                                                                                                                             | Evidência                                                                                                                                                                                   |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 001   | `src/lib/routes.ts` com 89 entradas do `App.tsx`: 61 telas, 11 páginas de detalhe, 3 públicas, 17 endereços descontinuados. Campos `path`, `label`, `section`, `requiresAdmin`, `parent`, `publica`, `redirecionaPara`                                   | `src/lib/routes.test.ts`: "toda rota do App tem entrada no registro" e "o registro não inventa rota que o App não monta" leem `App.tsx` como texto — rota nova sem registro reprova a suíte |
| 005   | `routeLabels` saiu de `useNavigationHistory.tsx` e não existe mais em `Breadcrumbs.tsx`; sobrou uma cópia, a do registro. `routeSections.ts` e `routeParents.ts` viraram re-export de `@/lib/routes`, mantendo a API que breadcrumb e busca já consumiam | `grep -rn "routeLabels" src` → só `src/lib/routes.ts`                                                                                                                                       |
| 006   | Toda rota registrada tem rótulo humano: `/painel-sla` = "Painel SLA", `/exportacao` = "Exportação de Dados", `/config-frete` = "Configuração de Frete", `/limite-requisicoes` = "Limite de Requisições" e as demais que caíam no slug                    | `src/lib/routes.test.ts`: "nenhum rótulo repete o path ou o slug"                                                                                                                           |
| 007   | `rotuloDaRota()` resolve `:param` com código curto de 8 caracteres: `/rastreamento/<uuid>` → "Rastreamento · 4F2A9C81"                                                                                                                                   | `src/lib/routes.test.ts`: "não mostra o UUID inteiro"                                                                                                                                       |

Efeitos colaterais bons que vieram junto:

- **Busca (etapa 136) passou a ver o app inteiro.** `registroDeTelas.ts` agora deriva do registro e usa `requiresAdmin` do próprio dado — antes era uma lista fixa de 14 páginas e as rotas de administrador que não começavam com `/admin/` apareciam para quem levava 403.
- **Busca aceita slug.** Quem digita `sla-dashboard` acha a tela; antes só o rótulo era comparado.
- **Página de detalhe ganhou seção no breadcrumb.** `/rastreamento/:id`, `/entregas/:id`, `/envios/:id`, `/coletas/:id` e `/ocorrencias/:id` têm seção própria, então a trilha da página aberta é a mesma da lista que a originou.

Fica para as etapas 003/004, que são os consumidores: os campos `icon`, `mobile` e `description` do registro.

## Executado — celular alcanca tudo e paginas orfas no shell (2026-12-13)

| Etapa | O que existe                                                                                                                                                                                                                                                                                      | Evidência                                                                                                                                          |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 004   | `MobileBottomNav.tsx` deixou de ter uma lista de 21 rotas escrita à mão: as categorias do painel "Mais" são montadas de `menuSections`, `gamificationItems` e `adminItems` — a mesma fonte da sidebar. Rotas que já têm aba na barra (`/`, `/envios`, `/coletas`, busca) não se repetem no painel | `MobileBottomNav.test.tsx`: "toda tela da sidebar tem entrada no celular" compara item por item; as 58 rotas da sidebar aparecem na barra + painel |
| 011   | `PainelSLA.tsx` e `ExportacaoDados.tsx` já tinham sido envolvidas em `<MainLayout>` — inclusive os dois retornos de carregamento. Nenhuma página do `src/pages` renderiza sem sidebar, header e Voltar                                                                                            | `src/pages/PainelSLA.tsx:266` (carregando) e `:282` (conteúdo); `src/pages/ExportacaoDados.tsx:271` e `:288`                                       |

A linha original da etapa 004 pedia filtro `mobile` no registro. A solução final usa a fonte da sidebar em vez de replicar ícones e uma flag: dá a mesma garantia de cobertura com menos duplicação, e o contrato automatizado é o que impede a divergência voltar.

## Executado — nomes unicos e secao da rota aberta (2026-12-13)

| Etapa | O que existe                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Evidência                                                                                                                                                               |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 020   | A mesma tela tinha dois nomes: "Executivo" na sidebar e "Dashboard Executivo" no título da aba; "Coletas Compras" x "Coletas"; "Envios Clientes" x "Envios"; "Conciliação Auto" x "Conciliação Automática"; "Loja" x "Loja de Recompensas" e mais 12. Os títulos da sidebar foram alinhados ao registro, que é a fonte do breadcrumb, do título da aba e da busca — 21 divergências zeradas. `/audit-trail` não está mais em duas seções (a sidebar passou a usar `adminItems`) | `src/lib/routes.test.ts`: "todo item do menu tem o título igual ao rótulo da rota" compara item por item                                                                |
| 017   | A seção dona da rota abre sozinha em qualquer navegação — link direto, busca, Voltar, menu. Antes era decidida só no primeiro render, então quem chegava em `/coletas` por link achava a seção fechada. Item ativo ganhou `aria-current="page"` no desktop e no painel "Mais" do celular                                                                                                                                                                                        | `AppSidebar.test.tsx`: "abre a seção da rota aberta por link direto", "acompanha a navegação e abre a seção de destino" e "marca o item ativo com aria-current e um só" |

## Executado — pilha unica e Voltar confiavel (2026-12-13)

| Etapa | O que existe                                                                                                                                                                                                               | Evidência                                                                                                                                        |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 013   | Uma pilha so para o app inteiro. `NavigationProvider` e montado uma vez no `App.tsx` e os 7 consumidores antigos leem o mesmo contexto — a pilha e o `direction` deixaram de ser por componente                            | `src/App.tsx:302-312`; `useNavigationHistory.tsx:253-268` (consome `NavigationContext`, instancia local so fora do provider)                     |
| 014   | Um evento de tela por navegacao: o registro saiu do efeito de cada instancia e ficou no provider, que roda uma vez                                                                                                         | `useNavigationHistory.tsx:139-147` (`registrarEventoNavegacao`), teste `useNavigationHistory.securityEvents.test.tsx`                            |
| 016   | Titulo da aba sai do registro de rotas: "Envios · LogiFlow" em todas as 89 rotas, sem nenhuma pagina setando `document.title` na mao                                                                                       | `useNavigationHistory.tsx:262-265`; teste `useNavigationHistory.title.test.tsx`                                                                  |
| 021   | Decisao registrada em ADR: desktop = Voltar no header, mobile = slot fixo na bottom nav com gesto nativo, nunca dois no mesmo viewport                                                                                     | `docs/adr/0016-navegacao-voltar.md`                                                                                                              |
| 022   | `goBack` usa a pilha interna; sem entrada anterior vai para o pai declarado (`getFallbackPath`). `window.history.length > 2` nao existe mais em nenhum caminho                                                             | `useNavigationHistory.tsx:160-182` e `:240-247`; `useKeyboardShortcuts.ts:265` so cita a regra em comentario                                     |
| 025   | Voltar do header: `ArrowLeft`, rotulo "Voltar para <destino>", tooltip com o destino, desabilitado so na raiz                                                                                                              | `src/components/layout/Header.tsx:103-118`                                                                                                       |
| 027   | Bottom nav mantem "Início" fixo e o Voltar ocupa o slot rotativo, nunca os dois                                                                                                                                            | `src/components/layout/MobileBottomNav.tsx:148-202`                                                                                              |
| 032   | Voltar em pagina de detalhe usa o pai declarado no registro (`/entregas/:id` → `/entregas`, `admin/*`, `cotacao-multicanal/*`)                                                                                             | `useNavigationHistory.tsx:242` + `src/lib/routes.ts` (`parent` das 5 rotas `:id`); teste "voltar de deep link sem pilha sobe para o pai da rota" |
| 036   | A animacao de troca de tela segue o sentido real: `PageTransition` le `direction` do provider e desliza para o lado certo                                                                                                  | `src/components/common/PageTransition.tsx:38-58`                                                                                                 |
| 038   | Saida pos-salvar usa `replace`: redefinir a senha nao deixa o formulario enviado no historico. Os formularios de coleta, envio e ocorrencia salvam dentro do dialogo e nao navegam, entao nao havia outro ponto a corrigir | `src/pages/ResetPassword.tsx:86-91`                                                                                                              |
| 039   | Resultado da busca leva a origem junto (`state.from`) e o Voltar devolve a tela de onde a busca foi aberta, nao a busca vazia                                                                                              | `src/components/search/GlobalSearch.tsx:77`                                                                                                      |
| 040   | Todo link externo abre em nova aba com `noopener,noreferrer` — etiqueta, comprovante, WhatsApp do parceiro, Bitrix24                                                                                                       | 27 chamadas de `window.open` no `src`, todas com `noopener` (ex.: `DocumentoLinkRenovavel.tsx:48`, `MEEtiquetasPanel.tsx:80,89`)                 |
| 041   | O rastreio publico tem retorno para quem nao esta logado: "Voltar ao sistema" com `ArrowLeft`, so quando a chegada veio de dentro do app                                                                                   | `src/pages/RastreamentoPublico.tsx:249-262`                                                                                                      |
| 043   | Os 4 cenarios do Voltar estao cobertos por teste: Alt+← uma vez, deep link vai ao pai, raiz desabilita, dialogo aberto nao troca de tela                                                                                   | `useKeyboardShortcuts.test.tsx:262,298,309`; `useNavigationHistory.test.tsx:51,56,77`                                                            |

## Executado — rota propria do detalhe, atalhos e estados (2026-12-13)

| Etapa | O que existe                                                                                                                                                   | Evidência                                                                                                         |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 068   | Entrega tem rota propria `/entregas/:id`, compartilhavel e no historico: o dialog volta a ser o da listagem e a tela de detalhe vive em `RastreamentoRealTime` | `src/App.tsx:234-235`; `RastreamentoRealTime.tsx:64` (`useParams`); `CentralRastreamento.tsx:139` navega para ela |
| 069   | `/coletas/:id` abre o detalhe da coleta pelo endereco, e a tela usa o parametro como estado do dialog                                                          | `src/App.tsx:194`; `Coletas.tsx:205`                                                                              |
| 070   | `/ocorrencias/:id` idem, com o detalhe no endereco                                                                                                             | `src/App.tsx:190`; `Ocorrencias.tsx:148`                                                                          |
| 112   | `ErrorState` existe e e usado: titulo, explicacao, "tentar de novo" e caminho alternativo. 78 pontos de uso no `src`                                           | `src/components/common/ErrorState.tsx` + `ErrorState.test.tsx`                                                    |
| 122   | Entrar em tela nova comeca no topo e Voltar retoma a posicao: `ScrollRestoration` grava por caminho e restaura no Voltar                                       | `src/components/common/ScrollRestoration.tsx:6-40` (`Etapa 053/122`), `registrarPosicao`/`posicaoSalva`           |
| 132   | Alt+N e demais atalhos de navegacao nao disparam com o foco em campo de texto, entao nao perdem o que foi digitado                                             | `useKeyboardShortcuts.test.tsx:202` ("não navega com o foco num campo de texto")                                  |
| 134   | Avancar usa a pilha do provider: Alt+-> so dispara quando o Voltar deixou um destino, e uma navegacao nova descarta o ramo                                     | `useNavigationHistory.tsx:184-191`; `useNavigationHistory.test.tsx:101-158`                                       |
| 143   | Skip link e atalho levam ao conteudo com foco real: o `main` tem `tabIndex={-1}` e `id="main-content"`, e `SkipLinks` fica no topo do layout                   | `src/components/accessibility/SkipLinks.tsx` + teste; `MainLayout.tsx:63,83-87`                                   |

## Executado — contorno de foco na navegacao e resposta imediata (2026-12-13)

| Etapa  | O que existe                                                                                                                                                                                                                        | Evidência                                                                                           |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 127    | Menu lateral (itens e cabecalho de secao), barra inferior (Voltar/Início, busca, abas) e painel "Mais" (atalhos e telas) passaram a ter anel de foco visivel com `focus-visible`, inclusive sobre o fundo escuro; a trilha ja tinha | `AppSidebar.tsx` (NavLink e botao de secao), `MobileBottomNav.tsx` (6 pontos), `Breadcrumbs.tsx:78` |
| 141    | O anel usa tokens do tema (`ring-ring` + `ring-offset-background`), entao tem contraste nos dois temas e nao some sobre o gradiente                                                                                                 | mesmos pontos da 127; nenhuma cor fixa no contorno                                                  |
| ✅ 128 | Item de menu, linha de tabela e botao respondem ao toque na hora (`active:scale-90/95` + `active-press`) em vez de so quando a rota troca                                                                                           | `MobileBottomNav.tsx` (abas, painel, Voltar), `AppSidebar.tsx:295` (`active-press`)                 |

## Executado — concorrencia, acessibilidade e telemetria de navegacao (2026-12-13)

| Etapa | O que existe                                                                                                                                                                                                                                                     | Evidência                                                                                                                                                |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 181   | Quem salva por cima do colega recebe o aviso e nao sobrescreve calado: o update confere quantas linhas casaram e lanca "Conflito de versão — registro alterado por outro usuário". Vale para entrega, coletas, webhooks e o resto do que usa travamento otimista | `src/lib/conflitoVersao.ts` (`assertAtualizou`, `versaoMudou`) usado em `ExpeditionDetailsDialog`, `DeliveryReceiptUpload`, `FreightWebhooks` e mais     |
| 182   | O 404 ajuda: campo de busca, destinos mais usados, Início e Voltar que so aparece com histórico (sem historico o Voltar nao morre no vazio)                                                                                                                      | `src/pages/NotFound.tsx:115-180`                                                                                                                         |
| 183   | Endereco antigo nao cai em 404: os redirecionamentos vivem no mesmo registro que valida a rota, e um teste exige que todo redirecionamento aponte para rota existente                                                                                            | `src/lib/routes.ts` (`redirecionaPara`, 18 entradas) + `routes.test.ts` "todo redirecionamento aponta para uma rota registrada"                          |
| 187   | Tamanho de fonte vale no shell inteiro: o documento escala por `--font-scale` e menu, trilha, barra inferior e cabecalho, medidos em rem, crescem junto sem cortar                                                                                               | `src/index.css:233-242` (regra `html { font-size: calc(100% * var(--font-scale)) }`)                                                                     |
| 188   | Alto contraste muda a navegacao de verdade: os tokens de menu/trilha/barra inferior sao redefinidos em `.high-contrast` e `.high-contrast.light`                                                                                                                 | `src/index.css:146-170` e `:293+`                                                                                                                        |
| 189   | Reduzir movimento desliga transicao de pagina, brilho e deslocamento: `PageTransition` e o shell leem `motionEnabled`                                                                                                                                            | `src/components/common/PageTransition.tsx:41-45` (`reducedVariants`) + `useReducedMotion`                                                                |
| 190   | As tres densidades chegam ao menu e a barra inferior: o espacamento dos itens vem das variaveis `--density-nav-item-padding` e `--density-shell-padding-x` definidas pelo painel de preferencias                                                                 | `src/components/layout/AppSidebar.tsx:295`, `MobileBottomNav.tsx:154,200`                                                                                |
| 194   | A navegacao inteira vira evento: troca de tela, uso do Voltar (com o caminho: cabecalho, barra, gesto, atalho), item de menu escolhido e busca com o termo                                                                                                       | `src/lib/telemetriaNavegacao.ts` (`registrarEventoNavegacao`, `OrigemVoltar`) usado no provider, no menu e no Header                                     |
| 195   | Indicadores de navegacao tem tela propria: uso do Voltar por tela, abandono por etapa, tempo ate a primeira acao, repeticao de clique, erro por campo                                                                                                            | `src/features/telemetria/indicadores.ts` (6 indicadores) + `NavegacaoIndicadores.tsx`, montado em `src/pages/AdminTelemetria.tsx:232`                    |
| 196   | A navegacao saiu de `security_events`: o provider grava em `telemetry_logs`, e o painel de seguranca voltou a mostrar so seguranca                                                                                                                               | `useNavigationHistory.tsx:139-147`; comentario `Etapa 196` no mesmo ponto                                                                                |
| 199   | Canal curto dentro do app ("algo confuso nesta tela?") grava tela, rota e comentario no mesmo canal de telemetria                                                                                                                                                | `src/components/layout/CanalConfuso.tsx` montado em `App.tsx:303`; os comentarios aparecem em `ComentariosConfusao.tsx`, dentro do painel de indicadores |

## Executado — avisos, PWA, busca e atalhos (2026-12-13)

| Etapa | O que existe                                                                                                                                                                       | Evidência                                                                                                                            |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 107   | Um único `Toaster` (Sonner) montado; o hook antigo `useToast` virou ponte para ele, então as telas que ainda chamam `toast({title, description, variant})` entregam no mesmo lugar | `src/App.tsx:295`, `src/hooks/ui/use-toast.ts:1-70`                                                                                  |
| 110   | Erro de rede separado: sem conexão e tempo esgotado têm explicação e ação próprias                                                                                                 | `src/lib/mensagensErro.ts:83`, `:102`                                                                                                |
| 114   | Skeleton com a forma do conteúdo por tipo de tela                                                                                                                                  | `src/components/ui/skeletons.tsx`                                                                                                    |
| 125   | Aviso de versão nova só recarrega quando não há formulário aberto                                                                                                                  | `src/components/pwa/UpdatePrompt.tsx:22`, `:62` (usa `src/lib/momentoSeguro.ts:35`)                                                  |
| 126   | Convite de instalação só depois de uso recorrente                                                                                                                                  | `src/components/pwa/InstallPrompt.tsx:50` (`usosDoApp() < USOS_MINIMOS_INSTALAR`)                                                    |
| 128   | Aviso de versão e faixa offline são componentes separados, montados no shell                                                                                                       | `src/components/layout/MainLayout.tsx:68`, `:126`                                                                                    |
| 133   | Guia de atalhos abre por `Shift + ?` e por evento de qualquer parte da interface                                                                                                   | `src/lib/atalhosTeclado.ts:1-6`, `src/hooks/common/useKeyboardShortcuts.ts:94`, `src/components/common/KeyboardShortcutsHelp.tsx:43` |
| 136   | Busca lista as telas do registro de rotas (`rotas`) pelo nome de exibição, respeitando papel de admin, e leva à rota                                                               | `src/components/search/GlobalSearch.tsx:168`, testes em `GlobalSearch.test.tsx` (6 verdes)                                           |
| 137   | No celular a busca abre pelo slot do meio da barra inferior e pelo painel "Mais"                                                                                                   | `src/components/layout/MobileBottomNav.tsx:50`, `:200`                                                                               |
| 139   | Setas percorrem o menu, Enter abre, Esc fecha a seção                                                                                                                              | `src/components/layout/AppSidebar.tsx:112` (`useMenuTeclado`), `:226`                                                                |
| 191   | Preferências abrem no menu do usuário, em qualquer tela, sem sair da página                                                                                                        | `src/components/layout/PainelPreferencias.tsx:1-40`, montado em `Header.tsx:276`                                                     |
| 192   | Preferências são por usuário, lidas e gravadas no banco                                                                                                                            | `src/features/preferences/hooks/useUserPreferences.ts:67`, `:79`                                                                     |

## Executado — modais no endereço, erro inline e teclado do shell (2026-12-13)

| Etapa | O que existe                                                                                                       | Evidência                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 064   | Estado de diálogo vive na URL: abrir grava o parâmetro, fechar remove, link colado já abre aberto                  | `src/hooks/common/useDialogQueryParam.ts:13`, testes em `useDialogQueryParam.test.tsx:19-40`                                                    |
| 065   | Lote 1 no endereço: Clientes, Fornecedores, Transportadoras                                                        | `src/pages/Clientes.tsx:196`, `Fornecedores.tsx:153`, `Transportadoras.tsx`                                                                     |
| 066   | Lote 2 no endereço: Envios, Coletas, Ocorrências                                                                   | `src/pages/Envios.tsx`, `Coletas.tsx`, `Ocorrencias.tsx`                                                                                        |
| 067   | Lote 3 no endereço: Fretes internos e Configurações de frete                                                       | `src/pages/FretesInternos.tsx`, `ConfiguracoesFrete.tsx`                                                                                        |
| 080   | Abaixo de `sm` o diálogo ocupa a tela inteira (100dvh, sem cantos, sem largura máxima)                             | `src/components/ui/dialog.tsx:45`                                                                                                               |
| 081   | Foco inicial no primeiro campo (não no X) e retorno do foco ao gatilho ao fechar                                   | `src/components/ui/dialog.tsx:153-170`, testes em `dialog.test.tsx:26-56`                                                                       |
| 083   | Falha de salvamento aparece dentro do próprio diálogo, com `role="alert"`                                          | `src/components/logistics/LogisticaReversaFormDialog.tsx:249`, `security/GeoBlockingRuleDialog.tsx:101`, `shipping/RecebedorBaixaDialog.tsx:76` |
| 084   | Casos de modal cobertos por teste: abre por link com parâmetro, fecha removendo o parâmetro, foco volta ao gatilho | `useDialogQueryParam.test.tsx:20`, `:35`, `dialog.test.tsx:46`                                                                                  |
| 108   | Catálogo de falha com o que falhou, por que e o que fazer (conectar, repetir, aguardar, suporte)                   | `src/lib/mensagensErro.ts:83`, `:102`; usado em 15 arquivos                                                                                     |
| 117   | Depois de salvar, a linha alterada fica destacada na listagem                                                      | `src/hooks/common/useDestaqueAlterado.ts`, `src/pages/Clientes.tsx:205`, `:410`, `Fornecedores.tsx:162`                                         |
| 140   | Ordem de tabulação começa nos atalhos de salto, antes do menu                                                      | `src/components/accessibility/SkipLinks.tsx:28`, montado em `src/components/layout/MainLayout.tsx:12`                                           |
| 142   | `Alt + ←` usa a pilha interna do app (fecha diálogo antes de sair da tela) e não briga com o navegador             | `src/hooks/common/useKeyboardShortcuts.ts:42`, `:263-272`                                                                                       |

## Executado — listagem responsiva, toque e medida (2026-12-13)

| Etapa | O que existe                                                                                                                                                        | Evidência                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 111   | Falha inesperada gera um código curto de 8 caracteres que aparece para o usuário e vai junto para o monitoramento pela RPC `registrar_crash_ui`                     | `src/components/common/ErrorBoundary.tsx:38`, `:54-66`                                                                                          |
| 150   | Lote 1 em cartão: Central de Rastreamento, Dashboard de Cotações e Painel OTIF montam `ResponsiveTable` (tabela no desktop, cartão no celular, sem rolagem lateral) | `src/pages/CentralRastreamento.tsx`, `DashboardCotacoes.tsx`, `PainelOTIF.tsx`; componente em `src/components/common/ResponsiveTable.tsx:47-60` |
| 151   | Lote 2 em cartão: Conciliação, Logística Reversa, Exportação e Gerenciamento de Usuários                                                                            | `src/pages/conciliacao/ConciliacaoItensTable.tsx`, `LogisticaReversa.tsx`, `ExportacaoDados.tsx`, `GerenciamentoUsuarios.tsx`                   |
| 154   | CNPJ e CEP abrem teclado numérico; telefone abre teclado de telefone, no cadastro de cliente e de fornecedor                                                        | `src/pages/ClientesForm.tsx:75`, `:123`, `:168`; `src/pages/FornecedoresForm.tsx:43`, `:88`, `:121`                                             |
| 155   | Botão padrão e botão de ícone têm 44px de altura e largura mínima no toque; `Select` e itens de lista também                                                        | `src/components/ui/button.tsx:32`, `:36`; `src/components/ui/select.tsx:20`, `:108`; `src/components/ui/dialog.tsx:176`                         |
| 158   | O conteúdo não fica sob a barra inferior: espaçamento de 6rem + área segura no celular e volta ao normal no desktop; ajuda de rolagem ajustada                      | `src/components/layout/MainLayout.tsx:85`; `src/index.css:464-467`                                                                              |
| 162   | O gesto de voltar respeita `data-no-swipe`, e o mapa é montado por `MapaUtilizavel`, que já declara o atributo                                                      | `src/hooks/ui/useTouchGestures.ts:15`; `src/components/common/MapaUtilizavel.tsx:32`                                                            |
| 163   | Deslizar da borda esquerda abre o mesmo menu do botão                                                                                                               | `src/components/layout/MainLayout.tsx:58` (`useTouchGestures`)                                                                                  |
| 168   | Playwright cobre 360px, 768px e 1280px, com barra inferior visível, menu lateral oculto e nenhuma rolagem lateral                                                   | `tests/e2e/viewports.spec.ts:25`, `:36-42`                                                                                                      |
| 197   | Linha de base de navegação registrável e indicadores calculados sobre ela                                                                                           | `src/features/telemetria/LinhaDeBaseNavegacao.tsx`, `indicadores.ts` (6 indicadores), `AdminTelemetria.tsx:232`                                 |
| 198   | Comparação por versão: cada etapa entregue é marcada e comparada com a semana seguinte                                                                              | `src/features/telemetria/marcos.ts`, `useMarcosNavegacao.ts`, `ComparacaoPorEtapa.tsx`                                                          |

### Evidência — etapa 146 (leitor de tela nas listagens)

| Arquivo                                             | Trecho                                                             | O que entrega                                                                                               |
| --------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `src/components/common/ResponsiveTable.tsx:81-91`   | `useLiveRegionOpcional()` + `useEffect` sobre `total`/`carregando` | toda listagem que usa o componente anuncia "N resultados na lista" quando o filtro ou a página mudam        |
| `src/components/accessibility/LiveRegion.tsx:61-73` | `useLiveRegionOpcional()`                                          | variante que não lança exceção fora do provider, então tabela em teste ou tela pública continua funcionando |
| `src/components/accessibility/LiveRegion.tsx:17-45` | `role="status"`/`role="alert"`                                     | anúncio lido sem mover o foco                                                                               |
| `src/components/common/ResponsiveTable.test.tsx`    | 9 testes verdes                                                    | listagem, vazio, carregando e erro preservados                                                              |

Cabeçalhos já eram anunciados por `<th scope="col">` do `TableHeader`; a contagem e a mudança de página são o que faltava. **NÃO VERIFICADO**: leitura real por NVDA/VoiceOver — sem operador de leitor de tela nesta sessão.

### Evidência — etapas 144, 145, 147 e 148 (teclado na operação)

| Etapa | Arquivo                                                                                          | O que entrega                                                                                     |
| ----- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| 144   | `src/hooks/ui/useLinhasNavegaveis.ts:28-67`                                                      | setas, Home/End, Enter abre e Espaço marca; só age quando a linha tem o foco                      |
| 144   | `src/pages/CentralRastreamento.tsx:409-414`                                                      | `onRowClick` abre o detalhe e `onSelecionar` marca a remessa na fila                              |
| 144   | `src/pages/LogisticaReversa.tsx:333`                                                             | Enter abre o registro da reversa                                                                  |
| 144   | `src/hooks/ui/useLinhasNavegaveis.test.tsx:38-70`                                                | 4 testes: setas, Home/End, Enter/Espaço e tecla dentro de botão                                   |
| 145   | `src/hooks/ui/useAcoesDeListagem.ts:27-53`                                                       | N novo, E exportar e F vai ao filtro; desligado ao digitar, com diálogo aberto ou com modificador |
| 145   | `src/hooks/ui/useAcoesDeListagem.test.tsx:19-66`                                                 | 4 testes das teclas e das proteções                                                               |
| 145   | `src/pages/Coletas.tsx:191`, `Envios.tsx:376`, `Ocorrencias.tsx:135`, `LogisticaReversa.tsx:158` | ligado nas 4 listagens de operação                                                                |
| 145   | `src/hooks/common/useKeyboardShortcuts.ts:96-110`                                                | as três teclas aparecem na ajuda, categoria Listagens                                             |
| 145   | `src/components/common/FilterBar.tsx:75`                                                         | campo de busca marcado para a tecla F achar                                                       |
| 147   | `src/components/ui/dialog.tsx:163-178`                                                           | Radix prende o foco dentro do diálogo e Esc fecha; X com 44px                                     |
| 147   | `src/components/common/DetailDialog.test.tsx:31-50`                                              | título como nome acessível, foco dentro e Esc devolve ao gatilho                                  |
| 148   | `src/components/search/GlobalSearch.cobertura.test.tsx:98`                                       | Ctrl+K abre a busca                                                                               |
| 148   | `src/hooks/common/useKeyboardShortcuts.test.tsx:202-212`                                         | Alt+N não navega com o foco em campo; Ctrl+K segue valendo                                        |
| 148   | `src/components/accessibility/SkipLinks.test.tsx:12`                                             | primeiro Tab alcança os saltos, na ordem                                                          |
| 148   | `src/components/common/DetailDialog.test.tsx:43`                                                 | Esc fecha                                                                                         |

### Evidência — etapas 138 e 149

| Etapa | Arquivo                                                                                   | O que entrega                                                                                                                 |
| ----- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 138   | `src/components/search/GlobalSearch.tsx:189-233`                                          | Ações Rápidas: Nova Coleta, Nova Entrega, Novo Cliente, Novo Fornecedor e Cotar Frete, cada uma abrindo o formulário pela URL |
| 138   | `src/pages/Coletas.tsx:190`, `Envios.tsx:360`, `Clientes.tsx:196`, `Fornecedores.tsx:153` | `?coleta=nova`, `?envio=novo`, `?novo-cliente`, `?novo-fornecedor` abrem o diálogo de criação                                 |
| 138   | `src/components/search/index.ts`                                                          | `SearchCommand.tsx` (e o filtro do `cmdk` que refazia a busca pelo título) não existe mais — substituído pelo `GlobalSearch`  |
| 149   | `src/hooks/ui/use-mobile.tsx:6`                                                           | virou reexport do hook único (`useIsMobile` de `hooks/common/useMediaQuery`)                                                  |
| 149   | `src/hooks/common/useMediaQuery.ts:36`                                                    | `CONSULTA_CELULAR = "(max-width: 767px)"`, alinhado ao `md` do Tailwind — sem mais 767 vs 768                                 |

### Evidência — etapas 156, 164 e 165 (celular e tablet)

| Etapa | Arquivo                                                    | O que entrega                                                                         |
| ----- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 156   | `public/manifest.json:8`                                   | `"orientation": "any"` — o app não fica preso em retrato                              |
| 164   | `src/hooks/ui/usePuxarParaAtualizar.ts`                    | arrastar para baixo mede a distância e dispara recarga ao passar do limite            |
| 164   | `src/components/common/ResponsiveTable.tsx:90`, `:157-180` | listagem mostra seta de "Atualizando…" e chama `onRecarregar`                         |
| 165   | `src/components/layout/AppSidebar.tsx:68-69`               | entre 768px e 1023px a sidebar abre recolhida (modo ícone)                            |
| 165   | `src/components/common/ResponsiveTable.tsx:241`            | no tablet coluna de prioridade 2 só aparece a partir de `lg`, então cabe menos coluna |
| 165   | `src/hooks/common/useMediaQuery.test.ts:174`, `:204`       | testes do `useIsTablet` e do intervalo 768–1023                                       |

### Evidência — etapas 169 e 172 (estado da visão no endereço)

| Etapa | Arquivo                                        | O que entrega                                                                        |
| ----- | ---------------------------------------------- | ------------------------------------------------------------------------------------ |
| 169   | `src/hooks/common/useFiltersNaUrl.ts:8-27`     | busca (`q`) e status (`status`) na URL; busca grava com `replace`, status com `push` |
| 169   | `src/hooks/common/usePaginacaoNaUrl.ts:18`     | página e tamanho na URL; valor igual ao padrão sai do endereço                       |
| 169   | `src/hooks/common/useOrdenacaoNaUrl.ts`        | coluna e direção da ordenação na URL                                                 |
| 169   | `src/hooks/common/useTabNaUrl.ts:9`            | aba na URL; caminho puro abre a primeira                                             |
| 169   | `src/hooks/common/useUrlState.ts:18`           | regra escrita: valor desconhecido abre no padrão, sem erro                           |
| 169   | `src/hooks/common/useDialogQueryParam.ts:13`   | modal de criar/editar na URL                                                         |
| 172   | `src/pages/Clientes.tsx:272-284`               | filtro, ordenação e paginação da lista de clientes no endereço                       |
| 172   | `src/pages/Fornecedores.tsx:235`               | idem para fornecedores                                                               |
| 172   | `src/pages/Transportadoras.tsx:248-253`        | idem para transportadoras                                                            |
| 172   | `src/hooks/common/useFiltersNaUrl.test.tsx:40` | testes do hook (link direto preservado e Voltar do navegador)                        |
| 172   | `src/test/linkDiretoTelas.test.tsx:139-155`    | três telas verificadas abrindo pelo link direto                                      |

### Evidência — etapa 105 (retomada de rascunho)

| Arquivo                                                     | Trecho                                                              | O que entrega                                                                                      |
| ----------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `src/pages/conciliacao/ConciliacaoList.tsx:24-27`, `:78-92` | prop `onRetomar` + botão "Retomar rascunho"/"Retomar de onde parou" | rascunho e conciliação em andamento ganham ação explícita, com teclado                             |
| `src/pages/ConciliacaoFinanceira.tsx:56-66`                 | `retomarConciliacao`                                                | seleciona a conciliação e avisa quantos itens já estavam importados                                |
| `src/pages/ConciliacaoFinanceira.tsx:120-140`               | `SeloRetomada`                                                      | mostra em que ponto parou: conciliados, divergências e pendentes                                   |
| `src/pages/conciliacao/ConciliacaoList.test.tsx`            | 3 testes                                                            | só rascunho/andamento oferecem retomada; clicar devolve a conciliação certa; rótulo muda com itens |

### Evidência — etapas 090 e 093 na cotação de frete (auditoria desta sessão)

O `QuotationForm` guardava o preenchimento num `localStorage` próprio
(`freight-quotation-form`) e o devolvia **em silêncio** no primeiro render: sem
validade, sem limpeza no logout e sem escolha do usuário — o oposto das etapas
090 e 093, que o restante do sistema já cumpria (`useRascunhoFluxo` +
`RetomadaRascunho`).

| O que mudou                                                                                                                           | Onde                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| O formulário inicia vazio e usa o rascunho padrão (`fluxo: "cotacao-frete"`), com validade de 7 dias, por usuário e limpeza no logout | `src/components/freight/QuotationForm.tsx:30-93`         |
| Retomada explícita com "Continuar de onde parei" / "Começar de novo", mostrando quando o rascunho foi salvo                           | `src/components/freight/QuotationForm.tsx:161-173`       |
| Modo compacto (dashboard) não anuncia rascunho: são dois campos                                                                       | `ativo: !compact` em `QuotationForm.tsx:93`              |
| O armazenamento ad-hoc `freight-quotation-form` foi removido                                                                          | idem                                                     |
| 4 testes: não restaura em silêncio, continuar devolve o preenchido, começar de novo descarta, digitar fica guardado                   | `src/components/freight/QuotationForm.rascunho.test.tsx` |

`npx tsc --noEmit` limpo; `npm run lint:budget` 0/0/0; 25 arquivos / 141 testes
verdes (`src/components/freight` + rascunho + coletas).

---

### Evidência das etapas 159, 160 e 166 (auditoria desta sessão)

| Etapa | Onde está implementado                                                                                                                                                                                                                                                    | Verificação                                                                                                                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 159   | `src/components/layout/MobileQuickActions.tsx:29-44` (`useBotaoSomeAoRolar`), `:184-196` (rota devolve ao formulário/busca), `MobileQuickActions.cobertura.test.tsx:117-133`                                                                                              | 7 testes verdes; rótulo do assistente traduzido (`Assistente IA`) e "Nova Coleta" agora abre o formulário via `/coletas?coleta=nova`, a mesma URL usada pela busca (etapa 138) |
| 160   | `src/components/ui/dialog.tsx:219-236` (rodapé `sticky bottom-0` + `env(safe-area-inset-bottom)` + botões em largura total no celular), `:278-292` (`DialogBody` com `overflow-y-auto`), `src/hooks/common/useFocoPrimeiraFalha.ts` usado em `src/pages/Clientes.tsx:292` | Rodapé fixo (080) reforçado para o celular; corpo do diálogo rola separado das ações; primeiro campo com erro recebe o foco (testado em `useFocoPrimeiraFalha.test.tsx`)       |
| 166   | `src/components/scanner/QRScannerModal.tsx` (Radix `Dialog` sobre a rota atual), consumido em `CentralRastreamento.tsx:355`, `Coletas.tsx:937`, `Envios.tsx:728`, `Ocorrencias.tsx:564`, `GestaoBox.tsx:286` e no FAB (`MobileQuickActions.tsx:184`)                      | Leitura nunca troca de rota: o resultado volta para busca, conferência de coleta, formulário de envio, filtro de ocorrências e alocação de box                                 |

### Evidência das etapas 184 e 193 (auditoria desta sessão)

| Etapa | O que foi feito / verificado                                                                                                                                                                                                                                                                                                                   | Onde                                                                                                                              |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 184   | `/analytics` virou `/analises` (rota, registro, menu) e `/analytics` passou a redirecionar; `/audit-trail` → `/auditoria`, `/admin/db-health` → `/admin/saude-banco`, `/admin/quality-gate` → `/admin/portao-qualidade`, `/api-docs` → `/documentacao-api`, `/rate-limit` → `/limite-requisicoes` já redirecionavam. Nenhum link antigo quebra | `src/App.tsx:213,269-273`, `src/lib/routes.ts:44-45,146-147`, `src/components/layout/menuSections.ts:77`                          |
| 193   | Decisão: a navegação é 100% português. Rótulos técnicos consagrados do setor (Dashboard, Kanban, BOX, SLA, OTIF, Webhooks, ADR) e nomes próprios de produto ou parceiro (Nexus, Melhor Envio, Bitrix24, Rodonaves RTE) ficam. "Nexus"/"Tactical" são identidade visual do produto, não nome de tela                                            | `src/components/layout/menuSections.ts:73-204` (todos os `title` em PT-BR), `AppSidebar.tsx:123-138` (marca), `src/lib/routes.ts` |

### Evidência da etapa 109 (auditoria desta sessão)

Lote 2 aplicado: os avisos que ainda mostravam o texto cru do banco passaram a usar `textoDeFalha(acao, erro)`
(`src/lib/mensagensErro.ts:186`) — título do que falhou, explicação em português e o que fazer, com o detalhe
técnico só no fim. Arquivos: `GeoBlockingPanel.tsx:74,106-110`, `useRewardDeliveries.ts:112`,
`useClientWebhooks.tsx:108,124,140,163`, `useLogisticaReversaReal.tsx:137,158`, `useCostAlerts.tsx:312`,
`useCotacoesFrete.tsx:27,36`, `useDespacharCotacao.ts:42`. Ficaram com a mensagem original apenas
`LojaRecompensas.tsx:224` e `IntegracaoBitrix.tsx:208`, onde o texto já é de negócio em português, escrito
pela própria regra (`mensagemDeResgate`) ou já traduzido do código da função.

## Evidência das etapas 115 e 130 (auditoria desta sessão)

**Etapa 115 — carregamento de ação.** Varredura de todos os `<form>` do projeto (9 arquivos:
`Clientes`, `Coletas`, `Envios`, `Fornecedores`, `Transportadoras`, `GerenciamentoUsuarios`,
`ConfiguracaoFrete`, `LojaRecompensas`, `IntegracaoBitrix`): em todos o botão de enviar tem
`disabled` ligado ao estado de pendência (`isPending`/`isLoading`/`loading`/`salvando`), então o
duplo clique ansioso não gera segundo envio. Os 13 botões `onClick → mutate` amostrados (`Despachos`,
`Ocorrencias`, `KanbanEntregas`, `Notificacoes`, `Pendencias`, `Lixeira`, `AlertasCusto`) também
passam `disabled={...isPending}`.

**Etapa 130 — testes de estado.** Dez telas principais com quatro estados cada
(`carregando`, `vazio`, `erro`, `cheio`) em `src/pages/__tests__/*.estados.test.tsx`:
CentralRastreamento, Clientes, Coletas, Envios, Fornecedores, KanbanEntregas, Transportadoras,
Ocorrencias, Despachos e ConciliacaoFinanceira — 42 testes verdes via
`npx vitest run src/pages/__tests__`. O dublê comum vive em `src/test/estadosDeTela.mock.tsx`
(fila por tabela; `Promise` pendente = estado carregando). Efeito de produto: `Despachos` ganhou
estado vazio real ("Nenhum despacho aguardando" + caminho para as coletas) no lugar de quatro
colunas de kanban mudas.

## Evidência da etapa 157 (auditoria desta sessão)

**Barra inferior com destino coerente.** `MobileBottomNav.tsx:64-82` monta as abas e o painel
"Mais" a partir de `menuSections`/`gamificationItems`/`adminItems` (mesmo registro da sidebar, sem
segunda lista digitada à mão), com rótulo curto nas quatro abas fixas (`Início`, `Envios`, `Coletas`,
`Buscar`) e o ícone vindo do próprio registro. A indicação da tela atual usa comparação por prefixo
(`MobileBottomNav.tsx:126-130`), então `/envios/123` continua marcando a aba "Envios", com
`aria-current="page"` na aba (`:230`) e no painel (`:359`). Contrato em
`MobileBottomNav.test.tsx` ("etapa 157"): rota filha marca a aba da área e não marca a de outra área.

### Etapa 152 — lote 3 em andamento (auditoria desta sessão)

Convertidos para `ResponsiveTable` (cartão no celular, tabela no desktop):

- `src/pages/DossieRenegociacao.tsx` — 8 colunas; cartão mostra transportadora, frete médio,
  prazo cumprido e concentração (o que decide renegociar), resto no detalhe.
- `src/components/logistics/TrackingAlertsPanel.tsx` — 5 colunas; cartão mostra tipo, pedido,
  mensagem e o botão "Dar baixa"; data vai para o detalhe.
- `src/components/freight/CotacoesFreteManager.tsx` — 6 colunas; cartão mostra transportadora,
  valor, status e as ações (selecionar/excluir); prazo e data no detalhe.

`src/pages` está limpo de tabela crua (a tela citada na etapa, `GerenciamentoUsuarios.tsx`, já usava
`ResponsiveTable`). Restam 18 componentes de painéis administrativos (`security/`, `integrations/`,
`melhorenvio/`, `admin/TelemetryViewer`, `audit/`, `automation/`, `predictions/`, `labels/`), todos
com 2 a 17 colunas. Próximo lote: `LoginAttemptsLog` (7), `AutomationAuditLogsPanel` (7),
`RuleExecutionLogs` (7), `RateLimitDashboardPanel` (6), `TelemetryViewer` (6).

## Evidência da etapa 129 (auditoria desta sessão)

**Contraste nos elementos de navegação.** `src/index.css` define `--nav-foreground` por tema
(dark `215 25% 72%` na linha 100, claro `215 25% 30%` na 142, alto contraste `0 0% 100%` na 154 e
alto contraste claro `215 16% 10%` na 167) e o Tailwind expõe como `text-nav-foreground`
(`tailwind.config.ts:46`). Contraste calculado pela fórmula WCAG sobre `--background` de cada tema:
escuro 9,05:1 · claro 8,70:1 · alto contraste escuro 21,0:1 · alto contraste claro 17,67:1 — todos
acima dos 4,5:1 exigidos para texto normal. Quem consome o tom: barra inferior, trilha e Voltar
(`contrasteNavegacao.test.ts`, 27 testes verdes junto com os testes de foco e alto contraste), e o
rótulo da barra inferior subiu de 10 para 11 px.

## Executado — etapa 044 · o Voltar exercitado no navegador

`tests/e2e/voltar-filtro.spec.ts`, três casos sobre a listagem de entregas:

1. **Voltar do navegador desfaz o filtro e fica na tela.** Muda o `status` pela `FilterBar`, confere
   que a URL ganhou `status=`, dá `goBack` e exige URL sem `status` e a busca ainda na tela. É a
   etapa 033 vista pelo navegador: `status` grava com `push` (`useFiltersNaUrl.ts`), então o Voltar
   desfaz em vez de sair da página.
2. **Voltar do detalhe devolve a mesma linha.** Filtra, guarda o `data-envio-id` do primeiro cartão,
   abre "Ver Detalhes" e exige `/envios/<id>`; `goBack` e o mesmo `[data-envio-id]` volta a ser
   visível com o `status` ainda na URL.
3. **O filtro sobrevive ao reload** — o link que o operador manda por WhatsApp abre com a mesma fila.
   Para o caso 2 ter alvo estável, dois atributos entraram em produção: `data-envio-id` no cartão de
   entrega (`Envios.tsx`) e o `aria-label` do botão de ações do cartão (antes um botão só de ícone, sem
   nome acessível). A `FilterBar` passou a marcar o seletor de status com `data-filtro-status`, usado
   por todas as telas que herdam o componente.
   O spec roda nos quatro projetos do `playwright.config.ts` (chromium, firefox, webkit e
   mobile-chrome), então a mesma garantia vale no celular.

## Executado — etapa 063 · a regra do modal e da rota

`docs/adr/0018-modal-ou-rota.md` registra o critério: **diálogo** só para tarefa curta (confirmar, escolher,
editar um campo, filtrar) e **rota com o identificador no endereço** para o que dura mais de um minuto,
precisa ser compartilhado por link, é impresso ou tem mais de uma etapa. Diálogo nunca sobre diálogo, e o
estado do diálogo continua vivendo na URL (`useDialogQueryParam`).
A evidência que motivou a regra está no próprio ADR: `/entregas/:id`, `/coletas/:id` e `/ocorrencias/:id`
já existem como rota (`src/lib/routes.ts:123,126,127`) enquanto o diálogo da mesma listagem também abre; e
`MEEtiquetasPanel.tsx:301` e `CotacaoMultiCanal.tsx:1926` mantêm `DialogContent` de `max-w-4xl`, onde o
operador passa minutos sem poder mandar o link para um colega.
O índice `docs/adr/README.md` estava desatualizado (parava na 0007): passou a listar as 22 decisões do
diretório, incluindo as duas ADRs 0017 de frentes diferentes.

## Executado parcialmente — etapa 106 · testes dos fluxos

A etapa pede quatro casos por fluxo (avançar, voltar sem perder dado, sair com confirmação,
retomar rascunho). O que já está coberto, verde, e o que resta:

| Fluxo                                                                                            | Teste                                                                                                                           | Casos cobertos                                                                                                                                   |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Agendar coleta                                                                                   | `src/components/coletas/PickupDialog.rascunho.test.tsx` (novo, 5) + `PickupDialog.test.tsx` + `PickupDialog.cobertura.test.tsx` | avançar (insert), sair com confirmação, retomar rascunho, "Começar de novo", digitação posterior volta a gravar, edição não anuncia rascunho     |
| Cotação multicanal                                                                               | `src/pages/CotacaoMultiCanal.rascunho.test.tsx` (novo, 4)                                                                       | digitar grava rascunho por usuário, reabrir avisa sem preencher sozinho, "Continuar de onde parei" repõe origem/destino, "Começar do zero" apaga |
| Reset de senha                                                                                   | `src/pages/AprovacaoResetSenha.test.tsx` (novo, 3)                                                                              | etapa atual visível, Rejeitar grava motivo e fecha, Cancelar não grava                                                                           |
| Conciliação                                                                                      | `src/pages/conciliacao/ConciliacaoList.test.tsx`                                                                                | retomada só para rascunho/em andamento                                                                                                           |
| Falta: conferência de coleta (`PickupConference`) e importação em massa não têm teste de página; |
| os fluxos sem rascunho (MFA, onboarding) não precisam dos quatro casos.                          |
