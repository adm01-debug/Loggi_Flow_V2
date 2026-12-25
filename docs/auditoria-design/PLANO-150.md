# PLANO DE 150 ETAPAS DE REFINAMENTO

Cada etapa cabe em uma sessão, uma branch e uma PR. Padrão: [`PADRAO-ALVO.md`](PADRAO-ALVO.md). Provas e medidas: [`AUDITORIA.md`](AUDITORIA.md).

**Como executar.** Siga a ordem dos números: nenhuma etapa depende de outra com número maior. Leia a etapa inteira, confira a evidência no
código atual (as linhas são da `main` em `e537834` e podem ter andado), faça só a mudança descrita e cumpra o aceite. As trocas em
massa (as etapas da onda 3 que mexem em mais de 100 arquivos) vão uma por vez, nunca em paralelo. Medida em pixel é de tela aberta
no navegador na largura citada. Ao terminar, troque `[ ]` por `[x]`.

**Escolha.** Dos 405 achados levantados, 3 caíram e 7 eram defeito de regra ou dado. Os repetidos foram unidos. Entraram aqui todos os de
impacto alto e 16 de impacto médio que mudam o sistema inteiro. O resto está no Backlog.

## Índice por onda

| Onda                            |  Etapas | De   | Até  |
| ------------------------------- | ------: | ---- | ---- |
| 1 Quebras de design             |      32 | E001 | E032 |
| 2 Fundação                      |       9 | E033 | E041 |
| 3 Fontes e proporções globais   |      10 | E042 | E051 |
| 4 Componentes base              |      16 | E052 | E067 |
| 5 Telas das tarefas frequentes  |      37 | E068 | E104 |
| 6 Demais telas                  |       2 | E105 | E106 |
| 7 Estados e retorno             |      18 | E107 | E124 |
| 8 Navegação e acessibilidade    |       7 | E125 | E131 |
| 9 Responsivo, textos e formatos |      17 | E132 | E148 |
| 10 Blindagem                    |       2 | E149 | E150 |
| **Total**                       | **150** |      |      |

A onda 6 é curta de propósito: os achados das telas de uso eventual têm impacto médio ou baixo e ficaram no Backlog.

Impacto: 134 alto, 16 médio, 0 baixo. Esforço: 83 pequeno, 58 médio, 9 grande. Risco: 5 alto, 38 médio, 107 baixo. Tipo: 83 Correção, 39 Ajuste, 28 Padronização.

## As 15 primeiras, se só der para fazer 15

1. E001: Devolver a cor primária ao sistema para quem está logado (devolve a cor ao botão principal em todas as telas)
1. E002: Mostrar os dados do envio na janela de detalhe em Envios (hoje a ficha do envio abre vazia)
1. E003: Devolver espaço ao menu principal dentro da lateral (o menu do dia a dia volta a aparecer para o administrador)
1. E004: Fazer caber o cabeçalho em 1366 e baixar para 56 px (busca, avisos e usuário cabem no notebook)
1. E007: Fazer o topo do formulário de coleta caber no celular e soltar o botão Urgente do X (dá para abrir coleta pelo celular)
1. E009: Dar leitura ao botão Novo envio em Envios (o botão mais usado da tela está ilegível)
1. E015: Fazer a lupa e os outros ícones aparecerem dentro dos campos (os campos de busca voltam a ter lupa)
1. E017: Impedir que o conteúdo do modal passe da largura da tela no celular (janelas deixam de sair da tela no celular)
1. E023: Juntar os avisos de atraso em um só (um aviso no lugar de nove)
1. E024: Acabar com o carregamento sem fim do Início, de Custos e do Dossiê (Início, Custos e Dossiê voltam a mostrar números)
1. E027: Fazer o mapa aparecer no celular em Mapa de Rotas (o mapa aparece no celular)
1. E033: Usar 16 px como base do texto e respeitar o tamanho escolhido pela pessoa (todo texto fica legível)
1. E036: Dar contraste ao texto sobre azul, verde, vermelho e amarelo (texto legível sobre todas as cores)
1. E073: Remover informações falsas do rastreamento da entrega (tira informação falsa da tela que se mostra ao cliente)
1. E108: Oferecer criar o primeiro registro em Coletas, Envios e Fretes Internos vazios (o banco está quase vazio: é a tela que se vê hoje)

As 15 fecham entre si: nenhuma depende de etapa de fora da lista.

## Etapas

### Onda 1: Quebras de design

#### E001 — Devolver a cor primária ao sistema para quem está logado

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A preferência grava #ea384c em --primary, que só aceita H S L. Medido: bg-primary vira transparente e text-primary vira quase branco rgb(225,231,239).
- Usuário percebe: O botão principal, as chaves ligadas, a opção escolhida e o item ativo do menu aparecem na cor azul do sistema.
- Evidência: `src/features/preferences/hooks/useUserPreferences.ts:214`, `src/features/preferences/hooks/useUserPreferences.ts:28`, `src/features/preferences/components/PreferencePanel.tsx:333`, `src/features/preferences/components/PreferencePanel.tsx:334`, `src/index.css:70` (5 pontos)
- Mudança: Em useUserPreferences.ts: 1) linha 28, padrão "#ea384c" → "#0ea5e9"; 2) em `mesclar`, valor salvo "#ea384c" (padrão antigo) vira "#0ea5e9"; 3) linha 214, setProperty("--primary", accentColor) → se a cor for "#0ea5e9", removeProperty de --primary e de --primary-foreground, para valer o token de src/index.css; nas outras cores, converter o #hex para "H S% L%", gravar em --primary e gravar em --primary-foreground o valor de maior contraste entre "0 0% 100%" e "222 47% 4%". No PreferencePanel.tsx, apagar a amostra "#ea384c" (linha 333) e renomear "Cyber Blue" (linha 334) para "Azul do sistema", que passa a ser a primeira da fila. No tema escuro de src/index.css, linha 71, `--primary-foreground: 0 0% 100%` → `222 47% 4%`. O tema claro fica com branco.
- Arquivos: `src/features/preferences/hooks/useUserPreferences.ts`, `src/features/preferences/components/PreferencePanel.tsx`, `src/index.css`
- Aceite: No tema escuro, logado com a preferência padrão, getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() é "199 89% 48%" (hoje "#ea384c"). Com qualquer outra amostra, o valor casa com /^\d+(\.\d+)? \d+(\.\d+)?% \d+(\.\d+)?%$/. Nos dois casos um elemento bg-primary tem fundo diferente de rgba(0,0,0,0). No tema escuro com a preferência padrão, o texto de um botão bg-primary tem contraste de 4,5 ou mais com o fundo.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [x]

#### E002 — Mostrar os dados do envio na janela de detalhe em Envios

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A janela abre só com a palavra "Entrega": 672x117 px vazios em 1366 e tela inteira vazia em 375. Acontece pelo link e também pelo menu "Ver Detalhes" (testado nos dois caminhos).
- Usuário percebe: Quem clica em Ver Detalhes, ou abre o link recebido, vê número, cliente, endereço e comprovante do envio.
- Evidência: `src/pages/Envios.tsx:392`, `src/pages/Envios.tsx:395`, `src/pages/Envios.tsx:462`, `src/pages/Envios.tsx:1095`, `src/pages/Envios.tsx:1338`, `src/pages/Envios.tsx:1342`, `src/pages/Envios.tsx:1345`, `src/lib/rotasComElemento.ts:124` (8 pontos)
- Mudança: A janela lê `sel`, gravado só no clique e perdido quando a rota troca de /envios para /envios/:id → a janela lê um registro `detalhe`, achado em `list` por `idSelecionada`. Como a lista traz só os 500 mais recentes (linha 462), quando o id não estiver nela uma consulta com os mesmos campos e `.eq("id", idSelecionada).is("deleted_at", null).maybeSingle()` busca o registro. Enquanto carrega: Skeleton no lugar do conteúdo e título "Envio". Sem registro: texto "Envio não encontrado" e botão "Voltar para Envios", que navega para /envios. `sel` fica só para a exclusão (linhas 1152 e 1450).
- Arquivos: `src/pages/Envios.tsx`
- Aceite: Em 1366 e 375, abrir /envios/<id> pelo link e pelo menu "Ver Detalhes" mostra número, cliente e endereço (hoje só a palavra "Entrega"). Com id inexistente aparece "Envio não encontrado" e o botão leva para /envios.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [x]

#### E003 — Devolver espaço ao menu principal dentro da lateral

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O bloco Admin tem 17 itens fixos fora da área que rola. Em 1366x768 sobram 28 px para 829 px de menu; Assistente e Configurações ficam fora da tela. Em 1920x1080 sobram 172 px.
- Usuário percebe: Coletas, Envios e as demais telas do dia voltam a aparecer no menu de quem é administrador.
- Evidência: `src/components/layout/AppSidebar.tsx:399`, `src/components/layout/AppSidebar.tsx:408`, `src/components/layout/AppSidebar.tsx:227`, `src/components/layout/AppSidebar.tsx:128`, `src/components/layout/AppSidebar.tsx:220`, `src/components/layout/AppSidebar.tsx:395`, `src/components/layout/menuSections.ts:220` (7 pontos)
- Mudança: Bloco Admin `shrink-0` fora do <nav> (linhas 397 a 435) → última seção recolhível "Administração" dentro do <nav> rolável, com o mesmo Collapsible das outras seções, só para isAdmin e fechada por padrão. `secaoDaRota` (linha 76) passa a procurar também em `adminItems`, para a seção abrir sozinha nas telas dela. Logo `p-8` (linha 128) → `h-[56px] px-4`, com o quadrado do ícone de `w-12 h-12` para `w-8 h-8` e sem a linha "Nexus Edition". Apagar os dois degradês absolutos (linhas 220 e 395), que encobrem itens da lista. A lista `adminItems` continua exportada de menuSections.ts, porque o menu do celular e o Mapa do Site a usam.
- Arquivos: `src/components/layout/AppSidebar.tsx`
- Aceite: Em 1366x768 como administrador, #sidebar-menu tem clientHeight de 400 px ou mais (hoje 28) e o link Configurações tem bottom menor ou igual a innerHeight. Abrir /auditoria deixa a seção Administração aberta.
- Impacto: A · Esforço: M · Risco: M
- Depende de: —
- Status: [ ]

#### E004 — Fazer caber o cabeçalho em 1366 e baixar para 56 px

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Em 1366 o cabeçalho tem 1126 px e o conteúdo mede 1359: sobram 233 px fora. Título com largura 0, busca com 30 px de altura escondida, avisos em x=1364 e usuário em x=1415. Também corta em 1024, 1440 e 1536.
- Usuário percebe: Título, busca, avisos e menu do usuário ficam sempre à vista no notebook mais comum.
- Evidência: `src/components/layout/Header.tsx:83`, `src/components/layout/Header.tsx:91`, `src/components/layout/Header.tsx:172`, `src/components/layout/Header.tsx:180`, `src/components/layout/Header.tsx:187`, `src/components/layout/Header.tsx:213`, `src/components/layout/Header.tsx:225` (7 pontos)
- Mudança: Linha 83: `h-14 sm:h-20` → `h-[56px]` (em px porque a base do texto ainda é 14 px até E033) e padding → `px-4`. Mover RealtimeStatus e SystemPulse (linhas 180 a 183) para uma linha logo abaixo de TelemetriaCabecalho em src/pages/AdminTelemetria.tsx. Apagar as pílulas de XP, moedas e dias (linhas 186 a 207): XP e moedas já estão no cartão do menu lateral e os dias no perfil. Ordem final: voltar, título, busca (`min-w-0 flex-1 max-w-[400px]`), copiar link só com ícone (o aria-label já existe), ajuste de avisos de SLA, avisos operacionais, avisos pessoais, usuário. Abaixo de xl o botão do usuário mostra só o avatar. No teste, trocar a espera por realtime-status, system-pulse, XP, moedas e dias pela ausência deles.
- Arquivos: `src/components/layout/Header.tsx`, `src/components/layout/Header.cobertura.test.tsx`, `src/pages/AdminTelemetria.tsx`
- Aceite: Em 1024, 1366, 1440 e 1536 de largura: header.scrollWidth <= header.clientWidth, altura do header 56 px, título com largura maior que 0 e botão do usuário com right <= innerWidth.
- Impacto: A · Esforço: M · Risco: M
- Depende de: —
- Status: [x]

#### E005 — Endireitar os indicadores do início e parar de cortar números e rótulos

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O cartão nasce girado 5° e -5°; em 1366 o '0' de 52,5 px perde a borda direita e a etiqueta some atrás do ícone; em 375 'OBJETIVO: 100' é cortado.
- Usuário percebe: Os quatro cartões do início ficam retos e a pessoa lê o número e a meta inteiros, no computador e no celular.
- Evidência: `src/components/dashboard/KPICard.tsx:123`, `src/components/dashboard/KPICard.tsx:124`, `src/components/dashboard/KPICard.tsx:185`, `src/components/dashboard/KPICard.tsx:212`, `src/components/dashboard/KPICard.tsx:270`, `src/components/dashboard/KPICard.tsx:298`, `src/components/dashboard/KPICard.tsx:309` (7 pontos)
- Mudança: Apagar rotateX, rotateY, mouseX e mouseY (linhas 120 a 124), o `style` da linha 185 e o import de useSpring (linha 4); x e y ficam, porque o brilho da linha 200 os usa. Apagar o bloco da etiqueta 'Nexus_Protocol' (linhas 210 a 214). Número (linha 270): `bg-gradient-to-br from-white via-white to-white/40 bg-clip-text text-transparent italic` → `text-foreground`, no mesmo tamanho (o tamanho muda em E075). Linha 298: `flex justify-between items-end` → `flex flex-wrap items-end justify-between gap-2`. Linha 309: 'OBJETIVO: {target}' → 'Objetivo: {target}', com `whitespace-nowrap` e sem `uppercase tracking-widest`.
- Arquivos: `src/components/dashboard/KPICard.tsx`
- Aceite: `grep -cE 'rotate[XY]|bg-clip-text|Nexus_Protocol' src/components/dashboard/KPICard.tsx` retorna 0 (hoje 5). Em 1366 e 375 a borda direita de cada texto do cartão fica dentro do cartão (hoje em 375 'OBJETIVO: 100' termina em x=211 e o cartão em x=177).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E006 — Tirar do mapa do início os painéis e enfeites que cobrem botões e entregas

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O painel 'Nexus_Core_AI' (288 px) cobre botões e mapa em 1366 e dois terços do bloco em 375; a telemetria cai sobre os filtros, 'S_1' a 'S_5' sobre a lista, e o botão TERMINAL_V4 fica fixo por cima da página.
- Usuário percebe: A pessoa toca em todos os filtros e botões do mapa e vê as entregas sem nada por cima, também no celular.
- Evidência: `src/components/map/MapIntelligenceOverlay.tsx:41`, `src/components/dashboard/LogisticsMapWidget.tsx:1117`, `src/components/dashboard/LogisticsMapWidget.tsx:285`, `src/components/map/CinematicHUD.tsx:40`, `src/components/map/CinematicHUD.tsx:80`, `src/components/map/CinematicHUD.tsx:95`, `src/components/map/TacticalTerminal.tsx:75`, `src/components/dashboard/LogisticsMapWidget.tsx:1115`, `src/components/dashboard/LogisticsMapWidget.tsx:1116` (9 pontos)
- Mudança: Em LogisticsMapWidget.tsx, apagar <TacticalTerminal />, <CinematicHUD /> e <MapIntelligenceOverlay /> (linhas 1115 a 1117) e os três imports (linhas 67 a 69). Apagar os arquivos que ficam sem uso: TacticalTerminal.tsx, MapIntelligenceOverlay.tsx, useMapIntelligence.ts e os testes deles. CinematicHUD.tsx fica, porque o Mapa de Rotas o usa. Tirar os três vi.mock desses componentes dos testes do widget.
- Arquivos: `src/components/dashboard/LogisticsMapWidget.tsx`, `src/components/dashboard/LogisticsMapWidget.filtros.cobertura.test.tsx`, `src/components/dashboard/LogisticsMapWidget.paineis.cobertura.test.tsx`, `src/components/dashboard/LogisticsMapWidget.selecao.cobertura.test.tsx`, `src/components/map/TacticalTerminal.tsx`, `src/components/map/TacticalTerminal.cobertura.test.tsx`, `src/components/map/MapIntelligenceOverlay.tsx`, `src/hooks/logistics/useMapIntelligence.ts`, `src/hooks/logistics/useMapIntelligence.cobertura.test.tsx`
- Aceite: `grep -cE '<(TacticalTerminal|CinematicHUD|MapIntelligenceOverlay)' src/components/dashboard/LogisticsMapWidget.tsx` retorna 0 (hoje 3) e `grep -rlE 'TacticalTerminal|useMapIntelligence' src` não lista nada. Em 375, elementFromPoint no centro de cada botão do bloco devolve o próprio botão.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E007 — Fazer o topo do formulário de coleta caber no celular e soltar o botão Urgente do X

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Em 375 px o formulário tem 550 px de largura para 373 de tela (540 na edição). O título e os três botões do topo não quebram linha e empurram campos e rodapé para fora. Em 1366 px o botão "Urgente" fica sob o X de fechar, que ocupa 44x44 px no canto direito.
- Usuário percebe: No celular a pessoa preenche a coleta sem arrastar para o lado e marca Urgente sem esbarrar no botão de fechar.
- Evidência: `src/components/coletas/PickupDialog.tsx:361`, `src/components/coletas/PickupDialog.tsx:372`, `src/components/coletas/PickupDialog.tsx:391` (3 pontos)
- Mudança: Linha 360: DialogHeader `mb-8` → `mb-8 pr-12`, que reserva o canto do X. Linha 361: `flex items-center justify-between` → `flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`. Linha 372: grupo de tipo `flex items-center gap-2 ... rounded-full` → `flex flex-wrap items-center gap-2 ... rounded-xl`.
- Arquivos: `src/components/coletas/PickupDialog.tsx`
- Aceite: Em 375x812, na janela Nova coleta e na de edição, scrollWidth é menor ou igual a clientWidth (hoje 550 e 540 para 373). Em 1366, os retângulos dos botões Urgente e Fechar não se cruzam.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E008 — Separar as abas sobrepostas nas janelas de coleta e despacho no celular

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Em 375 px as 6 abas da janela da coleta dividem 320 px, 49 px cada, e "Detalhes", "Conferência", "Itens" e "Custos" ficam um por cima do outro. Na janela do despacho as 4 abas têm 75 px cada: "Histórico_Logs" e "Comprovante" se sobrepõem e a última sai da caixa.
- Usuário percebe: No celular a pessoa lê o nome de cada aba e toca na que quer abrir, deslizando a fileira para o lado.
- Evidência: `src/components/coletas/PickupDetailsDialog.tsx:454`, `src/components/coletas/PickupDetailsDialog.tsx:455`, `src/components/shipping/ExpeditionDetailsDialog.tsx:242`, `src/components/shipping/ExpeditionDetailsDialog.tsx:259`, `src/components/shipping/ExpeditionDetailsDialog.tsx:265` (5 pontos)
- Mudança: Nas duas TabsList: `grid w-full` → `flex w-full justify-start overflow-x-auto sm:grid`. Colunas só a partir de sm: `grid-cols-6` e `grid-cols-5` (PickupDetailsDialog, linha 455) → `sm:grid-cols-6` e `sm:grid-cols-5`; `grid-cols-4` (ExpeditionDetailsDialog, linha 242) → `sm:grid-cols-4`. Em cada TabsTrigger das duas janelas, acrescentar `shrink-0 max-sm:min-h-[44px] max-sm:px-3`.
- Arquivos: `src/components/coletas/PickupDetailsDialog.tsx`, `src/components/shipping/ExpeditionDetailsDialog.tsx`
- Aceite: Em 375 px, na janela da coleta e na do despacho, cada aba tem scrollWidth menor ou igual a clientWidth e altura de 44 px ou mais, e os retângulos das abas não se cruzam.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E009 — Dar leitura ao botão Novo envio em Envios

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O texto é preto sobre fundo quase preto: contraste 1,05 para 1 (mínimo 4,5), nas três larguras. Além da cor de fundo que falta (E001), a tela força `text-black`.
- Usuário percebe: O botão Novo envio aparece em azul, com texto legível, e a pessoa acha na hora por onde começar.
- Evidência: `src/pages/Envios.tsx:825`, `src/pages/Envios.tsx:819` (2 pontos)
- Mudança: Linha 825: apagar o className inteiro (`h-14 px-8 rounded-2xl bg-primary text-black ... shadow-primary/20`). O Button fica com `size="lg"` e a variante default, que já traz `text-primary-foreground`. Texto "Novo Envio" → "Novo envio".
- Arquivos: `src/pages/Envios.tsx`
- Aceite: `grep -c "text-black" src/pages/Envios.tsx` retorna 0 (hoje 1). Em 1366, no botão, getComputedStyle dá color igual a --primary-foreground e backgroundImage diferente de none. O contraste de 4,5 se completa em E036, que escurece esse token.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E001
- Status: [ ]

#### E010 — Corrigir cortes e sobreposições no cartão da coleta

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Em 375 a linha de etiquetas não quebra, chega a x=493 e corta "Urgente" e "Atraso_SLA". Em 1366 "VOLUMES" sai 22 px da caixa e cobre o status, e o código quebra em 3 linhas. O endereço aparece como "RUA..." mesmo em 1920, com cerca de 1000 px livres.
- Usuário percebe: A pessoa vê no celular quais coletas são urgentes ou atrasadas e lê código, endereço e volumes sem um texto por cima do outro.
- Evidência: `src/pages/Coletas.tsx:1033`, `src/pages/Coletas.tsx:1034`, `src/pages/Coletas.tsx:1035`, `src/pages/Coletas.tsx:1059`, `src/pages/Coletas.tsx:1070`, `src/pages/Coletas.tsx:1075`, `src/pages/Coletas.tsx:1103` (7 pontos)
- Mudança: Linha 1033: div sem classe → `min-w-0 flex-1`. Linha 1034: `flex items-center gap-3` → `flex flex-wrap items-center gap-2`. Código (linha 1035): acrescentar `whitespace-nowrap shrink-0`. Caixa de dados (linha 1070): `sm:grid-cols-3 gap-6` → `sm:grid-cols-[minmax(0,1fr)_auto_auto] gap-4`. Bloco do endereço (linha 1071): acrescentar `min-w-0`; texto (linha 1075) `truncate max-w-[150px]` → `min-w-0 flex-1 truncate`, com `title` do endereço completo. Data (linha 1083) e volumes (linha 1103): acrescentar `whitespace-nowrap`.
- Arquivos: `src/pages/Coletas.tsx`
- Aceite: Em 375 nenhuma etiqueta tem right maior que o do cartão (hoje x=493). Em 375 e 1366 o código fica em uma linha e os retângulos dos textos não se cruzam. O texto do endereço tem ao menos 150 px em 1366 e 280 px em 1920.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E011 — Fazer caber abas e etapas no celular na Central e no rastreamento da entrega

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Em 375 px as abas passam da borda (área principal mede 505 px na central e 453 px no rastreamento) e os rótulos "Em transferência" e "Saiu para entrega" se misturam.
- Usuário percebe: No celular a pessoa alcança todas as abas e lê em que etapa a entrega está.
- Evidência: `src/pages/CentralRastreamento.tsx:403`, `src/pages/CentralRastreamento.tsx:407`, `src/pages/RastreamentoRealTime.tsx:483`, `src/pages/RastreamentoRealTime.tsx:501`, `src/pages/RastreamentoRealTime.tsx:523`, `src/pages/RastreamentoRealTime.tsx:528` (6 pontos)
- Mudança: CentralRastreamento: Tabs (linha 403) recebe `w-full min-w-0 md:w-auto` e TabsList (linha 407) `w-full justify-start overflow-x-auto`, com `shrink-0` em cada aba. RastreamentoRealTime: linha 523 `flex items-center justify-between` → `flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`; TabsList (linha 528) recebe `grid w-full grid-cols-2 sm:inline-flex sm:w-auto`; etapas (linha 483) `grid-cols-4` → `grid-cols-1 sm:grid-cols-4`; texto da etapa (linha 501) `text-xs font-black uppercase tracking-widest` → `text-xs font-medium`.
- Arquivos: `src/pages/CentralRastreamento.tsx`, `src/pages/RastreamentoRealTime.tsx`
- Aceite: Em 375 px, main.scrollWidth é igual a main.clientWidth nas duas telas (hoje 505 e 453) e os retângulos dos rótulos de etapa não se cruzam.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E012 — Respeitar a posição pedida pelos botões flutuantes

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O Button junta "relative overflow-hidden" depois da classe de quem chama e anula absolute e fixed. "Algo confuso?" vira relative e empurra o app 36 px (44 px no celular); o próprio botão fica em x=-14, y=-21, fora da tela.
- Usuário percebe: A tela volta a começar no topo, sem faixa preta, e o botão de ajuda, o olho da senha, o recolher do menu e o enviar do assistente voltam ao lugar.
- Evidência: `src/components/ui/button.tsx:230`, `src/components/ui/button.tsx:244`, `src/components/layout/CanalConfuso.tsx:52`, `src/App.tsx:146`, `src/components/layout/AppSidebar.tsx:154`, `src/components/ai/AIAssistant.tsx:407`, `src/pages/auth/AuthFormPanel.tsx:251` (7 pontos)
- Mudança: cn(buttonVariants({ variant, size, className }), "relative overflow-hidden", …) → cn("relative overflow-hidden", buttonVariants({ variant, size }), className, …), nas duas ocorrências (linhas 228 a 231 e 242 a 247). As classes de isSuccess e isError continuam por último.
- Arquivos: `src/components/ui/button.tsx`
- Aceite: Em /coletas a 1366, o header tem top 0 (hoje 36) e o botão "Algo confuso?" tem position fixed e fica inteiro dentro da janela. Em /auth o botão Mostrar senha tem position absolute e fica dentro do campo.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

#### E013 — Impedir que o gesto de abrir o menu também volte de tela

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Dois ouvintes escutam o mesmo deslize da borda esquerda. Um abre o menu com 60 px, o outro volta de tela com 120 px. Medido: em /coletas o menu abre e 400 ms depois a tela volta para /envios e o menu some.
- Usuário percebe: Puxar o menu no celular só abre o menu: a pessoa continua na tela em que estava.
- Evidência: `src/hooks/ui/useTouchGestures.ts:35`, `src/hooks/ui/useTouchGestures.ts:39`, `src/hooks/ui/useGestoBordaEsquerda.ts:40`, `src/components/layout/MainLayout.tsx:70`, `src/components/layout/MainLayout.tsx:73` (5 pontos)
- Mudança: Tirar a chamada (linha 70) e o import (linha 18) de useTouchGestures no MainLayout, apagar src/hooks/ui/useTouchGestures.ts e a linha 156 de src/hooks/index.ts, e tirar o vi.mock dele dos dois testes. O gesto da borda abre só o menu; voltar fica no botão da barra inferior. No comentário de MapaUtilizavel.tsx (linha 6), "gesto de voltar (useTouchGestures)" → "gesto de abrir o menu (useGestoBordaEsquerda)". Na ADR 0016, trocar o item "Gesto nativo" (linha 32) por "O gesto da borda esquerda abre o menu (etapa 163) e não volta de tela" e, na linha 41, "teclado, botão e gesto levam" por "teclado e botão levam".
- Arquivos: `src/components/layout/MainLayout.tsx`, `src/hooks/ui/useTouchGestures.ts`, `src/hooks/index.ts`, `src/components/common/MapaUtilizavel.tsx`, `src/components/layout/MainLayout.onboarding.test.tsx`, `src/components/layout/MainLayout.outlet.test.tsx`, `docs/adr/0016-navegacao-voltar.md`
- Aceite: Em 375, deslizar de x=4 a x=240 em /coletas mantém a URL e deixa #menu-celular-lateral aberto após 2 s. `grep -rl useTouchGestures src | wc -l` retorna 0 (hoje 6).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E014 — Encaixar avisos e assistente na largura da tela

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Em 375 px, o painel pessoal tem 420 px e o de alertas 380 px: passam 45 e 5 px da borda. O assistente tem 400 px, começa em x=-25 e corta o texto à esquerda. No computador ele pede 540 px, mas o limite sm:max-w-sm do Sheet o prende e os atalhos saem cortados ("Otimizar Cus").
- Usuário percebe: Todos os botões e textos desses painéis cabem na tela, no celular e no computador.
- Evidência: `src/components/notifications/UserNotificationCenter.tsx:284`, `src/components/notifications/NotificationCenter.tsx:167`, `src/components/layout/MobileQuickActions.tsx:195`, `src/components/layout/AppSidebar.tsx:460`, `src/components/ui/sheet.tsx:41` (5 pontos)
- Mudança: UserNotificationCenter w-[420px] e NotificationCenter w-[380px] viram w-[min(24rem,calc(100vw-1rem))], com collisionPadding={8} no PopoverContent. No SheetContent do assistente, em MobileQuickActions e em AppSidebar, w-[400px] sm:w-[540px] p-0 vira w-full sm:max-w-[540px] p-0.
- Arquivos: `src/components/notifications/UserNotificationCenter.tsx`, `src/components/notifications/NotificationCenter.tsx`, `src/components/layout/MobileQuickActions.tsx`, `src/components/layout/AppSidebar.tsx`
- Aceite: Em 375 de largura os dois painéis de aviso têm left >= 0 e right <= 375, e o assistente tem x=0 e largura 375. Em 1366 o assistente mede 540 px de largura.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E015 — Fazer a lupa e os outros ícones aparecerem dentro dos campos

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O Input tem fundo próprio e `relative z-0`, e cobre o ícone posicionado antes dele. São 28 pontos em 18 arquivos (medido em 2026-12-25; o de src/pages/MapaSite.tsx não casa com o grep do aceite porque o ícone tem `aria-hidden` depois do `className`): a lupa, o cadeado e o envelope somem e sobra um recuo vazio. Em /auth o ícone ainda aparece porque o fundo é translúcido.
- Usuário percebe: A lupa, o cadeado e o envelope aparecem dentro dos campos e a pessoa reconhece de longe onde buscar.
- Evidência: `src/components/ui/input.tsx:110`, `src/components/ui/input.tsx:8`, `src/components/ui/input.tsx:90`, `src/pages/NotFound.tsx:157`, `src/pages/ResetPassword.tsx:165`, `src/pages/auth/AuthForgotPassword.tsx:84`, `src/pages/RastreamentoPublico.tsx:318`, `src/pages/CentralRastreamento.tsx:387`, `src/pages/GerenciamentoUsuarios.tsx:341`, `src/pages/ConfiguracoesFrete.tsx:447`, `src/pages/LogisticaReversa.tsx:286`, `src/pages/KanbanEntregas.tsx:667`, `src/pages/aprovacao-reset/ResetRequestsTable.tsx:56`, `src/components/security/SecurityEventsPanel.tsx:155` (14 pontos)
- Mudança: Em cada ponto listado pelo comando do aceite, apagar o ícone solto com `absolute` e o recuo `pl-9`, `pl-10` ou `pl-12`, e passar o mesmo ícone na prop `leftIcon` do Input, que já existe (src/components/ui/input.tsx:41), com `h-4 w-4`. No Input, tirar `relative z-0` (linha 110), o brilho (linhas 81 a 88) e a propriedade `animated` (linhas 47 e 63), que nenhum arquivo passa.
- Arquivos: `src/components/ui/input.tsx`, `grep -rPzl '<\w+\s+className="[^"]*\babsolute\b[^"]*\bleft-[^"]*"\s*/>\s*<Input\b' src --include=*.tsx`
- Aceite: `grep -rPzl '<\w+\s+className="[^"]*\babsolute\b[^"]*\bleft-[^"]*"\s*/>\s*<Input\b' src --include=*.tsx | wc -l` retorna 0 (era 17 em 2026-12-25). `grep -c "relative z-0" src/components/ui/input.tsx` retorna 0 (hoje 1). Em /rastrear e /reset-password, a 1366, a lupa e o cadeado aparecem na captura.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [x]

#### E016 — Mostrar o menu de ações e o nome inteiro no cartão de transportadora

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O bloco do nome (linha 816) não tem min-w-0 e não encolhe: passa da borda do cartão em 1366 e em 375 e empurra o botão de três pontos para fora. A razão social é cortada sem reticências.
- Usuário percebe: A pessoa vê o nome da transportadora e abre o menu de editar ou excluir no notebook e no celular.
- Evidência: `src/pages/Transportadoras.tsx:815`, `src/pages/Transportadoras.tsx:816`, `src/pages/Transportadoras.tsx:834`, `src/pages/Transportadoras.tsx:849`, `src/pages/Transportadoras.tsx:811` (5 pontos)
- Mudança: Linha 816: `flex items-center gap-5` → `flex min-w-0 flex-1 items-center gap-4`. Linha 826: acrescentar `shrink-0` ao quadrado do ícone. Linha 834: `min-w-0` → `min-w-0 flex-1`. Linhas 835 e 838: manter `truncate` e pôr `title` com o texto completo. Botão (linha 849): `h-10 w-10` → `h-10 w-10 shrink-0`.
- Arquivos: `src/pages/Transportadoras.tsx`
- Aceite: Em 1366 e 375, em todos os cartões, o right do botão "Ações de ..." é menor ou igual ao right do cartão, e nome com 80 caracteres termina em reticências.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E017 — Impedir que o conteúdo do modal passe da largura da tela no celular

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Em 375 o detalhe da fatura fica mais largo que a tela: vencimento, situação e botões saem cortados à direita. A grade do DialogContent não limita a coluna e cresce conforme a tabela. O mesmo componente é usado em 59 arquivos.
- Usuário percebe: No celular a pessoa lê a fatura inteira e alcança todos os botões sem arrastar a janela.
- Evidência: `src/components/ui/dialog.tsx:43`, `src/pages/FaturasTransportadora.tsx:1114`, `src/pages/FaturasTransportadora.tsx:1158`, `src/pages/FaturasTransportadora.tsx:1277` (4 pontos)
- Mudança: Linha 43 de dialog.tsx: `grid` → `grid grid-cols-[minmax(0,1fr)]`. A tabela da fatura passa a rolar só dentro da própria caixa, que já tem `overflow-auto` (FaturasTransportadora.tsx:1158).
- Arquivos: `src/components/ui/dialog.tsx`
- Aceite: Em 375, com o detalhe de uma fatura aberto, o scrollWidth de [role=dialog] é igual ao clientWidth e os botões do rodapé têm right menor ou igual a 375. Em 1366 a largura do modal não muda.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

#### E018 — Aplicar cores claras de verdade no rastreio público

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O campo é branco e o texto herda a cor do tema escuro: rgb(225,231,239) sobre branco, contraste 1,24:1. Copiar e WhatsApp são quadrados quase pretos e "Compartilhar com alguém" tem 1,94:1. A tela tem 36 linhas com branco, cinza ou verde soltos.
- Usuário percebe: O cliente lê o código que digitou e enxerga os botões de copiar e compartilhar.
- Evidência: `src/pages/RastreamentoPublico.tsx:289`, `src/pages/RastreamentoPublico.tsx:324`, `src/pages/RastreamentoPublico.tsx:389`, `src/pages/RastreamentoPublico.tsx:398`, `src/pages/RastreamentoPublico.tsx:592`, `src/pages/RastreamentoPublico.tsx:595` (6 pontos)
- Mudança: Linha 289: `min-h-screen bg-slate-50` → `light min-h-screen bg-background text-foreground`, para os componentes de dentro usarem os tokens claros. No arquivo: `bg-white` → `bg-card`; `bg-slate-50` e `bg-slate-100` → `bg-muted`; `text-slate-900`, `-700` e `-600` → `text-foreground`; `text-slate-500`, `-400` e `-300` → `text-muted-foreground`; `border-slate-*` → `border-border`; `shadow-slate-200/50` com `shadow-2xl` ou `shadow-lg` → `shadow-sm`. Botão WhatsApp (linha 398): `text-green-600 hover:bg-green-50` → `text-foreground hover:bg-muted`.
- Arquivos: `src/pages/RastreamentoPublico.tsx`
- Aceite: `grep -cE 'bg-white|slate-|green-' src/pages/RastreamentoPublico.tsx` retorna 0 (hoje 36). Em 375 e 1366, com o tema escuro no sistema, o contraste do texto digitado e o dos 3 botões (copiar, WhatsApp e Compartilhar) é de 4,5:1 ou mais.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E019 — Colocar o nome de cada etapa embaixo do número na barra de etapas

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Os quatro nomes de etapa caem no mesmo ponto da tela (x=641, y=782 em Cotação de Frete, 1366 px), longe dos números, porque o texto é posicionado sem pai de referência. O componente tem 10 usos em 8 arquivos.
- Usuário percebe: A pessoa vê o nome de cada passo embaixo do número e sabe o que vem depois.
- Evidência: `src/components/common/StepProgress.tsx:178`, `src/components/common/StepProgress.tsx:184`, `src/components/common/StepProgress.tsx:237`, `src/pages/CotacaoFrete.tsx:237`, `src/pages/ImportacaoMassa.tsx:404`, `src/pages/CotacaoMultiCanal.tsx:1479`, `src/pages/AprovacaoResetSenha.tsx:238` (7 pontos)
- Mudança: Mover o bloco do texto (linhas 236 a 242) para dentro da div da linha 184, que envolve só o círculo, e dar `relative` a essa div quando `isHorizontal`. No texto, `absolute -bottom-8 left-1/2 -translate-x-1/2 text-center w-24` → `absolute top-full mt-1 left-1/2 -translate-x-1/2 w-24 text-center`, mantendo `hidden sm:block`, com `text-xs truncate` e `title` no parágrafo. A fileira horizontal (linha 155) recebe `sm:pb-6`. No celular fica só o resumo que já existe (linha 150).
- Arquivos: `src/components/common/StepProgress.tsx`
- Aceite: Em /cotacao-frete a 1366 px, os 4 nomes têm x diferentes e o topo de cada um fica de 0 a 8 px abaixo da base do próprio círculo. A linha entre os números continua na mesma altura dos círculos.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E020 — Tirar o anel azul do título ao abrir a tela

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A troca de rota foca o h1 e a regra global desenha anel de 2 px mais 2 px em volta dele. Visto em todas as telas internas, inclusive na primeira carga.
- Usuário percebe: O título da tela deixa de parecer um campo selecionado, e o leitor de tela continua anunciando a troca de tela.
- Evidência: `src/components/common/ScrollRestoration.tsx:84`, `src/index.css:257` (2 pontos)
- Mudança: Em src/index.css, dentro do @layer base e logo depois da regra da linha 256, acrescentar `h1[tabindex="-1"]:focus-visible { outline: none; box-shadow: none; }`. O foco no h1 feito por ScrollRestoration.tsx:84 continua igual.
- Arquivos: `src/index.css`
- Aceite: Em 1366, depois de navegar pelo teclado de /envios para /coletas, document.activeElement é o h1 e o box-shadow calculado dele é none (hoje tem o anel azul). Um botão focado com Tab continua com anel.
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E021 — Mostrar por inteiro os botões do topo do início em 1366

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A fileira de ações precisa de 659 px e tem 528 px em 1366: 'Personalizar' fica cortado e a barra de rolagem está escondida.
- Usuário percebe: No notebook a pessoa vê inteiros todos os botões do topo e acha o resto em Mais opções.
- Evidência: `src/pages/Index.tsx:395`, `src/pages/Index.tsx:432`, `src/pages/Index.tsx:445`, `src/pages/Index.tsx:465` (4 pontos)
- Mudança: Linha 395: `overflow-x-auto ... scrollbar-none` → `flex flex-wrap items-center gap-2`, sem margem negativa. Ficam visíveis: período, 'Atualizar dados' e o tempo desde a última atualização. Os botões das linhas 442 a 475 vão para um DropdownMenu aberto por botão `outline` só com ícone e aria-label 'Mais opções', com os itens 'Modo desempenho' (marcado quando ligado), 'Personalizar painel' e, no modo de edição, 'Restaurar padrão' (hoje 'Resetar', linha 432). No modo de edição, 'Adicionar' (WidgetPicker) e 'Salvar' ficam visíveis na fileira.
- Arquivos: `src/pages/Index.tsx`
- Aceite: Em 1366 e 375, dentro e fora do modo de edição, o scrollWidth da fileira é menor ou igual ao clientWidth (hoje 659 para 528) e nenhum botão tem right maior que o da fileira.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E022 — Trocar a barra de situação do início por uma linha simples que não se sobrepõe

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A barra de 102 px precisa de 1.222 px e tem 1.094; o relógio cai sobre outro texto e aparece '00:27:'. Usa 'Global Node', 'Mainframe' e 'Last Sync Sequence' e pinta de verde a segurança não verificada.
- Usuário percebe: A pessoa vê em uma linha se está conectada e a que horas os dados foram atualizados.
- Evidência: `src/components/dashboard/LiveStatusBar.tsx:99`, `src/components/dashboard/LiveStatusBar.tsx:187`, `src/components/dashboard/LiveStatusBar.tsx:44`, `src/components/dashboard/LiveStatusBar.tsx:48`, `src/components/dashboard/LiveStatusBar.tsx:51`, `src/components/dashboard/LiveStatusBar.tsx:61`, `src/components/dashboard/LiveStatusBar.tsx:69`, `src/components/dashboard/LiveStatusBar.tsx:113`, `src/components/dashboard/LiveStatusBar.tsx:190` (9 pontos)
- Mudança: Barra de 102 px com globo, cinco medidores e relógio → uma linha `flex h-[36px] items-center gap-2 rounded-xl border border-border bg-card px-4 text-xs text-muted-foreground`. Conteúdo: ícone Wifi com 'Conectado' (`text-success`) ou WifiOff com 'Sem conexão' (`text-destructive`), e 'Atualizado às HH:mm' tirado de metrics.lastSync; sem lastSync, só a conexão. Saem latência, nuvem, segurança, eventos, dicas, animações e o uso de useNexusHealth.
- Arquivos: `src/components/dashboard/LiveStatusBar.tsx`
- Aceite: `grep -cE 'Nexus|Mainframe|Data Core|Global Node|Last Sync|Sync em' src/components/dashboard/LiveStatusBar.tsx` retorna 0 (hoje 9). Em 1366 e 375 a barra tem scrollWidth menor ou igual ao clientWidth e altura de até 36 px (hoje 102).
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E023 — Juntar os avisos de atraso em um só

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Cada registro atrasado abre um aviso: 9 ao carregar a tela, com pilha de 356x92 px. No celular a pilha ocupa y=704 a 796 e cobre a barra inferior (y=759). Volta a cada carga.
- Usuário percebe: A pessoa recebe um aviso por tipo de atraso, com o total, e a barra do celular fica livre para navegar.
- Evidência: `src/hooks/logistics/useSmartAlerts.tsx:71`, `src/hooks/logistics/useSmartAlerts.tsx:79`, `src/hooks/logistics/useSmartAlerts.tsx:118`, `src/hooks/logistics/useSmartAlerts.tsx:153`, `src/components/ui/sonner.tsx:11` (5 pontos)
- Mudança: Tirar o toast de `addAlert` (linhas 64 a 83), que passa a só guardar o alerta e devolver se é novo. No fim de cada rodada de checkCriticalDeadlines, se houver alerta novo, um toast por tipo, com `id` fixo do tipo e o total não lido: "9 entregas atrasadas" com botão "Ver entregas" para /entregas; "N coletas atrasadas" e "N coletas perto do limite de 48 h" com "Ver coletas" para /coletas. Com um item só, texto no singular. O alerta em tempo real (linha 197) mantém o próprio toast, com `id` fixo "nexus_tactical". A navegação usa useNavigate no lugar de window.location.href. No Toaster: `closeButton` e `mobileOffset={{ bottom: "calc(4rem + env(safe-area-inset-bottom) + 8px)" }}`. Nos dois testes, envolver o hook em MemoryRouter e esperar um toast por tipo.
- Arquivos: `src/hooks/logistics/useSmartAlerts.tsx`, `src/components/ui/sonner.tsx`, `src/hooks/logistics/useSmartAlerts.cobertura.test.tsx`, `src/hooks/logistics/useSmartAlerts.gestao.cobertura.test.tsx`
- Aceite: Ao abrir /coletas com 9 entregas atrasadas existe exatamente 1 [data-sonner-toast] (hoje 9). Com entregas e coletas atrasadas existem 2. Em 375 de largura o bottom do aviso é menor que o top da barra inferior.
- Impacto: A · Esforço: M · Risco: M
- Depende de: —
- Status: [ ]

#### E024 — Acabar com o carregamento sem fim do Início, de Custos e do Dossiê

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Com o período padrão, Custos e Dossiê giram para sempre e mostram R$ 0,00, e no Início os 4 indicadores ficam em zero (262 pedidos ao banco em 8 s no teste; com datas no endereço são 2). O período nasce de novo a cada desenho da tela e muda a chave da consulta a cada milissegundo.
- Usuário percebe: As três telas mostram os números logo ao abrir, em vez de zeros e um círculo girando.
- Evidência: `src/pages/CustosDashboard.tsx:149`, `src/pages/CustosDashboard.tsx:153`, `src/pages/DossieRenegociacao.tsx:26`, `src/pages/DossieRenegociacao.tsx:30`, `src/hooks/logistics/useLogisticsCosts.tsx:58`, `src/hooks/common/usePeriodoNaUrl.ts:37`, `src/pages/Index.tsx:121`, `src/hooks/analytics/useDashboardData.tsx:20` (8 pontos)
- Mudança: Em CustosDashboard.tsx (linhas 149 a 152) e DossieRenegociacao.tsx (linhas 26 a 29), período padrão recriado a cada desenho → `const [padrao] = useState(() => ({ from: subDays(new Date(), 90), to: new Date() }))`, passado para usePeriodoNaUrl. Nas linhas de startDate e endDate, a reserva `new Date()` → `padrao.from` e `padrao.to`. Em useLogisticsCosts.tsx (linhas 58 e 59), chave com toISOString() → chave com format(data, 'yyyy-MM-dd'); o filtro da consulta não muda. No Início, a mesma troca: período padrão de 7 dias calculado uma vez com `useState` em Index.tsx:121, e chave da consulta de useDashboardData.tsx:20-21 com as duas datas em `yyyy-MM-dd`.
- Arquivos: `src/pages/CustosDashboard.tsx`, `src/pages/DossieRenegociacao.tsx`, `src/hooks/logistics/useLogisticsCosts.tsx`, `src/pages/Index.tsx`, `src/hooks/analytics/useDashboardData.tsx`
- Aceite: Com entregas nos últimos 90 dias, abrir /custos e /dossie-renegociacao sem parâmetros em 1366 e 375: em até 5 s "Custo Total" (Custos) e "Frete no período" (Dossiê) são diferentes de R$ 0,00 e não há elemento .animate-spin dentro de main. No Início sem datas no endereço, até 4 pedidos de coletas e entregas nos primeiros 8 s (hoje 262) e indicadores diferentes de zero nos dados de teste.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E025 — Tirar o código solto do campo UF e ligar o rótulo a ele no cadastro de cliente

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O atributo id ficou fora da tag e virou texto: o campo UF mostra id="cli-uf" na tela. O rótulo aponta para um id que não existe. É a única ocorrência desse erro em src.
- Usuário percebe: O campo UF mostra só o estado escolhido, e tocar no rótulo leva direto a ele.
- Evidência: `src/pages/ClientesForm.tsx:108`, `src/pages/ClientesForm.tsx:103` (2 pontos)
- Mudança: Linha 108: `<SelectTrigger> id="cli-uf"` → `<SelectTrigger id="cli-uf">`. Linha 109: `<SelectValue />` → `<SelectValue placeholder="UF" />`.
- Arquivos: `src/pages/ClientesForm.tsx`
- Aceite: `grep -c '<SelectTrigger> id=' src/pages/ClientesForm.tsx` retorna 0 (hoje 1). Em Novo Cliente e Editar Cliente o texto cli-uf não aparece, e clicar no rótulo UF põe o foco no campo.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E026 — Parar de sobrepor botão e textos na linha de Ocorrências no celular

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Em 375 px o botão do próximo passo cobre o selo "Pendente" ou "SAC vencido" e deixa de 56 a 64 px para a descrição.
- Usuário percebe: Quem confere ocorrência no celular lê a situação e a descrição, e toca no próximo passo em uma linha só dele.
- Evidência: `src/pages/Ocorrencias.tsx:779`, `src/pages/Ocorrencias.tsx:799`, `src/pages/Ocorrencias.tsx:848`, `src/pages/Ocorrencias.tsx:872` (4 pontos)
- Mudança: Linha 779: `flex items-start gap-3` → `flex flex-wrap items-start gap-3 sm:flex-nowrap`. Botão do próximo passo (linha 872): `gap-1 shrink-0` → `order-last w-full gap-1 shrink-0 sm:order-none sm:w-auto`. Selos (linha 799): `flex items-center gap-2` → `flex flex-wrap items-center gap-2`. Data e códigos COL/ENT (linha 848): `flex items-center gap-4` → `flex flex-wrap items-center gap-x-4 gap-y-1`.
- Arquivos: `src/pages/Ocorrencias.tsx`
- Aceite: Em 375 px o retângulo do botão não cruza o de nenhum selo e a descrição tem 190 px ou mais de largura (hoje 56 a 64 px nas linhas pendentes). Em 1366 o botão continua na mesma linha do texto.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E027 — Fazer o mapa aparecer no celular em Mapa de Rotas

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Em 375 px a caixa do mapa fica com 2 px de altura (medido: 349x2), enquanto o mapa por dentro tem 400 px e some cortado.
- Usuário percebe: Quem abre Mapa de Rotas no celular vê o mapa com as entregas logo acima da lista de eventos.
- Evidência: `src/pages/MapaRotas.tsx:387`, `src/pages/MapaRotas.tsx:388`, `src/components/map/MapboxMap.tsx:563` (3 pontos)
- Mudança: Linha 387: `h-[70vh]` → `h-auto lg:h-[70vh]`. Caixa do mapa (linha 388): acrescentar `h-[60vh] min-h-[400px] lg:h-auto lg:min-h-0`; 400 px é o mínimo que o mapa exige por dentro (MapboxMap.tsx:563). `MapboxMap` (linha 389) recebe `className="h-full"`.
- Arquivos: `src/pages/MapaRotas.tsx`
- Aceite: Em 375x812 com 24 eventos, a caixa do mapa mede 400 px ou mais de altura (hoje 2) e o mapa tem a mesma altura da caixa.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E028 — Conter a altura do mapa e da lista de eventos em Mapa de Rotas

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Com 24 eventos a caixa do mapa cresce até 2.715 px em 1366 (2.464 px em 1920), porque a linha da grade acompanha a lista de eventos. O controle de tempo desce junto e sai da vista.
- Usuário percebe: No computador o mapa e a lista cabem na mesma altura: a pessoa rola só os eventos e mantém o controle de tempo à vista.
- Evidência: `src/pages/MapaRotas.tsx:387`, `src/pages/MapaRotas.tsx:495`, `src/pages/MapaRotas.tsx:529`, `src/pages/MapaRotas.tsx:530`, `src/pages/MapaRotas.tsx:577` (5 pontos)
- Mudança: Grade sem limite de linha → `lg:grid-rows-[minmax(0,1fr)]`; coluna e cartão de eventos com `min-h-0`, para a rolagem acontecer dentro de `CardContent`. O `className="h-full"` do `MapboxMap` já entra na E027.
- Arquivos: `src/pages/MapaRotas.tsx`
- Aceite: Em 1366x768 com 24 eventos, a coluna do mapa e a de eventos medem 538 px de altura, com tolerância de 4 px (hoje 2.715), e o CardContent dos eventos tem scrollHeight maior que clientHeight.
- Impacto: A · Esforço: P · Risco: M
- Depende de: E027
- Status: [ ]

#### E029 — Mostrar o texto do botão Nova Solicitação em Logística Reversa

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O botão força texto preto (`text-black`) sobre fundo escuro nas três larguras. É a mesma classe do botão de Envios, que mediu 1,05:1 de contraste (E009).
- Usuário percebe: Quem precisa abrir uma devolução vê e lê o botão Nova solicitação no topo da tela.
- Evidência: `src/pages/LogisticaReversa.tsx:217`, `src/pages/LogisticaReversa.tsx:223` (2 pontos)
- Mudança: `h-14 px-8 bg-primary text-black font-black uppercase` → `Button` padrão, sem cor nem altura forçada, texto "Nova solicitação".
- Arquivos: `src/pages/LogisticaReversa.tsx`
- Aceite: `grep -c 'text-black' src/pages/LogisticaReversa.tsx` retorna 0 (hoje 1). Em 375, 1366 e 1920 px o texto do botão tem contraste de 4,5 ou mais com o fundo.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E001
- Status: [ ]

#### E030 — Alargar Contato e Telefone na cotação avançada da Rodonaves

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Uma grade de 4 colunas está dentro de uma única coluna de outra grade de 4: Contato e Telefone ficam com cerca de 57px em 1366 e o rótulo quebra em duas linhas.
- Usuário percebe: A pessoa digita o contato e o telefone e enxerga o texto inteiro no campo.
- Evidência: `src/components/rodonaves/RTEAdvancedQuotation.tsx:253`, `src/components/rodonaves/RTEAdvancedQuotation.tsx:341`, `src/components/rodonaves/RTEAdvancedQuotation.tsx:371`, `src/components/rodonaves/RTEAdvancedQuotation.tsx:413`, `src/components/rodonaves/RTEAdvancedQuotation.tsx:476`, `src/components/rodonaves/RTEAdvancedQuotation.tsx:551`, `src/components/rodonaves/RTEAdvancedQuotation.tsx:614` (7 pontos)
- Mudança: Nas abas Gerar TMS, Primeira e Digital: levar o campo Valor Merc. (linhas 371 a 383 na primeira; rótulos nas linhas 507 e 645 nas outras) para logo depois de Volumes, fechar ali a grade externa (linhas 253, 413 e 551) e deixar o bloco de contato (linhas 341, 476 e 614) como grade própria abaixo dela, `grid grid-cols-2 md:grid-cols-4 gap-4`, na largura toda.
- Arquivos: `src/components/rodonaves/RTEAdvancedQuotation.tsx`
- Aceite: Em 1366 os campos Contato e Telefone têm 200 px ou mais de largura (hoje cerca de 57) e o rótulo fica em uma linha, nas abas Gerar TMS, Primeira e Digital.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E031 — Manter período e título quando Relatório PDF não tem entregas

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Sem entregas no período, a tela inteira some: ficam só a mensagem e 'Tentar novamente', que recarrega a página. O texto manda ajustar o período, mas o campo Período sumiu junto.
- Usuário percebe: Quem escolheu 7 dias volta para 30 ou 90 na própria tela, sem recarregar a página.
- Evidência: `src/pages/RelatorioPDF.tsx:462`, `src/pages/RelatorioPDF.tsx:468`, `src/pages/RelatorioPDF.tsx:471`, `src/pages/RelatorioPDF.tsx:548` (4 pontos)
- Mudança: Apagar o `if (totalEntregas === 0) return` das linhas 462 a 476. PageHeader, indicadores e o cartão Gerar Relatório passam a aparecer sempre. O EmptyState sai do retorno antecipado e vai para logo abaixo desse cartão, só quando `totalEntregas === 0`, com o mesmo título e descrição. O botão dele muda de 'Tentar novamente' com `window.location.reload()` para 'Ver últimos 90 dias' com `setPeriod("90")`, e não aparece quando o período já é 90.
- Arquivos: `src/pages/RelatorioPDF.tsx`
- Aceite: Sem entregas no período, em 1366 e em 375 px o título 'Relatórios PDF' e o campo Período aparecem (hoje nenhum dos dois). `grep -c "location.reload" src/pages/RelatorioPDF.tsx` retorna 0 (hoje 1).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E032 — Alargar os campos do formulário de busca em Cotação multicanal

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O formulário mora em 1 de 3 colunas (352 px em 1366) e divide de novo em 2 e 3 colunas pela largura da janela. A UF aparece cortada, Cidade tem cerca de 48 px e 'Rodoviário' vira 'Rodovi'. Os rótulos quebram em 2 ou 3 linhas.
- Usuário percebe: A pessoa lê por inteiro o que escolheu e o que está digitando na cotação.
- Evidência: `src/pages/CotacaoMultiCanal.tsx:1644`, `src/pages/CotacaoMultiCanal.tsx:1645`, `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx:141`, `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx:155`, `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx:189`, `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx:211`, `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx:245`, `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx:285`, `src/pages/CotacaoMultiCanal.tsx:1767` (9 pontos)
- Mudança: CotacaoMultiCanal.tsx: linha 1644 `lg:grid-cols-3` → `2xl:grid-cols-3`; linha 1645 `lg:col-span-1` → `2xl:col-span-1`; linha 1767 `lg:col-span-2` → `2xl:col-span-2`. Abaixo de 1536 px o formulário ocupa a largura toda, acima dos resultados. CotacaoSearchForm.tsx: linha 141 `gap-6` → `gap-4`; linhas 155 e 189 (UF e Cidade de origem e de destino) `grid-cols-2 gap-3` → `grid-cols-[96px_1fr] gap-4`.
- Arquivos: `src/pages/CotacaoMultiCanal.tsx`, `src/pages/cotacao-multicanal/CotacaoSearchForm.tsx`
- Aceite: Em 1366 nenhum campo ou seleção do formulário tem texto cortado e nenhum rótulo passa de uma linha.
- Impacto: A · Esforço: M · Risco: M
- Depende de: —
- Status: [ ]

### Onda 2: Fundação

#### E033 — Usar 16 px como base do texto e respeitar o tamanho escolhido pela pessoa

- Onda: 2 Fundação
- Tipo: Correção
- Problema: Uma segunda regra fixa a base em 13 px no celular e 14 px no computador e anula a preferência de tamanho: 57% dos textos medidos em 78 telas (11.075 de 19.255) ficam abaixo de 12 px.
- Usuário percebe: O texto fica legível sem aproximar o rosto, e a opção de letra maior passa a funcionar.
- Evidência: `src/index.css:240`, `src/index.css:244`, `src/index.css:399`, `src/index.css:404`, `src/index.css:410`, `src/features/preferences/hooks/useUserPreferences.ts:190` (6 pontos)
- Mudança: Apagar o bloco das linhas 397 a 412. Fica só `html { font-size: calc(100% * var(--font-scale)) }`. Em `body`, `0.8125rem` → `0.875rem` com altura de linha 20 px (`text-sm` do padrão).
- Arquivos: `src/index.css`
- Aceite: Com o tamanho Média, `getComputedStyle(document.documentElement).fontSize` é "16px" em 375, 1366 e 1920 (hoje 13 px em 375 e 14 px nos outros), e muda ao trocar o tamanho da letra em Preferências. `grep -cE "font-size: 1[34]px" src/index.css` retorna 0 (hoje 3).
- Impacto: A · Esforço: P · Risco: A
- Depende de: E003, E004
- Status: [ ]

#### E034 — Tirar o !important dos espaçamentos p-4 e md:p-6

- Onda: 2 Fundação
- Tipo: Correção
- Problema: Duas regras com `!important` vencem qualquer ajuste ao lado: janelas que pedem 24 px ficam com 14 px, e `pt-0` ou `sm:p-6` não funcionam junto de `p-4`. São 236 linhas com `p-4` e 2 com `md:p-6`.
- Usuário percebe: Cartões e janelas passam a ter o respiro planejado, sem sobra nem aperto.
- Evidência: `src/index.css:248`, `src/index.css:249`, `src/index.css:251`, `src/index.css:252`, `src/components/ui/dialog.tsx:44`, `src/components/ui/card.tsx:38`, `src/index.css:192`, `src/features/preferences/densityTokens.ts:60` (8 pontos)
- Mudança: Em src/index.css, apagar as linhas 248 a 253 e a linha 192 (`--ui-padding: 1rem`). `p-4` volta a ser 1rem e `md:p-6` volta a ser 1,5rem, sem `!important`. Em densityTokens.ts, apagar a linha 60 (`"--ui-padding": padding`) e corrigir os comentários das linhas 5, 7 e 15. A densidade continua mexendo na tabela (`--table-padding`, `--density-font-size`) e no menu e cabeçalho (`--density-nav-item-padding`, `--density-shell-padding-x`). Nos testes, tirar `--ui-padding` de densityTokens.test.ts (linhas 36 a 53, que passam a esperar 4 variáveis) e de densidadeShell.test.ts:38.
- Arquivos: `src/index.css`, `src/features/preferences/densityTokens.ts`, `src/features/preferences/densityTokens.test.ts`, `src/features/preferences/densidadeShell.test.ts`
- Aceite: `grep -cE "padding: .*!important" src/index.css` retorna 0 (hoje 2) e `grep -rn -- "--ui-padding" src/index.css src/features/preferences/*.test.ts | wc -l` retorna 0 (hoje 7). Com E033 aplicado, a janela Novo Cliente mede 24 px de recuo a 1366 px (hoje 14 px).
- Impacto: A · Esforço: P · Risco: A
- Depende de: E033
- Status: [ ]

#### E035 — Substituir as classes que não existem no estilo

- Onda: 2 Fundação
- Tipo: Correção
- Problema: Classes como `card-base` (68 usos), `stat-card` (24), `card-interactive` (18) e `card-raised` (14) não têm regra: listas no celular e indicadores aparecem sem fundo, borda nem recuo.
- Usuário percebe: Cada item da lista volta a ter limite visível e dá para saber onde um termina e outro começa.
- Evidência: `src/components/common/ResponsiveTable.tsx:106`, `src/components/common/ResponsiveTable.tsx:196`, `src/components/common/StatsCard.tsx:36`, `src/components/freight/CargoTemplates.tsx:55`, `src/components/predictions/DigestPreviewPanel.tsx:46`, `src/components/common/FilterBar.tsx:104`, `src/components/common/Breadcrumbs.tsx:69`, `src/components/coletas/PickupDetailsDialog.tsx:721`, `src/pages/auth/AuthHeroSection.tsx:256`, `src/components/common/ExcelImporter.tsx:158` (10 pontos)
- Mudança: Em `@layer components` de src/index.css, definir `.card-base`, `.card-raised`, `.card-flat` e `.card-prominent` como `rounded-xl border border-border bg-card shadow-sm`; `.card-interactive` igual, mais `hover:border-primary/40`; `.stat-card` igual, mais `p-4`. Nos arquivos: `h-4.5 w-4.5` → `h-4 w-4`; `gradient-text` → `text-primary`; apagar `animate-scan`, `ease-out-expo`, `hover-lift-sm`, `scrollbar-none`, `scrollbar-hide`, `scrollbar-thin` e `custom-scrollbar`.
- Arquivos: `src/index.css`, `grep -rlE "h-4\.5|w-4\.5|gradient-text|scrollbar-(none|thin|hide)|custom-scrollbar|animate-scan|ease-out-expo|hover-lift-sm" src --include=*.tsx --exclude=*.test.tsx`
- Aceite: `for c in card-base card-raised card-flat card-prominent card-interactive stat-card; do grep -q "\.$c" src/index.css || echo $c; done | wc -l` retorna 0 (hoje 6). `grep -rnE "h-4\.5|gradient-text|scrollbar-(none|thin|hide)|custom-scrollbar|animate-scan|ease-out-expo|hover-lift-sm" src --include=*.tsx --exclude=*.test.tsx | wc -l` retorna 0 (hoje 53). Em /lixeira a 375 px cada item tem borda de 1 px.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

#### E036 — Dar contraste ao texto sobre azul, verde, vermelho e amarelo

- Onda: 2 Fundação
- Tipo: Ajuste
- Problema: O texto claro sobre botões coloridos tem contraste de 2,85 (azul), 2,53 (verde), 3,61 (vermelho) e 2,74 (informação); o mínimo é 4,5. Além dos tokens, 52 linhas em 19 arquivos escrevem `text-white` direto sobre `bg-primary`.
- Usuário percebe: O nome do botão se lê de primeira, também em tela com brilho ruim.
- Evidência: `src/index.css:71`, `src/index.css:91`, `src/index.css:104`, `src/index.css:108`, `src/index.css:130`, `src/components/coletas/PickupDetailsDialog.tsx:719` (6 pontos)
- Mudança: Tema escuro: `--success-foreground`, `--destructive-foreground` e `--info-foreground` → `222 47% 4%` (7,72 · 5,29 · 7,02); o de `--primary` já mudou na E001. Tema claro: texto branco e `--success: 160 84% 27%`, `--destructive: 0 72% 45%`, `--info: 199 89% 32%`, `--warning: 38 92% 30%`. Trocar `text-white` por `text-primary-foreground` nas 13 linhas em que acompanha `bg-primary`.
- Arquivos: `src/index.css`, `grep -rlE '\bbg-primary[ "].*\btext-white[ "]|\btext-white[ "].*\bbg-primary[ "]' src --include=*.tsx --exclude=*.test.tsx`
- Aceite: `grep -cE -- "--(success-foreground: 160 84% 98%|destructive-foreground: 210 40% 98%|info-foreground: 199 89% 98%)" src/index.css` retorna 0 (hoje 3). `grep -rnE '\bbg-primary[ "].*\btext-white[ "]|\btext-white[ "].*\bbg-primary[ "]' src --include=*.tsx --exclude=*.test.tsx | wc -l` retorna 0 (hoje 52). Um botão azul, um verde e um vermelho lidos por getComputedStyle dão contraste de 4,5 ou mais entre texto e fundo nos dois temas.
- Impacto: A · Esforço: P · Risco: M
- Depende de: E001
- Status: [ ]

#### E037 — Criar os cinco papéis de texto que faltam e ensinar o cn a reconhecê-los

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: Não há tamanhos com nome: o código usa 12 tamanhos em 3.626 lugares e a tela mostra 17 medidas diferentes. Sem ajuste no `cn`, um nome novo some: `cn("text-titulo-pagina","text-foreground")` devolve só `text-foreground`.
- Usuário percebe: Título, texto e número passam a ter sempre o mesmo tamanho em todas as telas.
- Evidência: `tailwind.config.ts:16`, `src/lib/utils.ts:5`, `src/pages/MapaRotas.tsx:361` (3 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: Em `theme.extend.fontSize`, em rem para acompanhar `--font-scale`: `titulo-cartao` 1/1.5rem 600, `titulo-secao` 1.125/1.5rem 600, `titulo-pagina` 1.5/2rem 700 com espaço entre letras de -0,01em, `numero` 1.75/2rem 700, `vitrine` 2.5/2.75rem 700 e `vitrine-celular` 2/2.25rem 700, as duas com espaço entre letras de -0,02em. Com a base de 16 px da E033 isso dá 16/24, 18/24, 24/32, 28/32, 40/44 e 32/36 px. Em utils.ts, `extendTailwindMerge({ extend: { classGroups: { "font-size": [{ text: ["titulo-cartao","titulo-secao","titulo-pagina","numero","vitrine","vitrine-celular"] }] } } })`. A vitrine é usada como `text-vitrine-celular sm:text-vitrine`.
- Arquivos: `tailwind.config.ts`, `src/lib/utils.ts`, `src/lib/utils.test.ts`
- Aceite: Arquivo novo src/lib/utils.test.ts, e `npx vitest run src/lib/utils.test.ts` passa com dois casos: `cn("text-titulo-pagina","text-foreground")` mantém as duas classes (hoje só a segunda) e `cn("text-sm","text-numero")` mantém só a última (hoje as duas).
- Impacto: A · Esforço: P · Risco: M
- Depende de: E033
- Status: [ ]

#### E038 — Tornar visível a borda dos campos

- Onda: 2 Fundação
- Tipo: Ajuste
- Problema: A borda do campo tem contraste 1,10 com o cartão no tema escuro e 1,23 no claro; o mínimo para controle é 3.
- Usuário percebe: Dá para ver onde clicar e digitar.
- Evidência: `src/index.css:95`, `src/index.css:138`, `src/components/ui/input.tsx:8`, `src/components/ui/select.tsx:20`, `src/components/ui/textarea.tsx:11`, `src/components/ui/switch.tsx:12` (6 pontos)
- Mudança: Em src/index.css, `--input`: escuro (linha 95) `222 47% 12%` → `217 20% 42%`; claro (linha 138) `214.3 31.8% 91.4%` → `217 20% 50%`. A chave desligada usa a mesma variável de fundo e fica com o cinza novo, sem outra mudança.
- Arquivos: `src/index.css`
- Aceite: `grep -cE -- "--input: (222 47% 12%|214\.3 31\.8% 91\.4%)" src/index.css` retorna 0 (hoje 2). O contraste entre a borda do campo e o fundo do cartão é 3,0 ou mais nos dois temas (calculado: 3,30 no escuro e 4,39 no claro).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E039 — Fazer o menu lateral acompanhar o tema claro e o alto contraste

- Onda: 2 Fundação
- Tipo: Correção
- Problema: O bloco das linhas 213 a 223 vale por último e prende o menu no fundo escuro: no tema claro o texto dele fica com contraste 2,17, e o alto contraste não chega ao menu. A cor da barra do navegador ainda é laranja (`#f97316`).
- Usuário percebe: O menu acompanha o tema escolhido e continua legível no claro e no alto contraste.
- Evidência: `src/index.css:218`, `src/index.css:223`, `src/index.css:142`, `src/index.css:220`, `index.html:15`, `public/manifest.json:8` (6 pontos)
- Mudança: Mover as variáveis `--sidebar-*` das linhas 216 a 223 para o bloco `:root` do começo do arquivo, antes de `.light` e `.high-contrast`, com `--sidebar-primary` e `--sidebar-ring` em `199 89% 48%` e `--sidebar-primary-foreground` em `222 47% 4%`. No `.light`: `--sidebar-background: 210 40% 98%`, `--sidebar-foreground: 222 47% 11%`, `--sidebar-accent: 210 40% 92%`, `--sidebar-accent-foreground: 222 47% 11%`, `--sidebar-border: 214 32% 91%`, `--sidebar-primary` e `--sidebar-ring: 221 83% 53%`, `--sidebar-primary-foreground: 0 0% 100%`. `theme-color` em index.html:15 e `theme_color` em public/manifest.json:8 → `#070b13`. Os testes altoContraste e contrasteNavegacao precisam continuar passando.
- Arquivos: `src/index.css`, `index.html`, `public/manifest.json`
- Aceite: No tema claro a 1366 px, o texto do menu sobre o fundo do menu mede 4,5 ou mais (hoje 2,17). `grep -n "f97316" index.html public/manifest.json | wc -l` retorna 0 (hoje 2).
- Impacto: M · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

#### E040 — Trocar as cores que apontam para variáveis inexistentes

- Onda: 2 Fundação
- Tipo: Correção
- Problema: Sombras e textos usam `--primary-rgb`, `--success-rgb`, `--destructive-rgb` e seis cores de selo que nunca foram definidas: o navegador descarta a regra em 14 arquivos.
- Usuário percebe: Botões e selos voltam a mostrar a cor prevista, sem texto que some.
- Evidência: `src/components/ui/button.tsx:12`, `src/components/common/CSVImporter.tsx:266`, `src/components/layout/AppSidebar.tsx:129`, `src/components/dashboard/MissionDetail.tsx:136`, `src/components/dashboard/MissionDetail.tsx:137`, `tailwind.config.ts:75`, `tailwind.config.ts:79`, `tailwind.config.ts:85`, `tailwind.config.ts:91`, `src/components/ui/badge.tsx:52`, `src/components/layout/MobileBottomNav.tsx:236`, `src/components/dashboard/KPICard.tsx:202` (12 pontos)
- Mudança: Sombra de caixa `shadow-[...rgba(var(--primary-rgb),x)]` e iguais com success e destructive → `shadow-sm`. Apagar, sem pôr nada no lugar: a sombra de MobileBottomNav:236, os `drop-shadow` e degradês radiais de KPICard:58, AppSidebar:254 e AuthHeroSection:170, 173, 176 e 179, e o `m.div` do brilho em KPICard:196 a 205 com os imports que sobrarem. Em tailwind.config.ts, apagar `freight-*` (linhas 85 a 88, sem uso em src) e os `foreground` de xp, coins, streak e rank (linhas 75, 79, 83, 91, 95 e 99). Nos 6 selos de badge.tsx:52 a 62, degradê, brilho e texto → `border-xp/30 bg-xp/15 text-foreground`, e o mesmo com `coins`, `streak`, `rank-gold`, `rank-silver` e `rank-bronze`.
- Arquivos: `grep -rlE "(primary|success|destructive)-rgb|(xp|coins|streak|gold|silver|bronze)-foreground|--freight-" src tailwind.config.ts`
- Aceite: `grep -rnE "(primary|success|destructive)-rgb|(xp|coins|streak|gold|silver|bronze)-foreground|--freight-" src tailwind.config.ts | wc -l` retorna 0 (hoje 47).
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E041 — Dar nome às camadas que ficam por cima da tela

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: Existem 129 valores de camada soltos em 74 arquivos, de 0 a 9999: janela, menu e aviso disputam o mesmo `z-50` e três painéis usam `z-[60]` para passar na frente.
- Usuário percebe: Aviso, menu e janela param de se cobrir em ordem errada.
- Evidência: `src/components/ui/dialog.tsx:28`, `src/components/ui/sheet.tsx:22`, `src/components/ui/toast.tsx:17`, `src/components/layout/AppSidebar.tsx:154`, `src/components/map/TacticalTerminal.tsx:75`, `src/pages/Envios.tsx:1481`, `src/components/labels/MaterialLabelPrinter.tsx:438` (7 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: Em `theme.extend` de tailwind.config.ts, `zIndex: { fixo: 10, cabecalho: 20, menu: 30, flutuante: 40, modal: 50, aviso: 60 }`. Em src/lib/utils.ts, somar ao `extendTailwindMerge` da E037 o grupo `z: [{ z: ["fixo","cabecalho","menu","flutuante","modal","aviso"] }]`. `z-[60]` (AppSidebar:154, MobileQuickActions:90, TacticalTerminal:75, LogisticsMapWidget:413) → `z-flutuante`. `z-[100]` e `z-[9999]` → `z-aviso`. `z-[1]` → `z-fixo`. `z-40` do Header → `z-cabecalho`. Dialog, Sheet, AlertDialog, Select, Popover, DropdownMenu e Tooltip → `z-modal`: como abrem depois, ficam por cima da janela.
- Arquivos: `tailwind.config.ts`, `grep -rlE "z-\[[0-9]+\]" src --include=*.tsx`, `src/components/ui/{dialog,sheet,alert-dialog,select,popover,dropdown-menu,tooltip}.tsx`, `src/components/layout/Header.tsx`, `src/lib/utils.ts`, `src/lib/utils.test.ts`
- Aceite: `grep -rnE "z-\[[0-9]+\]" src --include=*.tsx | wc -l` retorna 0 (hoje 12). Em Novo Cliente a 1366 px, o seletor UF aberto aparece por cima da janela. Teste: `cn("z-50","z-aviso")` mantém só a última.
- Impacto: M · Esforço: M · Risco: M
- Depende de: E037
- Status: [ ]

### Onda 3: Fontes e proporções globais

#### E042 — Deixar o cabeçalho de página com 24 px, ícone de 40 px e texto que não vaza

- Onda: 3 Fontes e proporções globais
- Tipo: Ajuste
- Problema: O título mede 31,5 px em maiúsculas com ícone de 49 a 56 px, a descrição encosta nele, o ícone encolhe para 27 px no celular e uma caixa azul-esverdeada envolve os botões. O componente é usado em 33 telas.
- Usuário percebe: O título ocupa uma linha, o botão principal se destaca e a lista começa mais acima.
- Evidência: `src/components/common/PageHeader.tsx:53`, `src/components/common/PageHeader.tsx:75`, `src/components/common/PageHeader.tsx:81`, `src/components/common/PageHeader.tsx:85`, `src/components/common/PageHeader.tsx:89`, `src/components/common/PageHeader.tsx:104` (6 pontos)
- Mudança: Título → `text-titulo-pagina truncate` com `title`; ícone → `h-10 w-10 shrink-0 rounded-lg bg-primary/10` com ícone de 20 px, sem giro; bloco de texto `min-w-0`; descrição `text-sm text-muted-foreground mt-1`, sem `opacity-80`; ações `flex flex-wrap gap-2` sem fundo, borda nem desfoque; `mb-8` → `mb-6`.
- Arquivos: `src/components/common/PageHeader.tsx`
- Aceite: Em /lixeira: título com 24 px e ícone com 40×40 px em 375 e em 1366 (hoje 31,5 px e 49 a 56 px); o cabeçalho tem até 64 px de altura em 1366.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E037
- Status: [ ]

#### E043 — Usar o cabeçalho padrão no início, Dashboard SLA, Painel OTIF e Calendário

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: Quatro telas têm cabeçalho próprio de 42 a 52,5 px (até 4,3 vezes o texto) com selos 'Service Level Agreement Nexus', 'Operational_Elite' e 'Master_Scheduler' (escuro sobre escuro, ilegível); o do início quebra em 2 linhas em 1366.
- Usuário percebe: Os quatro painéis abrem com o mesmo cabeçalho e com o nome que a pessoa clicou no menu.
- Evidência: `src/pages/SLADashboard.tsx:124`, `src/pages/SLADashboard.tsx:132`, `src/pages/PainelOTIF.tsx:255`, `src/pages/PainelOTIF.tsx:268`, `src/pages/PainelOTIF.tsx:272`, `src/pages/CalendarioLogistico.tsx:106`, `src/pages/CalendarioLogistico.tsx:119`, `src/pages/CalendarioLogistico.tsx:123`, `src/pages/Index.tsx:371`, `src/pages/Index.tsx:379`, `src/pages/Index.tsx:386` (11 pontos)
- Mudança: h1 próprio, ícone animado e selos → PageHeader, com título em `text-titulo-pagina` e `description`: 'Dashboard' com 'Resumo da operação no período escolhido.'; 'Dashboard SLA' com 'Prazos cumpridos e entregas em risco.'; 'Painel OTIF' com 'Entregas no prazo e completas.'; 'Calendário' com 'Coletas e entregas de cada dia.'. Os botões que já existem ao lado do título vão para a prop `actions`; no Dashboard, na forma definida na E021.
- Arquivos: `src/pages/SLADashboard.tsx`, `src/pages/PainelOTIF.tsx`, `src/pages/CalendarioLogistico.tsx`, `src/pages/Index.tsx`
- Aceite: `grep -nE '<h1|Loggi Flow Command|Level Agreement|Operational_Elite|Master_Scheduler|SLA FOCUS' src/pages/Index.tsx src/pages/SLADashboard.tsx src/pages/PainelOTIF.tsx src/pages/CalendarioLogistico.tsx | wc -l` retorna 0 (hoje 9). Em 1366 o título de cada tela mede 24 px e ocupa uma linha.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E021, E042
- Status: [ ]

#### E044 — Usar o cabeçalho padrão em Fornecedores, Clientes e Configurações

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: Fornecedores, Clientes e Configurações têm título próprio de 52,5 px com nomes que não batem com o menu: "Supply Matrix", "Base Clientes" e "Nexus Hub". Em 375 px a linha de apoio sai da tela.
- Usuário percebe: O título da tela é igual ao nome do menu, e a pessoa sabe que entrou no lugar certo.
- Evidência: `src/pages/Fornecedores.tsx:494`, `src/pages/Fornecedores.tsx:502`, `src/pages/Clientes.tsx:592`, `src/pages/Clientes.tsx:600`, `src/pages/Configuracoes.tsx:183`, `src/pages/Configuracoes.tsx:191` (6 pontos)
- Mudança: Bloco com h1 `text-6xl`, selo em inglês e linha de apoio → PageHeader, com título em `text-titulo-pagina`: 'Fornecedores' com 'Cadastro e endereços de coleta dos fornecedores.'; 'Clientes' com 'Cadastro e endereços de entrega dos clientes.'; 'Configurações' com 'Integrações, segurança e regras do sistema.'. Os botões atuais vão para a prop `actions`, com a mesma ação e sem classes próprias de cor nem de tamanho.
- Arquivos: `src/pages/Fornecedores.tsx`, `src/pages/Clientes.tsx`, `src/pages/Configuracoes.tsx`
- Aceite: `grep -nE 'Supply Matrix|Base Clientes|Nexus Hub|Supplier_Nexus_Core|Customer_Nexus_Central|Core_System_Admin' src/pages/Fornecedores.tsx src/pages/Clientes.tsx src/pages/Configuracoes.tsx | wc -l` retorna 0 (hoje 6). Com E033, o h1 mede 24 px em 1366 (hoje 52,5) e em 375 cabe inteiro na tela.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E042
- Status: [ ]

#### E045 — Usar o cabeçalho padrão nas 5 telas de frete com título feito à mão

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: Cotação de frete, Cotação multicanal, Transportadoras e Rodonaves têm título de 52,5px (4,3 vezes o texto de 12,25px) e Configuração de frete tem 42px, com nomes como 'Cotação Nexus', 'Freight Command', 'Gestão Malha' e selos em inglês.
- Usuário percebe: A pessoa reconhece a tela pelo nome e já lê para que ela serve.
- Evidência: `src/pages/CotacaoFrete.tsx:188`, `src/pages/CotacaoFrete.tsx:196`, `src/pages/CotacaoFrete.tsx:201`, `src/pages/CotacaoFrete.tsx:205`, `src/pages/CotacaoMultiCanal.tsx:1388`, `src/pages/CotacaoMultiCanal.tsx:1396`, `src/pages/CotacaoMultiCanal.tsx:1401`, `src/pages/CotacaoMultiCanal.tsx:1405`, `src/pages/Transportadoras.tsx:558`, `src/pages/Transportadoras.tsx:566`, `src/pages/Transportadoras.tsx:571`, `src/pages/Transportadoras.tsx:575`, `src/pages/GestaoRodonaves.tsx:56`, `src/pages/GestaoRodonaves.tsx:69`, `src/pages/GestaoRodonaves.tsx:73`, `src/pages/GestaoRodonaves.tsx:81`, `src/pages/ConfiguracoesFrete.tsx:387`, `src/pages/ConfiguracoesFrete.tsx:393`, `src/pages/ConfiguracoesFrete.tsx:397`, `src/components/layout/menuSections.ts:151`, `src/lib/routes.ts:77` (21 pontos)
- Mudança: h1 feito à mão → PageHeader (text-titulo-pagina): 'Cotação de Frete' com 'Compare o preço das transportadoras para um envio.'; 'Cotação Multicanal' com 'Peça preço a várias transportadoras de uma vez.'; 'Transportadoras' com 'Contatos, homologação e nota de cada transportadora.'; 'Rodonaves RTE' com 'Rastreamento, cotação e coleta na Rodonaves.'; 'Configuração de Frete' com 'Regras e integrações de cada transportadora.'. São os nomes do menu; nele, 'Cotação Frete' vira 'Cotação de Frete'. Sem selo, sem inglês e sem ícone pulsando.
- Arquivos: `src/pages/CotacaoFrete.tsx`, `src/pages/CotacaoMultiCanal.tsx`, `src/pages/Transportadoras.tsx`, `src/pages/GestaoRodonaves.tsx`, `src/pages/ConfiguracoesFrete.tsx`, `src/components/layout/menuSections.ts`, `src/lib/routes.ts`, `src/hooks/common/useGlobalSearch.test.tsx`
- Aceite: Há um só h1 de 24px em cada uma das 5 rotas (depende do PageHeader corrigido, E042); `grep -lE 'Quotation_Engine_Elite|Nexus_Blast_Enabled|Fleet_Matrix_Active|Carrier_Intelligence|Nexus Freight Config' src/pages/*.tsx | wc -l` retorna 0 (hoje 5); em 375 main.scrollWidth é igual a main.clientWidth em Transportadoras, Rodonaves, Cotação multicanal e Cotação de frete (hoje 395, 416, 382 e 448).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E042
- Status: [ ]

#### E046 — Trocar o visual de cartaz por texto normal

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: Peso máximo (890 usos), maiúsculas (1.020), itálico (241) e letras espaçadas (1.011) viraram padrão: em Cotação e Usuários até o rótulo grita.
- Usuário percebe: A tela fica calma e o que importa volta a se destacar.
- Evidência: `src/components/coletas/PickupDetailsDialog.tsx:719`, `src/components/dashboard/LogisticsMapWidget.tsx:208`, `src/pages/RastreamentoRealTime.tsx:199`, `src/components/common/FilterBar.tsx:116`, `src/components/common/PageHeader.tsx:85`, `src/components/common/RealtimeStatus.tsx:77`, `src/components/ui/card.tsx:201`, `src/pages/Transportadoras.lista.cobertura.test.tsx:200` (8 pontos)
- Mudança: Script de troca em uma passada: `font-black` e `font-extrabold` → `font-semibold`, e → `font-bold` quando o elemento é `h1` ou número de indicador; apagar as classes `italic`, `tracking-wide*`, `tracking-tight*`, `tracking-[...]` e `uppercase`. Fora das classes: apagar `textTransform: "uppercase"` em AnalyticsCharts.tsx:78 e 160, e `"text-transform": "uppercase"` em MapboxMap.tsx:494. Ordem: components/ui, components/common, demais components, features, pages. Nos dois testes de Transportadoras, linha 200, o seletor `p.italic.truncate` → `p[data-nome-transportadora]`, com esse atributo posto no `<p>` do nome em src/pages/Transportadoras.tsx:835.
- Arquivos: ``grep -rlE 'font-(black|extrabold)|["` ]italic["` ]|tracking-(wid|tight|\[)|["` :]uppercase["` ]' src --include=*.tsx --exclude=*.test.tsx``, `src/pages/Transportadoras.lista.cobertura.test.tsx`, `src/pages/Transportadoras.massa.cobertura.test.tsx`
- Aceite: ``grep -rnE 'font-(black|extrabold)|["` ]italic["` ]|tracking-(wid|tight|\[)|["` :]uppercase["` ]' src --include=*.tsx --exclude=*.test.tsx | wc -l`` retorna 0 (hoje 1252 linhas em 156 arquivos).
- Impacto: A · Esforço: G · Risco: M
- Depende de: —
- Status: [ ]

#### E047 — Trocar cores soltas pelas cores do sistema

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: Há 651 cores fixas (72 arquivos) e 1.223 usos de branco ou preto puro (116 arquivos): no tema claro o título some branco no branco e os filtros viram faixas cinza.
- Usuário percebe: O tema claro passa a ser usável e a mesma situação tem sempre a mesma cor.
- Evidência: `src/pages/RastreamentoPublico.tsx:318`, `src/components/common/FilterBar.tsx:80`, `src/components/common/FilterBar.tsx:120`, `src/components/common/CSVImporter.tsx:213`, `src/components/common/RealtimeStatus.tsx:44`, `src/components/common/RealtimeBadge.tsx:56`, `src/components/ui/badge.tsx:58`, `src/components/ui/progress.tsx:36`, `src/components/common/ImageUploader.tsx:92` (9 pontos)
- Mudança: amber, yellow e orange → `warning`; emerald, green, lime e teal → `success`; red, rose e pink → `destructive`; cyan, sky e blue → `info`; purple, indigo e violet → `chart-5`. Cinza: em texto de 50 a 300 → `text-foreground`, de 400 em diante → `text-muted-foreground`; em borda → `border-border`; em fundo → `bg-muted`. `text-white` → `text-foreground`; `text-white/x` → `text-muted-foreground`; `text-white` ou `text-black` sobre `bg-primary` → `text-primary-foreground`; `text-black` nos outros casos → `text-foreground`; `border-white/x` → `border-border`; `bg-white/x` → `bg-muted/50`; `bg-white`, `bg-black` e `bg-black/x` → `bg-card`, e `bg-popover` em menu e lista suspensa; título em degradê branco → `text-foreground`. Ficam como estão: components/labels, components/map, o fundo escuro de dialog, sheet, alert-dialog e drawer, e 5 fundos brancos com função: QR code (ConfigurarMfaDialog:71, MFAEnroll:154, RastreamentoRealTime:391), prévia de e-mail (DigestPreviewPanel:95) e impressão (Envios:1481).
- Arquivos: `grep -rlE '(text|bg|border|from|via|to|ring|fill|stroke|divide)-(white|black|(amber|yellow|orange|emerald|green|lime|teal|red|rose|pink|cyan|sky|blue|purple|indigo|violet|slate|gray|zinc)-[0-9]+)' src --include=*.tsx --exclude=*.test.tsx | grep -vE 'components/(labels|map)/|ui/(dialog|sheet|alert-dialog|drawer)'`
- Aceite: `grep -rnE '(text|bg|border|from|via|to|ring|fill|stroke|divide)-(white|black|(amber|yellow|orange|emerald|green|lime|teal|red|rose|pink|cyan|sky|blue|purple|indigo|violet|slate|gray|zinc)-[0-9]+)' src --include=*.tsx --exclude=*.test.tsx | grep -vE 'components/(labels|map)/|ui/(dialog|sheet|alert-dialog|drawer)' | wc -l` retorna 5, só os fundos brancos com função (hoje 1179). Com o tema claro em /transportadoras a 1366 px, o título tem contraste de 4,5 ou mais.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E036
- Status: [ ]

#### E048 — Fazer o tema claro ligar de verdade

- Onda: 3 Fontes e proporções globais
- Tipo: Correção
- Problema: Escolher Claro só tira a classe .dark, mas o tema claro mora em .light e a raiz é escura. Medido depois do clique: fundo continua rgb(5,8,15).
- Usuário percebe: Quem escolhe Claro passa a ver a tela clara.
- Evidência: `src/features/preferences/hooks/useUserPreferences.ts:207`, `src/index.css:121`, `src/index.css:52`, `src/features/preferences/hooks/useUserPreferences.ts:17` (4 pontos)
- Mudança: Em useUserPreferences.ts, linhas 207 a 211: `if (isDark) add("dark") else remove("dark")` → `root.classList.toggle("dark", isDark)` e `root.classList.toggle("light", !isDark)`. Na linha 17, `DEFAULT_PREFERENCES.theme` de `"system"` → `"dark"`, para o claro só ligar quando a pessoa escolher Claro ou Auto. Somar os dois casos do aceite em useUserPreferences.test.tsx.
- Arquivos: `src/features/preferences/hooks/useUserPreferences.ts`, `src/features/preferences/hooks/useUserPreferences.test.tsx`
- Aceite: Clicar Claro em Preferências deixa html com a classe light, sem dark, e o fundo do body com luminosidade acima de 90%. Usuário sem preferência salva, com o navegador em prefers-color-scheme light, continua com a classe dark.
- Impacto: A · Esforço: P · Risco: A
- Depende de: E039, E047
- Status: [ ]

#### E049 — Usar três cantos arredondados em vez de dezenove

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: As telas mostram 19 raios diferentes, de 0 a 42 px, e o código tem 177 raios feitos à mão em 41 arquivos.
- Usuário percebe: Botão, campo, cartão e janela parecem do mesmo sistema.
- Evidência: `src/components/ui/input.tsx:8`, `src/components/ui/select.tsx:20`, `src/components/ui/textarea.tsx:11`, `src/components/ui/button.tsx:32`, `src/components/ui/dialog.tsx:93`, `src/components/common/CSVImporter.tsx:276`, `src/pages/RastreamentoRealTime.tsx:226`, `src/components/ui/skeletons.cobertura.test.tsx:27` (8 pontos)
- Mudança: Controle `rounded-lg` (8 px), cartão e painel `rounded-xl` (12), janela e folha lateral `rounded-2xl` (16), selo `rounded-full`. `rounded-md`, `rounded-sm` e `rounded` sozinho → `rounded-lg`, menos a caixa de seleção, que fica com 4 px. `rounded-[...]` e `rounded-3xl` → `rounded-xl` no cartão e `rounded-2xl` na janela; a mesma regra vale para `rounded-t-[...]` e iguais.
- Arquivos: ``grep -rlE 'rounded-([trbl]{1,2}-)?(\[|3xl)|rounded(-(sm|md))?["` ]' src --include=*.tsx --exclude=*.test.tsx``, `src/components/ui/skeletons.cobertura.test.tsx`
- Aceite: `grep -rnE 'rounded-([trbl]{1,2}-)?(\[|3xl)' src --include=*.tsx --exclude=*.test.tsx | wc -l` retorna 0 (hoje 224) e ``grep -rnE 'rounded(-(sm|md))?["` ]' src --include=*.tsx --exclude=*.test.tsx | wc -l`` retorna 1, a caixa de seleção (hoje 173). Em /clientes, /lixeira e /cotacao-frete a 1366 px só aparecem raios de 0, 4, 8, 12, 16 px e pílula.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E033
- Status: [ ]

#### E050 — Trocar o cabeçalho de Relatórios pelo padrão e parar o vazamento no celular

- Onda: 3 Fontes e proporções globais
- Tipo: Correção
- Problema: O título é 'Métricas Nexus' em 52,5 px, com 'Insights_Engine_Active' e 'DATA • ANALYTICS • PERFORMANCE'. Em 375 esse texto passa da borda e a página inteira anda para o lado (444 px em 375).
- Usuário percebe: A pessoa vê o nome que clicou no menu, e a tela fica firme no celular.
- Evidência: `src/pages/Relatorios.tsx:344`, `src/pages/Relatorios.tsx:352`, `src/pages/Relatorios.tsx:357`, `src/pages/Relatorios.tsx:361` (4 pontos)
- Mudança: h1 próprio, ícone animado e selo das linhas 344 a 365 → PageHeader com título 'Relatórios' em `text-titulo-pagina` e descrição 'Números de coletas, envios e fretes internos.'. Os botões ao lado do título vão para a prop `actions`.
- Arquivos: `src/pages/Relatorios.tsx`
- Aceite: Em 375 px, `main.scrollWidth` é igual a `main.clientWidth` (hoje 444 em 375). `grep -cE 'Nexus|Insights_Engine' src/pages/Relatorios.tsx` retorna 0 (hoje 2).
- Impacto: A · Esforço: P · Risco: B
- Depende de: E042
- Status: [ ]

#### E051 — Limitar sombra, brilho e movimento ao que informa

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: São 267 sombras grandes, 141 sombras feitas à mão, 182 fundos desfocados, 251 animações que não param e 169 transições de meio segundo ou mais.
- Usuário percebe: A tela responde mais rápido e nada pisca sem motivo.
- Evidência: `tailwind.config.ts:136`, `tailwind.config.ts:266`, `src/components/common/FilterBar.tsx:183`, `src/components/common/FilterBar.tsx:201`, `src/components/common/StepProgress.tsx:120`, `src/components/common/CSVImporter.tsx:217`, `src/components/dashboard/FavoriteMetricsBar.tsx:363`, `src/components/ui/badge.tsx:48`, `src/components/ui/button.tsx:12`, `src/pages/CalendarioLogistico.tsx:108`, `src/components/common/ConfirmProvider.tsx:50` (11 pontos)
- Mudança: `shadow-xl`, `shadow-2xl`, `shadow-inner` e `shadow-[...]` → `shadow-lg` na janela, `shadow-md` no menu e no popover e `shadow-sm` em todo o resto. Apagar todo `backdrop-blur*`. No tailwind.config.ts, apagar `pulse-ring`, `float`, `glow-pulse`, `spin-slow`, `gradient-x`, `gradient-y`, `sparkle` e `ping-slow` e os usos delas; `shimmer` fica. `duration-500`, `700` e `1000` → `duration-200`. Apagar `animate-ping` e `animate-bounce`; `animate-pulse` fica só em esqueleto de carregamento e sai de ícone, ponto e texto, inclusive o `pulseClass` de ConfirmProvider:46 e 50, que vira "". Em StepProgress.tsx, apagar o anel que não para (linhas 115 a 122). Ajustar os testes que procuram essas classes: card.cobertura (34, 176 e 187), MobileQuickActions.cobertura (126, buscar por `[data-fundo-menu]`, atributo novo em MobileQuickActions.tsx:106) e ConfirmProvider.test (115).
- Arquivos: `tailwind.config.ts`, `grep -rlE 'shadow-(xl|2xl|inner|\[)|duration-(500|700|1000)|animate-(ping|bounce|pulse|float|glow-pulse|spin-slow|gradient-[xy]|sparkle)|backdrop-blur' src --include=*.tsx --exclude=*.test.tsx`, `src/components/common/StepProgress.tsx`, `src/components/ui/card.cobertura.test.tsx`, `src/components/layout/MobileQuickActions.cobertura.test.tsx`, `src/components/common/ConfirmProvider.test.tsx`
- Aceite: `grep -rnE 'shadow-(xl|2xl|inner|\[)|duration-(500|700|1000)|animate-(ping|bounce|pulse-ring|float|glow-pulse|spin-slow|gradient-[xy]|sparkle)|backdrop-blur' src --include=*.tsx --exclude=*.test.tsx | wc -l` retorna 0 (hoje 697).
- Impacto: M · Esforço: G · Risco: B
- Depende de: —
- Status: [ ]

### Onda 4: Componentes base

#### E052 — Devolver o espaço que a camada animada anula nas abas e na confirmação

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: A aba põe uma camada extra em volta do conteúdo e o `space-y` da tela deixa de valer: na coleta e no despacho os cartões ficam com 0 px entre eles, e há 99 usos assim em 28 arquivos. Na confirmação, usada em 12 arquivos, a mesma camada faz o texto encostar nos botões: 0 px em 375 e cerca de 2 px em 1366.
- Usuário percebe: Cada bloco fica separado do outro, e a pessoa acha a informação e os botões sem procurar.
- Evidência: `src/components/ui/tabs.tsx:116`, `src/components/coletas/PickupDetailsDialog.tsx:499`, `src/components/shipping/ExpeditionDetailsDialog.tsx:269`, `src/pages/FretesInternos.tsx:783`, `src/components/common/ConfirmDialog.tsx:61`, `src/components/common/ConfirmDialog.tsx:84`, `src/components/ui/tabs.tsx:106`, `src/components/ui/tabs.tsx:115`, `src/pages/RotasTransportadoras.tsx:137`, `src/pages/CotacaoFrete.tsx:285`, `src/pages/TransportadorasForm.tsx:39`, `src/components/rodonaves/RTEAdvancedQuotation.tsx:229`, `src/components/common/ConfirmDialog.tsx:75` (13 pontos)
- Mudança: tabs.tsx: com animação ligada, a `className` recebida sai do `TabsPrimitive.Content` e vai para o `m.div`; o Content fica só com as classes de foco. Com `animated={false}`, a `className` continua no Content. ConfirmDialog.tsx: o `m.div` da linha 61, sem classe → `className="grid gap-6"`, e o `my-4` da linha 75 sai.
- Arquivos: `src/components/ui/tabs.tsx`, `src/components/common/ConfirmDialog.tsx`
- Aceite: Em 1366, com E033 aplicado, a distância entre blocos na aba Detalhes da coleta e do despacho é 24 px e no detalhe do frete é 16 px (hoje 0). Na confirmação, a distância entre texto e botões é 24 px em 375 e em 1366 (hoje 0 e 2).
- Impacto: A · Esforço: P · Risco: M
- Depende de: E033
- Status: [ ]

#### E053 — Suavizar o realce de item com mouse ou teclado

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: O realce usa ciano vivo `188 100% 50%`, e o texto secundário por cima cai para contraste 1,57 (o mínimo é 4,5). Aparece na busca, no sino, no envelope e no sino de SLA. A classe bg-accent está em 46 linhas.
- Usuário percebe: O item sob o mouse fica discreto e legível, sem um bloco ciano piscando.
- Evidência: `src/index.css:86`, `src/components/search/GlobalSearch.tsx:117`, `src/components/ui/button.tsx:20`, `src/components/notifications/NotificationCenter.tsx:128`, `src/pages/DashboardExecutivo.tsx:406`, `src/pages/InteligenciaFrete.tsx:53`, `src/pages/CustosDashboard.tsx:59` (7 pontos)
- Mudança: No tema escuro do index.css, --accent: 188 100% 50% vira 217 33% 17% e --accent-foreground: 222 47% 4% vira 210 40% 98%. Onde a variável é cor de dado, trocar hsl(var(--accent)) por hsl(var(--chart-5)), que não repete o azul primário: DashboardExecutivo:406, InteligenciaFrete:53, CustosDashboard:59, 490 e 492. Onde é enfeite, trocar from-accent, to-accent, bg-accent/10 e border-accent/20 por primary: CalendarioLogistico:108 e 116, Conquistas:107, NotificationCenter:171.
- Arquivos: `src/index.css`, `src/pages/DashboardExecutivo.tsx`, `src/pages/InteligenciaFrete.tsx`, `src/pages/CustosDashboard.tsx`, `src/pages/CalendarioLogistico.tsx`, `src/pages/Conquistas.tsx`, `src/components/notifications/NotificationCenter.tsx`
- Aceite: No tema escuro, o contraste de `text-muted-foreground` sobre `bg-accent` é 4,5 ou mais (hoje 1,57; calculado com a cor nova: 5,77). `grep -rn "hsl(var(--accent))" src/pages | wc -l` retorna 0 (hoje 5).
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

#### E054 — Impedir que o formulário apareça embaixo dos botões da janela

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: O rodapé da janela para 15 px acima da borda de baixo e a rolagem mostra pedaços de campo nesse vão (medido em Novo Cliente, 1366×768).
- Usuário percebe: Os botões Cancelar e Salvar ficam limpos, sem campo cortado por trás.
- Evidência: `src/components/ui/dialog.tsx:44`, `src/components/ui/dialog.tsx:241`, `src/components/ui/dialog.tsx:244`, `src/components/ui/dialog.tsx:247`, `src/pages/Clientes.tsx:995`, `src/components/integrations/WebhookManager.tsx:318`, `src/components/coletas/PickupDialog.tsx:358` (7 pontos)
- Mudança: DialogFooter em dialog.tsx, linhas 241 a 247 → `flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sticky -bottom-4 -mx-4 -mb-4 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6 sm:pb-4 z-10 border-t border-border bg-background`, mantendo as classes de largura dos botões. Saem `bg-background/95`, `backdrop-blur`, `supports-[...]`, `md:pb-0` e `sm:space-x-2`. Tirar o `sticky bottom-0` próprio de WebhookManager:318, MitigationHistoryPanel:218, GeoBlockingPanel:283 e IPAccessRuleDialog:81. Em PickupDialog.tsx, tirar o `p-8` da linha 358 e o `pt-4` da linha 661, para a janela usar o recuo padrão que o rodapé compensa.
- Arquivos: `src/components/ui/dialog.tsx`, `src/components/integrations/WebhookManager.tsx`, `src/components/predictions/MitigationHistoryPanel.tsx`, `src/components/security/GeoBlockingPanel.tsx`, `src/components/security/IPAccessRuleDialog.tsx`, `src/components/coletas/PickupDialog.tsx`
- Aceite: Em Novo Cliente a 1366×768 e a 375 px, com a rolagem no meio, a distância entre a base do rodapé e a base da janela é de até 1 px (hoje 15 px).
- Impacto: A · Esforço: M · Risco: M
- Depende de: E034
- Status: [ ]

#### E055 — Pôr busca e filtros em uma linha de 36 px com texto comum

- Onda: 4 Componentes base
- Tipo: Ajuste
- Problema: A barra ocupa 3 linhas e 142 px em Clientes a 1366: busca de 49 px, seletores de 44 px, e frases como "REFINAR GRID", "REGISTROS_SYNC" e "VUE_GRID_ACTIVE". Ela é usada em 17 telas.
- Usuário percebe: A lista sobe na tela e a pessoa entende quantos registros está vendo.
- Evidência: `src/components/common/FilterBar.tsx:80`, `src/components/common/FilterBar.tsx:109`, `src/components/common/FilterBar.tsx:116`, `src/components/common/FilterBar.tsx:145`, `src/components/common/FilterBar.tsx:171`, `src/components/common/FilterBar.tsx:187`, `src/components/common/FilterBar.tsx:202` (7 pontos)
- Mudança: A partir de 1024 px, uma linha `flex items-center gap-2`: busca `lg:h-9 lg:min-h-9 min-w-48 max-w-sm flex-1` com `leftIcon`, seletores e datas `lg:h-9 lg:min-h-9 w-auto min-w-40`, o espaço `acoes`, que sai de dentro do campo de busca, botão "Limpar filtros" (`ghost`, `sm`) e contagem à direita com `ml-auto text-sm text-muted-foreground`: "24 registros" ou "8 de 24 registros". Abaixo de 1024 px a linha quebra com `flex-wrap`. Remover "Refinar Grid" e "VUE_GRID_ACTIVE". Trocar o texto esperado em FilterBar.test.tsx:115 a 130.
- Arquivos: `src/components/common/FilterBar.tsx`, `src/components/common/FilterBar.test.tsx`
- Aceite: Em /clientes a 1366 px a barra toda mede até 40 px de altura (hoje 142). `grep -cE 'SYNC|VUE_|Grid|DE \$' src/components/common/FilterBar.tsx` retorna 0 (hoje 4).
- Impacto: A · Esforço: M · Risco: M
- Depende de: E033
- Status: [ ]

#### E056 — Desenhar caixa de seleção e chave no tamanho certo no celular

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: A regra de toque força 44×44 px em todo botão. A caixa de 16 px vira um quadrado branco de 44 px e a chave de 24 px de altura vira um círculo.
- Usuário percebe: No celular, a caixa e a chave aparecem no tamanho normal, dá para ver se estão ligadas e o toque continua fácil.
- Evidência: `src/index.css:456`, `src/components/ui/checkbox.tsx:14`, `src/components/ui/switch.tsx:12` (3 pontos)
- Mudança: Pôr `data-alvo-compacto` no Root de Checkbox e de Switch, o que tira os dois da regra de src/index.css:456, e somar `relative before:absolute before:content-['']` com a área de toque invisível: `before:-inset-4` na caixa e `before:inset-x-0 before:-inset-y-3` na chave. A área conta a partir de dentro da borda, então a caixa fica com 46×46 px de toque e a chave com 44 px de altura.
- Arquivos: `src/components/ui/checkbox.tsx`, `src/components/ui/switch.tsx`
- Aceite: Em 375 px com toque, com E033 aplicado, a caixa mede 16×16 px (hoje 44×44) e a chave 44×24 px. Tocar 12 px fora da borda da caixa ainda marca.
- Impacto: A · Esforço: P · Risco: M
- Depende de: E033
- Status: [ ]

#### E057 — Mostrar no seletor qual filtro é aquele

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: Quando nada está escolhido, cada seletor mostra só "TODOS": em Clientes há dois iguais lado a lado e o nome do filtro nunca aparece nem para leitor de tela.
- Usuário percebe: A pessoa sabe se está filtrando por estado ou por cobertura antes de abrir.
- Evidência: `src/components/common/FilterBar.tsx:114`, `src/components/common/FilterBar.tsx:146`, `src/components/common/FilterBar.tsx:149`, `src/pages/Clientes.tsx:698`, `src/pages/LojaRecompensas.tsx:318`, `src/pages/Ranking.tsx:345`, `src/pages/Clientes.tsx:702`, `src/pages/Conquistas.tsx:505`, `src/pages/LojaRecompensas.tsx:322`, `src/pages/Notificacoes.tsx:236`, `src/pages/Clientes.tsx:709`, `src/pages/Clientes.tsx:713`, `src/pages/Clientes.tsx:202` (13 pontos)
- Mudança: O item "all" passa a dizer "Estado: todos" (`${filter.label}: todos`) e o SelectTrigger recebe `aria-label={filter.label}`. O mesmo para `statusLabel`. Em Clientes, o filtro "Malha RTE" passa a se chamar "Rodonaves", "Fora da malha" vira "Não atende" e "Nao conferido" vira "Não conferido".
- Arquivos: `src/components/common/FilterBar.tsx`, `src/pages/Clientes.tsx`
- Aceite: Em /clientes os seletores mostram "Estado: todos" e "Rodonaves: todos" e têm nome acessível diferente.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E055
- Status: [ ]

#### E058 — Tirar o recuo dobrado dos cartões

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: O cartão tem recuo e as partes de dentro têm outro igual: o texto começa a 29 px da borda hoje e começaria a 48 px com a base de 16 px. Já há mais de 38 combinações de correção pelo código.
- Usuário percebe: Cabe mais informação no mesmo espaço, com a mesma margem em todo cartão.
- Evidência: `src/components/ui/card.tsx:38`, `src/components/ui/card.tsx:82`, `src/components/ui/card.tsx:125`, `src/pages/admin/Organizacoes.tsx:208`, `src/pages/admin/Organizacoes.tsx:209`, `src/components/eventos/EntregasTravadasPanel.tsx:158`, `src/components/eventos/FilaDeEventosPanel.tsx:186`, `src/pages/admin-telemetria/TelemetryTable.tsx:52` (8 pontos)
- Mudança: Em card.tsx, apagar a opção `size` de `cardVariants` (linhas 38 a 43 e o padrão), que nenhuma tela usa: o Card fica sem recuo próprio. CardHeader `p-4 sm:p-6` → `p-4 pb-2`, e com `gradient` sai a margem negativa `-m-4 sm:-m-6 mb-0 p-4 sm:p-6`. CardContent `p-4 sm:p-6 pt-0` → `p-4 [&:not(:first-child)]:pt-0`. CardFooter `p-4 sm:p-6 pt-0` → `p-4 pt-0`. Os 15 cartões que não usam CardHeader nem CardContent não mudam: 13 já trazem recuo próprio, GestaoBox:344 tem recuo nas partes de dentro e RastreamentoRealTime:545 é um mapa que vai até a borda. No teste, tirar `size="lg"` (linha 24) e a espera de `sm:p-8` (linha 35).
- Arquivos: `src/components/ui/card.tsx`, `src/components/ui/card.cobertura.test.tsx`
- Aceite: Com E033 e E034 aplicados, em /faturas-transportadora a 1366 px o texto do indicador começa a 17 px da borda externa do cartão (hoje 29 px), e em um cartão só com CardContent o recuo de cima é 16 px.
- Impacto: A · Esforço: M · Risco: A
- Depende de: E034
- Status: [ ]

#### E059 — Igualar campo, seletor e texto longo e ligar o erro ao campo

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: Campo e seletor têm cantos e anéis de foco diferentes, o campo acumula três anéis, e a mensagem de erro não é ligada ao campo: o leitor de tela não a lê. Há 67 alturas trocadas à mão.
- Usuário percebe: O formulário fica alinhado e quem erra ouve e vê qual campo corrigir.
- Evidência: `src/components/ui/input.tsx:24`, `src/components/ui/input.tsx:81`, `src/components/ui/input.tsx:122`, `src/components/ui/input.tsx:166`, `src/components/ui/textarea.tsx:11`, `src/components/ui/select.tsx:20`, `src/components/ui/MaskedInput.tsx:51` (7 pontos)
- Mudança: Campo e seletor: `h-9 rounded-lg border border-input bg-background px-3 text-base sm:text-sm hover:border-muted-foreground`. Texto longo: igual, com `min-h-20 py-2` no lugar de `h-9`. Só o anel global de foco. Tamanhos `sm` 32, `default` 36, `lg` 40; `xl` → `lg`. Com `error`: `border-destructive`, `aria-invalid`, `aria-describedby` com id de `useId` e mensagem `text-xs text-destructive` com `role="alert"`; vale também em Textarea e SelectTrigger. No Input, pôr `{...props}` antes de `onFocus` e `onBlur` (linha 122). No bloco `pointer: coarse` de src/index.css, somar `input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), select, textarea` com `min-height: 44px`; o seletor já é botão e entra na regra de hoje.
- Arquivos: `src/components/ui/input.tsx`, `src/components/ui/textarea.tsx`, `src/components/ui/select.tsx`, `src/components/ui/MaskedInput.tsx`, `src/index.css`
- Aceite: Em /cotacao-frete a 1366 px, com E033 aplicado, campo e seletor medem 36 px e têm canto de 8 px (hoje 44 px, com 7 e 5 px). Teste: `<Input error="x"/>` tem `aria-invalid="true"` e descrição acessível "x". Em 375 px com toque, campo e seletor medem 44 px ou mais.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E033
- Status: [ ]

#### E060 — Tornar legível o botão de escolher arquivo

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: O botão dentro do campo de arquivo usa a cor padrão do navegador, preto sobre fundo quase preto: "Choose File" some nos dois importadores.
- Usuário percebe: A pessoa enxerga onde clicar para enviar a planilha.
- Evidência: `src/components/ui/input.tsx:8`, `src/components/common/CSVImporter.tsx:213`, `src/components/common/ExcelImporter.tsx:147`, `src/components/common/CSVImporter.tsx:216`, `src/components/common/ExcelImporter.tsx:139`, `src/components/common/ExcelImporter.tsx:142` (6 pontos)
- Mudança: No Input (linha 8), somar `file:mr-3 file:text-foreground` às classes `file:` que já existem. Nos dois importadores, o campo nativo recebe `sr-only` e `tabIndex={-1}`, e um botão `outline` "Escolher arquivo" o aciona por `ref`, com o nome do arquivo ao lado em `text-sm truncate` e "Nenhum arquivo escolhido" quando vazio. No ExcelImporter, o rótulo da linha 139 ganha `htmlFor="excel-upload"` e o campo ganha esse `id`. O campo continua no formulário, para os testes.
- Arquivos: `src/components/ui/input.tsx`, `src/components/common/CSVImporter.tsx`, `src/components/common/ExcelImporter.tsx`
- Aceite: Em /importacao-massa a 375 e a 1366 px, os dois cartões mostram "Escolher arquivo" com contraste de 4,5 ou mais. `grep -c "file:text-foreground" src/components/ui/input.tsx` retorna 1 (hoje 0).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E061 — Reduzir o botão a quatro versões, mais o link de texto, e três alturas

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: São 10 versões e 7 tamanhos, com altura mínima embutida que anula 213 ajustes (`h-8` continua com 36 ou 44 px). Em 78 telas há 27 alturas de botão.
- Usuário percebe: Botões lado a lado ficam com a mesma altura e o principal é sempre reconhecível.
- Evidência: `src/components/ui/button.tsx:7`, `src/components/ui/button.tsx:12`, `src/components/ui/button.tsx:16`, `src/components/ui/button.tsx:22`, `src/components/ui/button.tsx:28`, `src/components/ui/button.tsx:31`, `src/components/ui/button.tsx:32`, `src/components/common/Pagination.tsx:80`, `src/components/common/BulkActions.tsx:150`, `src/components/common/ExcelImporter.tsx:240`, `src/components/common/DateRangePicker.tsx:185` (11 pontos)
- Mudança: Versões: `default` (cor lisa, sem degradê, sombra nem aumento), `outline` (`border`), `ghost` e `destructive`. `link` continua só como link de texto (3 usos: AuthFormPanel, Coletas e RastreamentoPublico). Trocas, todas no mesmo PR: `premium`, `glow` e `success` → `default`; `secondary` e `warning` → `outline`. Alturas: `sm` 32, `default` 36, `lg` 40; `xl` → `lg`; ícone quadrado `icon` 36, `icon-sm` 32, `icon-lg` 40. Tirar todo `min-h-*` do componente e o `min-h-[44px]` das telas: a regra de index.css:455 já garante 44 px no toque. Ícone interno de 16 px pelo componente.
- Arquivos: `src/components/ui/button.tsx`, `grep -rlE 'variant="(premium|secondary|warning|success|glow)"|size="xl"|min-h-\[44px\]' src --include=*.tsx`
- Aceite: `grep -cE "premium|glow|gradient|min-h-" src/components/ui/button.tsx` retorna 0 (hoje 14) e `grep -c "min-w-\[44px\]" src/components/common/Pagination.tsx` retorna 0 (hoje 4). Em /lixeira a 1366 px, com E033 aplicado, os botões medem 32, 36 ou 40 px; a 375 px com toque, 44 px ou mais.
- Impacto: A · Esforço: G · Risco: A
- Depende de: E033
- Status: [ ]

#### E062 — Compactar a tabela para 40 px por linha com cabeçalho fixo

- Onda: 4 Componentes base
- Tipo: Ajuste
- Problema: As linhas medem de 33 a 101 px (65 em Lixeira, 82 em Entregas), o cabeçalho é em maiúsculas e não fica fixo em nenhuma das telas medidas: em 1366 px cabem de 0 a 5 linhas.
- Usuário percebe: Cabem mais registros por tela e o nome da coluna não some ao rolar.
- Evidência: `src/components/ui/table.tsx:6`, `src/components/ui/table.tsx:149`, `src/components/ui/table.tsx:182`, `src/components/common/ResponsiveTable.tsx:120`, `src/components/common/ResponsiveTable.tsx:248`, `src/components/common/ResponsiveTable.tsx:253`, `src/components/layout/MainLayout.tsx:78`, `src/pages/CentralRastreamento.tsx:450` (8 pontos)
- Mudança: Célula `h-10 px-3 py-[calc(var(--table-padding,1rem)/2)]` (8 px na densidade padrão) e `[&:has(button)]:py-1`, para a linha com botão de 32 px ficar em 40 px; cabeçalho `h-9 text-xs font-medium text-muted-foreground bg-card`, sem maiúsculas. Em MainLayout:98, `md:p-8` → `md:p-6`. Para fixar: em MainLayout:78, `min-h-screen` → `h-dvh`, para o main rolar, como ScrollToTop e ScrollRestoration já esperam; em ResponsiveTable:248, `overflow-hidden` → `overflow-clip`; em table.tsx:6, `overflow-auto` → `overflow-x-auto xl:overflow-x-clip`; thead `xl:sticky xl:-top-6 z-fixo`, que desconta o recuo de 24 px do main. Nova propriedade `rolagemLateral` em ResponsiveTable mantém `overflow-x-auto` e cabeçalho solto; usar na tabela mais larga de /entregas e /central-rastreamento, que passa da largura em 1366 px. Botões de linha `size="sm"` (32 px).
- Arquivos: `src/components/ui/table.tsx`, `src/components/common/ResponsiveTable.tsx`, `src/components/layout/MainLayout.tsx`, `src/pages/CentralRastreamento.tsx`
- Aceite: Em /lixeira a 1366 px cada linha, com ou sem botão, mede de 40 a 41 px com a borda (hoje 65 com botão), o recuo do main é de 24 px e, após rolar 600 px, o topo do cabeçalho da tabela coincide com o topo do main, com até 1 px de diferença. Em /entregas a 1366 px a tabela mais larga ainda rola para o lado e mostra a última coluna.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E034, E041, E061
- Status: [ ]

#### E063 — Compactar o indicador e pôr o nome em cima do número

- Onda: 4 Componentes base
- Tipo: Ajuste
- Problema: O indicador compartilhado perdeu fundo e borda e gasta cerca de 85 px com ícone, número e nome em três linhas; o número sai sem formato brasileiro garantido.
- Usuário percebe: Os números do topo cabem numa faixa e a lista começa antes.
- Evidência: `src/components/common/StatsCard.tsx:36`, `src/components/common/StatsCard.tsx:43`, `src/components/common/StatsCard.tsx:65`, `src/components/common/StatsCard.tsx:66`, `src/components/common/StatsCard.tsx:95` (5 pontos)
- Mudança: StatsCard: `rounded-xl border border-border bg-card shadow-sm px-4 py-3`; primeira linha com nome `text-xs text-muted-foreground` e ícone de 16 px à direita; segunda linha com número `text-numero tabular-nums` e, ao lado, variação e `trendLabel` em `text-xs`, até 80 px. `value.toLocaleString()` → `formatNumber(value)`. Aceitar `onClick`, que o transforma em `<button>`. Apagar StatsCardCompact. Duas propriedades novas: `valorLongo`, que usa `text-titulo-secao sm:text-numero` para dinheiro não cortar no celular, e `valorCompleto`, que vira o `title` do número. Somar `formatCurrencyCurto` em formatters.ts, com `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 })` ("R$ 27 bi"). O KPICard do início fica com a E075.
- Arquivos: `src/components/common/StatsCard.tsx`, `src/lib/formatters.ts`
- Aceite: Em /clientes a 1366 px cada indicador tem borda de 1 px e até 80 px de altura (hoje 0 e 87,5). `grep -c "toLocaleString()" src/components/common/StatsCard.tsx` retorna 0 (hoje 2).
- Impacto: M · Esforço: M · Risco: B
- Depende de: E037
- Status: [ ]

#### E064 — Reduzir os selos a seis cores e cortar texto longo

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: O selo tem 29 versões, entre degradês, brilho e pulsar, sem limite de largura; o X de remover tem 16 px e nenhum nome.
- Usuário percebe: A cor do selo passa a dizer a situação, sempre do mesmo jeito.
- Evidência: `src/components/ui/badge.tsx:16`, `src/components/ui/badge.tsx:25`, `src/components/ui/badge.tsx:48`, `src/components/ui/badge.tsx:58`, `src/components/ui/badge.tsx:60`, `src/components/ui/badge.tsx:62`, `src/components/ui/badge.tsx:118`, `src/components/alertas/NotificacoesCustoPanel.tsx:18`, `src/pages/CotacaoMultiCanal.tsx:1458` (9 pontos)
- Mudança: Versões: `neutral`, `primary`, `success`, `warning`, `destructive`, `info`, com fundo a 15%, texto na cor, sem borda nem sombra, `rounded-full px-2 py-0.5 text-xs font-medium max-w-48`; o texto vai em um `<span className="truncate">`. Ficam como apelidos, para as telas não mudarem agora: `default` = `primary`; `outline` e `secondary` = `neutral`. As outras saem. Só duas ainda são usadas: em NotificacoesCustoPanel:16 a 19, `soft-warning` → `warning` e `soft-danger` → `destructive`; em CotacaoMultiCanal:1458, 1464 e 1470, `ghost` → `neutral`. Apagar também a propriedade `animation`, sem uso. Botão remover com `aria-label="Remover"` e 24 px.
- Arquivos: `src/components/ui/badge.tsx`, `src/components/alertas/NotificacoesCustoPanel.tsx`, `src/pages/CotacaoMultiCanal.tsx`
- Aceite: `grep -cE 'gradient|glow|animate-pulse|border-2|(yellow|orange|gray)-[0-9]' src/components/ui/badge.tsx` retorna 0 (hoje 21). Em /clientes a 1366 px nenhum selo passa de 192 px.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E033
- Status: [ ]

#### E065 — Usar um só mapa de nome e cor para cada situação

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: O nome "Em Trânsito" está escrito em 11 arquivos, com cores que mudam de tela para tela: amarelo em Envios e Coletas, roxo em Logística Reversa, azul em Fretes Internos. O componente StatusBadge, feito para isso, não é usado por ninguém.
- Usuário percebe: A mesma situação tem o mesmo nome e a mesma cor em toda tela.
- Evidência: `src/components/common/StatusBadge.tsx:12`, `src/components/common/statusHelpers.ts:28`, `src/components/analytics/DrillDownModal.tsx:46`, `src/hooks/logistics/deliveryStatus.ts:33`, `src/hooks/logistics/useUnifiedTracking.tsx:62`, `src/lib/statusTransitions.ts:65`, `src/pages/Envios.tsx:198`, `src/pages/Coletas.tsx:91`, `src/pages/LogisticaReversa.tsx:85`, `src/pages/RastreamentoPublico.tsx:108`, `src/pages/FretesInternos.tsx:118`, `src/pages/Coletas.tsx:1214` (12 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: Manter `statusConfigs` como fonte única, com as cores do selo de E064: em trânsito `info`, entregue e concluído `success`, pendente, atenção e divergência `warning`, erro e ocorrência `destructive`, cancelado e aguardando `neutral`, despachado e saiu para entrega `primary`. Envios, Coletas, LogisticaReversa e FretesInternos usam `<StatusBadge status={x} />` e apagam o mapa próprio; entram em `statusConfigs`: `aguardando_liberacao` "Aguardando Liberação" `neutral`, `cotacao_frete` "Cotação de Frete" `info`, `nf_emitida` "NF Emitida" `info`, `aprovado` "Aprovado" `info`, `recebido` "Recebido" `success`, `extraviado` "Extraviado" `destructive` e `cancelado` "Cancelado" `neutral`. O rastreio público mantém os nomes e as frases que escreve para o cliente. Situação desconhecida troca `_` por espaço.
- Arquivos: `src/components/common/StatusBadge.tsx`, `src/components/common/statusHelpers.ts`, `src/pages/Envios.tsx`, `src/pages/Coletas.tsx`, `src/pages/LogisticaReversa.tsx`, `src/pages/FretesInternos.tsx`
- Aceite: `grep -rnE "em_transito: *\{" src/pages src/components/analytics --include=*.tsx --exclude=RastreamentoPublico.tsx | wc -l` retorna 0 (hoje 4). "Em Trânsito" tem a mesma cor em /envios e /coletas a 1366 px.
- Impacto: M · Esforço: M · Risco: M
- Depende de: E064
- Status: [ ]

#### E066 — Alinhar o título das colunas numéricas com os números em todas as tabelas

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: O cabeçalho envolve o texto em um div flex que ignora text-right e text-center; em Exportação 'VALOR' fica a cerca de 90 px do fim do número. São 63 usos de text-right em cabeçalho, em 30 arquivos.
- Usuário percebe: O nome da coluna fica logo acima dos números, e dá para ler a tabela de cima a baixo sem se perder.
- Evidência: `src/components/ui/table.tsx:157`, `src/pages/ExportacaoDados.tsx:466`, `src/pages/PainelOTIF.tsx:564`, `src/pages/PainelOTIF.tsx:511`, `src/pages/ConciliacaoAutomatica.tsx:536`, `src/pages/conciliacao/ConciliacaoItensTable.tsx:95`, `src/pages/FaturasTransportadora.tsx:1164`, `src/pages/conciliacao/ConciliacaoDialogs.tsx:151`, `src/components/common/ResponsiveTable.tsx:253`, `src/pages/admin-telemetria/TelemetryTable.tsx:82` (10 pontos)
- Mudança: Em table.tsx:157, o div `flex items-center gap-2` → `inline-flex items-center gap-2`, que respeita o alinhamento do th.
- Arquivos: `src/components/ui/table.tsx`
- Aceite: Em /exportacao a 1366 px, a borda direita do texto "VALOR" e a dos valores diferem no máximo 1 px (hoje cerca de 90 px).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E067 — Usar a mesma moldura nas três janelas do sistema

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Janela, painel lateral e confirmação têm fundos (60% e 80% de preto), tempos (200, 300 e 500 ms) e cantos diferentes; a confirmação encosta nas bordas do celular e não rola.
- Usuário percebe: Toda janela abre igual e cabe em qualquer tela.
- Evidência: `src/components/ui/dialog.tsx:29`, `src/components/ui/dialog.tsx:50`, `src/components/ui/dialog.tsx:84`, `src/components/ui/dialog.tsx:192`, `src/components/ui/dialog.tsx:268`, `src/components/ui/dialog.tsx:301`, `src/components/ui/sheet.tsx:22`, `src/components/ui/sheet.tsx:32`, `src/components/ui/alert-dialog.tsx:19`, `src/components/ui/alert-dialog.tsx:37`, `src/components/ui/dialog.tsx:190`, `src/components/ui/sheet.tsx:60` (12 pontos)
- Mudança: Fundo único `bg-black/60` sem desfoque. Janela e confirmação: abrir e fechar em 250 ms com opacidade, sem deslizar. Painel lateral: 250 ms, deslizando do lado. Janela e confirmação `rounded-2xl border border-border shadow-lg p-4 sm:p-6`; abaixo de 640 px a janela continua em tela cheia e sem canto; painel arredonda só o lado de dentro. Título `text-titulo-cartao` na mesma linha do botão fechar (36 px, sem aumento). Larguras `sm` 384, `default` 512, `lg` 672, `xl` 896. AlertDialog: `w-[calc(100%-2rem)] max-h-[85dvh] overflow-y-auto`.
- Arquivos: `src/components/ui/dialog.tsx`, `src/components/ui/sheet.tsx`, `src/components/ui/alert-dialog.tsx`
- Aceite: As três janelas têm fundo `rgba(0,0,0,0.6)`, canto de 16 px (a janela, de 640 px em diante) e 250 ms. A 375 px a confirmação fica a 16 px de cada lado. Em Novo Cliente a 1366 px, título e X têm o mesmo centro vertical, com até 1 px de diferença.
- Impacto: M · Esforço: M · Risco: M
- Depende de: E037
- Status: [ ]

### Onda 5: Telas das tarefas frequentes

#### E068 — Trazer os quatro indicadores do dia para o topo do início

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Os indicadores Pendentes, Em trânsito, Finalizadas e Problemas começam em y≈1.873 px em 1366×768; é preciso rolar 2,4 telas numa página de 6.432 px.
- Usuário percebe: Ao abrir o sistema, a pessoa vê primeiro quantas entregas estão em curso e quantas têm problema.
- Evidência: `src/components/dashboard/widgetOrder.ts:9`, `src/components/dashboard/widgetOrder.ts:10`, `src/components/dashboard/widgetOrder.ts:12`, `src/pages/Index.tsx:126` (4 pontos)
- Mudança: Em widgetOrder.ts:9, ORDEM_PADRAO_WIDGETS passa a ser: kpi-pendentes, kpi-transito, kpi-finalizadas, kpi-problemas, quick-actions, alerts-panel, logistics-map, chart-performance, quick-quote, intelligence-widget, system-health, xp-progress. Quem já salvou uma ordem (chave `dashboard-widget-order`) continua com a sua.
- Arquivos: `src/components/dashboard/widgetOrder.ts`
- Aceite: `sed -n 10p src/components/dashboard/widgetOrder.ts` mostra `"kpi-pendentes",` (hoje `"xp-progress",`). Em 1366×768, com localStorage limpo, os 4 indicadores são os primeiros blocos e o topo deles fica em y ≤ 850 px (hoje 1.873).
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

#### E069 — Remover dos alertas do início os dados inventados

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: O cartão exibe 'ID_PROTOCOL: NX-1024-SRV' pela posição na lista, um localizador GRU-01/VCP-04 por par ou ímpar e um percentual calculado das letras do código.
- Usuário percebe: Tudo o que aparece no alerta é real, e a pessoa pode citar o número ao ligar para a transportadora.
- Evidência: `src/components/dashboard/AlertsPanel.tsx:296`, `src/components/dashboard/AlertsPanel.tsx:392`, `src/components/dashboard/AlertsPanel.tsx:400`, `src/components/dashboard/AlertsPanel.tsx:406`, `src/components/dashboard/AlertsPanel.tsx:364`, `src/components/dashboard/AlertsPanel.tsx:297`, `src/components/dashboard/AlertsPanel.tsx:325` (7 pontos)
- Mudança: Remover as linhas de "ID_PROTOCOL", "Localizador" e "Sincronização OK", a constante `delta` (linhas 296 e 297), o selo "ALTA VARIAÇÃO" (322 a 328) e o destaque da linha 317 que dependem dela. Manter a mensagem, que já traz o número da coleta ou da entrega. "PRIORIDADE_ALPHA" e "PRIORIDADE_BETA" → "Alta" (error), "Média" (warning) e "Baixa" (info) em `text-xs`.
- Arquivos: `src/components/dashboard/AlertsPanel.tsx`
- Aceite: `grep -cE 'NX-|GRU-01|charCodeAt|ID_PROTOCOL|PRIORIDADE_|"ALPHA"|ALTA VARIA|Sincronização OK|Localizador' src/components/dashboard/AlertsPanel.tsx` retorna 0 (hoje 8).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E070 — Dizer o que o botão Prosseguir faz em Despachos

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: As 3 primeiras colunas usam o mesmo "Prosseguir", sem dizer a próxima etapa. A janela do envio já dá nome a cada uma.
- Usuário percebe: A pessoa sabe antes de clicar para onde a carga vai.
- Evidência: `src/pages/Despachos.tsx:311`, `src/pages/Despachos.tsx:624`, `src/pages/Despachos.tsx:635` (3 pontos)
- Mudança: "PROSSEGUIR" → "Iniciar cotação" na coluna Box, "Registrar NF" na Cotação e "Autorizar despacho" na NF, em `variant="outline"`
- Arquivos: `src/pages/Despachos.tsx`
- Aceite: `grep -c "PROSSEGUIR" src/pages/Despachos.tsx` retorna 0 (hoje 1). Cada uma das 3 colunas mostra o nome da sua etapa.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E071 — Tirar a localização inventada da coleta em trânsito

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: Quando a coleta está em trânsito a janela mostra "Em deslocamento_Rua A...", um endereço fixo no código, com um ícone de link que não abre nada.
- Usuário percebe: Ninguém passa ao cliente uma localização que não existe.
- Evidência: `src/components/coletas/PickupDetailsDialog.tsx:571`, `src/components/coletas/PickupDetailsDialog.tsx:577`, `src/components/coletas/PickupDetailsDialog.tsx:580`, `src/components/coletas/PickupDetailsDialog.tsx:584` (4 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: Bloco "Localização Atual" com endereço e ícone fixos (linhas 571 a 586, com a condição `em_transito`) → removido, junto com a importação de `ExternalLink`, que fica sem uso.
- Arquivos: `src/components/coletas/PickupDetailsDialog.tsx`
- Aceite: `grep -cE "Rua A\.\.\.|Localização Atual" src/components/coletas/PickupDetailsDialog.tsx` retorna 0 (hoje 2).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E072 — Colocar Resolver e Editar na ficha e organizar os contatos da ocorrência

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: A ficha não tem ação de resolver nem de editar, e mostra cinco botões de contato do mesmo peso, com "Copiar e-mail" sozinho na segunda linha em 1366 e 1920.
- Usuário percebe: Quem leu o caso resolve ou corrige ali mesmo, sem voltar à lista.
- Evidência: `src/pages/Ocorrencias.tsx:1227`, `src/pages/Ocorrencias.tsx:1243`, `src/components/common/DetailDialog.tsx:12`, `src/components/common/DetailDialog.tsx:55`, `src/components/ocorrencias/AcoesDeContato.tsx:94`, `src/components/ocorrencias/AcoesDeContato.tsx:96`, `src/components/ocorrencias/AcoesDeContato.tsx:99`, `src/components/ocorrencias/AcoesDeContato.tsx:128`, `src/pages/Ocorrencias.tsx:1293`, `src/pages/Ocorrencias.tsx:900`, `src/pages/Ocorrencias.tsx:908` (11 pontos)
- Mudança: Passar `footer` ao `DetailDialog`: com a ocorrência pendente, "Resolver" em `default` (chama `resolveMut.mutate(sel.id)`, como na lista) e "Editar" em `outline` (chama `openEdit(sel)`); com ela resolvida, só "Editar". Contatos em `outline` `sm`: "E-mail ao SAC", "WhatsApp" e "Ligar"; "Pedir comprovante" e "Copiar e-mail" vão para um `DropdownMenu` "Mais". Quando resolvida, o bloco fica em um `Collapsible` fechado com o título "Falar com o SAC".
- Arquivos: `src/components/ocorrencias/AcoesDeContato.tsx`, `src/components/ocorrencias/AcoesDeContato.test.tsx`, `src/pages/Ocorrencias.tsx`
- Aceite: Ficha pendente mostra "Resolver" e "Editar" no rodapé fixo em 375 e 1366 px, e "Resolver" é o único botão `default` da ficha; em 1366 px os botões de contato ficam em uma linha.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E073 — Remover informações falsas do rastreamento da entrega

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: A tela mostra sempre "GPS_SIGNAL_HIGH" em verde e "Monitoramento 24/7 via satélite", sem medir nada, e "Acionar Nexus Support_API" só copia um número criado na hora.
- Usuário percebe: A tela só mostra o que o sistema sabe de verdade sobre a entrega.
- Evidência: `src/pages/RastreamentoRealTime.tsx:548`, `src/pages/RastreamentoRealTime.tsx:549`, `src/pages/RastreamentoRealTime.tsx:770`, `src/pages/RastreamentoRealTime.tsx:791`, `src/pages/RastreamentoRealTime.tsx:806`, `src/pages/RastreamentoRealTime.tsx:817`, `src/pages/RastreamentoRealTime.tsx:829`, `src/pages/RastreamentoRealTime.tsx:832`, `src/components/logistics/TrackingPredictiveInsights.tsx:100`, `src/components/logistics/TrackingPredictiveInsights.tsx:88` (10 pontos)
- Mudança: Remover o selo "GPS_SIGNAL_HIGH", o cartão "Carga Protegida", a bolinha verde fixa, o texto "Transportador Homologado Nexus" e o bloco "Protocolo de suporte". Em TrackingPredictiveInsights, remover o bloco fixo "Protegido"; a grade da linha 88, que fica com um bloco só, passa de `grid-cols-2` para `grid-cols-1`.
- Arquivos: `src/components/logistics/TrackingPredictiveInsights.tsx`, `src/pages/RastreamentoRealTime.tsx`
- Aceite: `grep -cE 'GPS_SIGNAL_HIGH|satélite|Support_API|Homologado' src/pages/RastreamentoRealTime.tsx` cai de 4 para 0 e `grep -c 'Protegido' src/components/logistics/TrackingPredictiveInsights.tsx` cai de 1 para 0.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E074 — Transformar a busca do rastreio em formulário com rótulo e ajuda

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O campo não tem rótulo e não está em um form. "BUSCAR" fica ativo com campo vazio e não faz nada. A metade de baixo da tela inicial fica vazia, sem dizer onde achar o código.
- Usuário percebe: O cliente sabe o que digitar e onde encontrar.
- Evidência: `src/pages/RastreamentoPublico.tsx:316`, `src/pages/RastreamentoPublico.tsx:319`, `src/pages/RastreamentoPublico.tsx:327`, `src/pages/RastreamentoPublico.tsx:189`, `src/lib/rastreioPublico.ts:26` (5 pontos)
- Mudança: div vira form com onSubmit. Label visível "Código de rastreamento ou número da nota fiscal". Ajuda em text-sm text-muted-foreground: "Use o código que você recebeu de quem enviou o pedido." Enviar vazio mostra "Digite o código ou o número da nota." abaixo do campo, ligado por aria-describedby e com aria-invalid. BUSCAR vira Rastrear. O aviso de rastreioPublico.ts também passa a dizer "código de rastreamento". Campo e botão `h-14` passam ao tamanho `lg` do componente (40 px), com 44 px em toque.
- Arquivos: `src/pages/RastreamentoPublico.tsx`, `src/lib/rastreioPublico.ts`
- Aceite: getByLabelText(/código de rastreamento/i) encontra o campo. Enviar vazio, com clique e com Enter, mostra o erro ligado por aria-describedby. Em 1366 campo e botão medem 40 px de altura.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E059, E061
- Status: [ ]

#### E075 — Trocar o cartão de indicador do início, de 330 px, por um de até 80 px

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Cada cartão tem 334 px de altura (43% da tela) para um número de 52,5 px e usa cursor de clique sem ter ação nenhuma.
- Usuário percebe: Os quatro números do dia cabem em uma faixa baixa e sobra tela para os alertas.
- Evidência: `src/components/dashboard/KPICard.tsx:190`, `src/components/dashboard/KPICard.tsx:270`, `src/components/dashboard/KPICard.tsx:302`, `src/components/dashboard/KPICard.tsx:335`, `src/pages/Index.tsx:191`, `src/pages/Index.tsx:197` (6 pontos)
- Mudança: Nos 4 usos de Index.tsx (linhas 191 a 239), `KPICard` → `StatsCard` de até 80 px, já com `text-numero` e nome em `text-xs` acima do número: Pendentes `warning` acima de 20 e `primary` até 20, Em Trânsito `info`, Finalizadas `success`, Problemas `destructive` acima de 0 e `success` em 0. A meta fixa no código (100, 100, 100 e 10) e as faixas "Efficiency Grid Matrix", "Threshold" e "Real-time Flow Velocity" saem. Apagar KPICard.tsx e a exportação em dashboard/index.ts:7, que ficam sem uso.
- Arquivos: `src/pages/Index.tsx`, `src/components/dashboard/KPICard.tsx`, `src/components/dashboard/index.ts`
- Aceite: `grep -c "<KPICard" src/pages/Index.tsx` retorna 0 (hoje 4) e src/components/dashboard/KPICard.tsx não existe mais. Em 1366 px cada cartão mede até 80 px de altura (hoje 334).
- Impacto: A · Esforço: M · Risco: M
- Depende de: E063
- Status: [ ]

#### E076 — Corrigir largura, rótulo e seta das métricas favoritas

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: A grade reserva 6 colunas para 3 números (530 px vazios em 1366, 780 em 1920), corta 'COLETAS PE…' e usa como variação um valor que não é variação: o cartão de prazo mostra 0% com selo vermelho '100' e seta para baixo.
- Usuário percebe: As métricas ocupam a faixa toda, com o nome inteiro, e seta só aparece quando há comparação de verdade.
- Evidência: `src/components/dashboard/FavoriteMetricsBar.tsx:383`, `src/components/dashboard/FavoriteMetricsBar.tsx:454`, `src/components/dashboard/FavoriteMetricsBar.tsx:108`, `src/components/dashboard/FavoriteMetricsBar.tsx:149`, `src/components/dashboard/FavoriteMetricsBar.tsx:467` (5 pontos)
- Mudança: xl:grid-cols-6 fixo → colunas iguais ao número de métricas; StatsCard ≤ 80 px com rótulo inteiro em uma linha; sem seta quando não houver comparação com período anterior.
- Arquivos: `src/components/dashboard/FavoriteMetricsBar.tsx`
- Aceite: `grep -c 'xl:grid-cols-6' src/components/dashboard/FavoriteMetricsBar.tsx` retorna 0 (hoje 1). Com 3 métricas, em 1366 e 1920 px, o último cartão termina na borda direita da faixa, nenhum nome tem reticências e nenhuma seta aparece.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E063
- Status: [ ]

#### E077 — Corrigir status, cor e botões da lista de entregas do mapa

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: A lista mostra código cru nos status sem rótulo (conferencia_ok, chegou_expedicao, divergencia, finalizada, cotacao_frete e nf_emitida), pinta de vermelho entrega já concluída fora do prazo, e cada linha é um botão com outro botão sem nome dentro.
- Usuário percebe: Vermelho passa a indicar só o que ainda pede ação, e cada toque abre o que a pessoa escolheu.
- Evidência: `src/components/dashboard/LogisticsMapWidget.tsx:678`, `src/components/dashboard/LogisticsMapWidget.tsx:681`, `src/components/dashboard/LogisticsMapWidget.tsx:667`, `src/components/dashboard/LogisticsMapWidget.tsx:650`, `src/components/dashboard/LogisticsMapWidget.tsx:684`, `src/hooks/logistics/useUnifiedTracking.tsx:58`, `src/hooks/logistics/useUnifiedTracking.tsx:131`, `src/components/common/statusHelpers.ts:28` (8 pontos)
- Mudança: Completar STATUS_LABELS com os 6 rótulos que faltam, lidos de `statusConfigs` (E065): 'Conferida', 'Na Expedição', 'Divergência', 'Finalizada', 'Cotação de Frete' e 'NF Emitida'. Etiqueta com a cor de `statusConfigs` para a situação; situação que não está lá usa info. 'Atrasado' em text-xs text-destructive ao lado, só se não concluída. Linha vira div com dois botões lado a lado; o de detalhe com aria-label 'Ver detalhes de {numero}'.
- Arquivos: `src/components/dashboard/LogisticsMapWidget.tsx`, `src/hooks/logistics/useUnifiedTracking.tsx`
- Aceite: Em / a 1366 e 375 px, com um item em cada status do banco: nenhum texto da lista contém "_", entrega concluída nunca usa `destructive`, e `document.querySelectorAll('button button').length` é 0.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E065
- Status: [ ]

#### E078 — Fazer os cartões de alerta do início caberem e abrirem o detalhe

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: Cada alerta ocupa cerca de 320 px; a janela de 480 px mostra 1,6 de 35; o clique não faz nada (onViewDetails nunca é passado) e o horário vem sem o dia.
- Usuário percebe: A pessoa vê oito alertas de uma vez, sabe de que dia são e abre o envio ou a coleta com um clique.
- Evidência: `src/components/dashboard/AlertsPanel.tsx:291`, `src/components/dashboard/AlertsPanel.tsx:312`, `src/pages/Index.tsx:288`, `src/components/dashboard/AlertsPanel.tsx:375` (4 pontos)
- Mudança: Cartão de 320 px → linha de 56 px (ícone, texto, prioridade da E069 e dd/mm/aaaa HH:mm por formatDateTime), 8 visíveis na janela de 480 px. Index passa onViewDetails: entityType 'entrega' abre /envios/{entityId}, 'coleta' abre /coletas/{entityId}. Alerta sem entityId não é clicável nem tem hover.
- Arquivos: `src/components/dashboard/AlertsPanel.tsx`, `src/pages/Index.tsx`
- Aceite: Em 1366 a janela mostra 8 alertas inteiros; clicar em 'Coleta COL-2026-800…' abre /coletas/{id} e em uma ocorrência abre /envios/{id}; o horário traz dia, mês e ano.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E002, E069
- Status: [ ]

#### E079 — Compactar os atalhos do início

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Quatro atalhos ocupam 612 px e ficam em y≈5.700 px, com rodapé de operadores '1 2 3 4' e 'Status do Núcleo' que não vêm de dado nenhum.
- Usuário percebe: As telas mais usadas ficam em uma linha de botões, com o nome do lugar para onde levam.
- Evidência: `src/components/dashboard/QuickActions.tsx:21`, `src/components/dashboard/QuickActions.tsx:240`, `src/components/dashboard/QuickActions.tsx:249`, `src/components/dashboard/QuickActions.tsx:261`, `src/components/dashboard/QuickActions.tsx:284`, `src/components/dashboard/QuickActions.tsx:295`, `src/components/dashboard/QuickActions.tsx:306`, `src/components/dashboard/QuickActions.tsx:257`, `src/components/dashboard/QuickActions.tsx:267` (9 pontos)
- Mudança: Cartões de 246 px → uma linha de botões de tamanho `lg` (40 px), primeiro default e os outros outline: 'Novo envio', 'Nova coleta', 'Relatórios' e 'Rastrear', nas mesmas rotas de hoje; rodapé e descrição removidos. A posição abaixo dos indicadores é feita na E068.
- Arquivos: `src/components/dashboard/QuickActions.tsx`
- Aceite: `grep -cE 'Cluster|Operadores|Núcleo|NEXUS-UI|latência zero' src/components/dashboard/QuickActions.tsx` retorna 0 (hoje 5). Em 1366 px o bloco mede até 64 px de altura (hoje 612) e os 5 botões ficam em uma linha.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E061
- Status: [ ]

#### E080 — Tirar os blocos repetidos e subir a fila de Despachos

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O título tem 52,5 px, os 4 blocos do topo repetem a contagem dos cabeçalhos das colunas logo abaixo e o primeiro cartão começa em y=770, fora da tela de 768.
- Usuário percebe: A fila aparece logo ao abrir, sem contar a mesma coisa duas vezes.
- Evidência: `src/pages/Despachos.tsx:383`, `src/pages/Despachos.tsx:420`, `src/pages/Despachos.tsx:472`, `src/pages/Despachos.tsx:509`, `src/pages/Despachos.tsx:523`, `src/pages/Despachos.tsx:391`, `src/pages/Despachos.tsx:396` (7 pontos)
- Mudança: título "Expedição" e selo "Live_Nexus" → `PageHeader` "Cotação e Despacho"; blocos do topo removidos, contagem só no cabeçalho da coluna em `h-10`; aviso da NF em uma linha de `text-sm`
- Arquivos: `src/pages/Despachos.tsx`
- Aceite: `grep -c "grid-cols-2 lg:grid-cols-4 gap-4 px-2" src/pages/Despachos.tsx` retorna 0 (hoje 1). Em 1366×768 aparecem ao menos 2 cartões inteiros por coluna e cada etapa mostra a contagem uma vez.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E042
- Status: [ ]

#### E081 — Deixar a próxima ação sempre à vista nas janelas de coleta e despacho

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O botão da próxima etapa é o último de 9 blocos: em 1366×768 é preciso rolar a janela inteira para vê-lo, e "Agendar" fica por volta de y=910. O topo gasta cerca de 230 px de 690 antes do primeiro dado. Cada etapa usa uma cor diferente de botão.
- Usuário percebe: Quem abre o envio para avançar encontra o botão sem procurar.
- Evidência: `src/components/shipping/ExpeditionDetailsDialog.tsx:450`, `src/components/shipping/ExpeditionDetailsDialog.tsx:456`, `src/components/shipping/ExpeditionDetailsDialog.tsx:464`, `src/components/shipping/ExpeditionDetailsDialog.tsx:472`, `src/components/coletas/PickupDetailsDialog.tsx:375`, `src/components/coletas/PickupDetailsDialog.tsx:386`, `src/components/coletas/PickupDetailsDialog.tsx:700`, `src/components/coletas/PickupDetailsDialog.tsx:721`, `src/components/coletas/PickupDetailsDialog.tsx:727`, `src/components/coletas/PickupDetailsDialog.tsx:736`, `src/components/coletas/PickupDetailsDialog.tsx:746` (11 pontos)
- Mudança: Nas duas janelas: ação no fim da rolagem → `DialogFooter` com `static m-0`, fora da área que rola, visível na aba Detalhes, com a próxima etapa em variante default e as demais em `outline`; título → `text-titulo-cartao`. Na do despacho, "Log detalhado" removido por repetir a aba de histórico
- Arquivos: `src/components/coletas/PickupDetailsDialog.tsx`, `src/components/shipping/ExpeditionDetailsDialog.tsx`
- Aceite: Ao abrir as duas janelas em 1366x768 e 375x812, o botão da próxima etapa aparece inteiro sem rolar e só ele usa a variante default.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E037, E054
- Status: [ ]

#### E082 — Trocar botões e abas de filtro por dois campos na Central de Rastreamento

- Onda: 5 Telas das tarefas frequentes
- Tipo: Padronização
- Problema: Sete botões de "Situação" e cinco abas de status ocupam duas faixas sem dizer a diferença; os dois filtros se somam em silêncio e não há "Limpar filtros".
- Usuário percebe: A pessoa vê quais filtros estão ligados, combina os dois por querer e limpa tudo com um clique.
- Evidência: `src/pages/CentralRastreamento.tsx:304`, `src/pages/CentralRastreamento.tsx:313`, `src/pages/CentralRastreamento.tsx:350`, `src/pages/CentralRastreamento.tsx:358`, `src/pages/CentralRastreamento.tsx:403`, `src/pages/CentralRastreamento.tsx:408`, `src/components/common/FilterBar.tsx:149` (7 pontos)
- Mudança: Botões e abas → um `FilterBar`: `search` com a busca de hoje, `acoes` com o `ScannerButton`, `statusOptions` com as 4 opções das abas (a geral o componente já põe) e `extraFilters` com "Situação", 6 opções com contagem, em que `all` equivale a `todas` no endereço; `hasActiveFilters` e `onClearFilters` ligam o "Limpar filtros". Em FilterBar, a opção geral de cada filtro extra passa de "Todos" para "{nome}: qualquer" e o campo ganha `aria-label` com o nome, para os dois filtros não mostrarem a mesma palavra. No aviso de atraso (linha 350), sai "clique em Atrasados para detalhes", porque a aba deixa de existir. Os parâmetros `status` e `situacao` do endereço continuam iguais.
- Arquivos: `src/pages/CentralRastreamento.tsx`, `src/components/common/FilterBar.tsx`
- Aceite: `grep -cE 'clique em .Atrasados|<TabsTrigger' src/pages/CentralRastreamento.tsx` cai de 2 para 0. Em 1366 px busca, Status e Situação ficam em uma linha; /central-rastreamento?status=atrasados&situacao=parado abre com os dois campos preenchidos e "Limpar filtros" à vista.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E055, E057
- Status: [ ]

#### E083 — Subir a tabela e reduzir a altura das linhas na Central de Rastreamento

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Indicadores, situação, faixa de atraso, busca e abas ocupam 660 px e cada linha tem 81 px: em 1366x768 cabe no máximo 1 envio; no celular o primeiro começa em y=1.140.
- Usuário percebe: A lista de envios aparece ao abrir a tela, com o número inteiro em uma linha só.
- Evidência: `src/pages/CentralRastreamento.tsx:237`, `src/pages/CentralRastreamento.tsx:303`, `src/pages/CentralRastreamento.tsx:336`, `src/pages/CentralRastreamento.tsx:385`, `src/pages/CentralRastreamento.tsx:428`, `src/pages/CentralRastreamento.tsx:471`, `src/pages/CentralRastreamento.tsx:479`, `src/pages/CentralRastreamento.tsx:507`, `src/pages/CentralRastreamento.tsx:513`, `src/pages/CentralRastreamento.tsx:531`, `src/pages/CentralRastreamento.tsx:559`, `src/pages/CentralRastreamento.tsx:566`, `src/pages/CentralRastreamento.tsx:583`, `src/pages/CentralRastreamento.tsx:604` (14 pontos)
- Mudança: Indicadores → `StatsCard` de até 80 px; faixa de atraso sai e o indicador "Atrasados" vira um `button` com `aria-label="Ver atrasados"`, com a mesma ação do botão da faixa. Número com `whitespace-nowrap` e fonte normal; tipo com ícone lucide `h-4 w-4`; transportadora com `truncate` e `title`; "✓" → "No prazo"; "4d" → "4 dias"; ações sem rolagem lateral, tirando desta tabela a propriedade `rolagemLateral` posta na E062. Filtros: ver E082.
- Arquivos: `src/pages/CentralRastreamento.tsx`
- Aceite: Depois da E082, em 1366x768 aparecem 8 envios inteiros ou mais (hoje 0) e em 375x812 o primeiro começa antes de y=750 (hoje 1.140); em 1366 px as linhas têm até 41 px com a borda e a tabela não rola para o lado (hoje 1.048 px em 1.024).
- Impacto: A · Esforço: M · Risco: M
- Depende de: E062, E063, E082
- Status: [ ]

#### E084 — Remover a segunda barra de rolagem de Fornecedores e Clientes

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: A lista tem altura máxima de 70% da janela e rola por dentro da página que também rola, para mostrar só 12 itens.
- Usuário percebe: A tela rola de uma vez só, do começo ao fim, e todos os cartões da página aparecem.
- Evidência: `src/pages/Fornecedores.tsx:642`, `src/pages/Clientes.tsx:786` (2 pontos)
- Mudança: `className="max-h-[70vh] pr-2"` no `VirtualizedList` (Fornecedores:642 e Clientes:786) → propriedade removida. Sem altura máxima, a lista mostra os 12 itens da página e quem rola é a tela.
- Arquivos: `src/pages/Fornecedores.tsx`, `src/pages/Clientes.tsx`
- Aceite: `grep -c 'max-h-\[70vh\]' src/pages/Fornecedores.tsx src/pages/Clientes.tsx` dá 0 e 0 (hoje 1 e 1). Em 1366 px nenhum elemento com `overflow-auto` dentro do main tem conteúdo mais alto que a própria área.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

#### E085 — Compactar a lista de vencimentos e abrir o item no clique

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Cada linha tem 64 px e só 3 cabem sem rolar em 1366×768; as colunas andam 11 px conforme a etiqueta e em 375 a data quebra em duas linhas nos itens 'NO PRAZO'. Cada item tem efeito de hover, mas é um li sem link; não há como chegar ao item atrasado.
- Usuário percebe: Mais vencimentos cabem na tela e um clique abre o envio ou a coleta atrasada.
- Evidência: `src/pages/PainelSLA.tsx:457`, `src/pages/PainelSLA.tsx:478`, `src/pages/PainelSLA.tsx:493`, `src/pages/PainelSLA.tsx:94`, `src/pages/PainelSLA.tsx:455` (5 pontos)
- Mudança: Lista → `ResponsiveTable` (Número, Tipo, Cliente, Transportadora, Previsão, Prazo, Situação), linha de 40 px, cabeçalho de 36 px, data com `whitespace-nowrap` e "No prazo" em caixa normal; no celular número, previsão e situação com prioridade 1. O `li` sem link → `onRowClick` com `navigate`: entrega abre /envios/{id} e coleta abre /coletas/{id}; o Enter e o foco visível já vêm do componente. O número é um `<Link>` para o mesmo endereço, com `aria-label="Abrir {numero}"`.
- Arquivos: `src/pages/PainelSLA.tsx`
- Aceite: Em 1366×768 a linha tem 40 px, cabem pelo menos 4 inteiras sem rolar (hoje 3) e a coluna Previsão tem o mesmo x em todas; em 375 a data fica em uma linha. Clicar ou dar Enter em ENT-2026-1200 abre /envios/{id}; em COL-2026-800 abre /coletas/{id}.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E002, E062
- Status: [ ]

#### E086 — Reduzir os indicadores e deixar uma rolagem só em Ocorrências

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: 4 cartões de 162 px com número itálico de 31 px empurram a primeira ocorrência para y=680 em 1366x768 (só 1 linha visível; no celular começa em y=1.150), e a lista ainda rola dentro de uma caixa de 70% da tela.
- Usuário percebe: As primeiras ocorrências aparecem ao abrir a tela, e a página rola de uma vez só.
- Evidência: `src/pages/Ocorrencias.tsx:570`, `src/pages/Ocorrencias.tsx:574`, `src/pages/Ocorrencias.tsx:587`, `src/pages/Ocorrencias.tsx:599`, `src/pages/Ocorrencias.tsx:624`, `src/pages/Ocorrencias.tsx:649`, `src/pages/Ocorrencias.tsx:758`, `src/pages/Ocorrencias.tsx:761`, `src/pages/Ocorrencias.tsx:963` (9 pontos)
- Mudança: Cartões à mão com `rounded-[2.5rem] p-6 text-4xl` → 4 `StatsCard` de até 80 px, `text-numero`, em `grid-cols-2 lg:grid-cols-4 gap-4`, sem crescer no mouse (os rótulos continuam os de hoje). `VirtualizedList` com `max-h-[70vh]` → lista simples com os 10 itens da página, sem altura máxima.
- Arquivos: `src/pages/Ocorrencias.tsx`
- Aceite: `grep -c 'max-h-\[70vh\]' src/pages/Ocorrencias.tsx` retorna 0 (hoje 1). Em 1366×768 aparecem 3 ocorrências ou mais sem rolar (hoje 1); em 375×812 a primeira começa antes de y=700 (hoje 1.150).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E063
- Status: [ ]

#### E087 — Corrigir a barra de progresso e mostrar o atraso no topo do rastreamento da entrega

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: Só 3 status têm valor; todo o resto vira "15% COMPLETO", até "finalizado", e com 15% nenhuma das 4 etapas acende. A previsão 21/12 já venceu (captura em 23/12) e nada indica atraso; NF e código só aparecem abaixo do mapa, em y=1.165 no computador.
- Usuário percebe: A pessoa vê em que etapa a entrega está e quantos dias atrasou, sem rolar.
- Evidência: `src/pages/RastreamentoRealTime.tsx:308`, `src/pages/RastreamentoRealTime.tsx:313`, `src/pages/RastreamentoRealTime.tsx:458`, `src/pages/RastreamentoRealTime.tsx:494`, `src/pages/RastreamentoRealTime.tsx:502`, `src/lib/schemas/common.ts:24`, `src/pages/RastreamentoRealTime.tsx:463`, `src/pages/RastreamentoRealTime.tsx:466`, `src/pages/RastreamentoRealTime.tsx:578`, `src/pages/RastreamentoRealTime.tsx:688`, `src/pages/RastreamentoRealTime.tsx:694`, `src/pages/RastreamentoRealTime.tsx:722` (12 pontos)
- Mudança: Porcentagem inventada sai. Etapas acesas por status: 1 `despachado`, `coletado`; 2 `em_transito`, `em_rota`, `transferencia`; 3 `saiu_entrega`, `distribuicao`, `no_destino`; 4 `entregue`, `finalizado`, `recebido`, `recebido_divergencia`. Status antes do despacho deixam as etapas apagadas. `ocorrencia`, `extraviado`, `cancelado`, `devolvido` e status desconhecido escondem as etapas e mostram só o nome do status. Resumo logo abaixo do título: situação, previsão em `dd/mm/aaaa HH:mm` com "2 dias de atraso" em `text-destructive` (campos `atrasado` e `diasAtraso` do envio), destino, NF e código com botão "Copiar"; o mapa vem depois.
- Arquivos: `src/pages/RastreamentoRealTime.tsx`
- Aceite: `grep -cE '\?\? 15|% COMPLETO' src/pages/RastreamentoRealTime.tsx` cai de 2 para 0; com `finalizado` as 4 etapas acendem e com `em_transito` acendem 2. Em 1366x768 previsão, atraso, destino, NF e código aparecem sem rolar.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E088 — Subir o formulário de Cotação de frete

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título, 3 números soltos, etapas e 8 abas empurram o primeiro campo para y≈510 em 1366 e y≈676 em 375.
- Usuário percebe: Quem vai cotar já encontra o primeiro campo no alto da tela.
- Evidência: `src/pages/CotacaoFrete.tsx:219`, `src/pages/CotacaoFrete.tsx:237`, `src/pages/CotacaoFrete.tsx:245`, `src/components/freight/QuotationForm.tsx:176`, `src/components/freight/QuotationForm.tsx:241`, `src/components/freight/QuotationResults.tsx:25` (6 pontos)
- Mudança: Remover a faixa de 3 números; formulário em um cartão rounded-xl p-6 logo abaixo das abas; Calcular com altura lg (40px); antes da busca, no lugar do resultado, a frase 'Os preços aparecem aqui, do menor para o maior' em text-sm text-muted-foreground.
- Arquivos: `src/pages/CotacaoFrete.tsx`, `src/components/freight/QuotationForm.tsx`, `src/components/freight/QuotationResults.tsx`
- Aceite: `grep -c 'stat-card' src/pages/CotacaoFrete.tsx` retorna 0 (hoje 3). Em 1366×768 o primeiro campo começa antes de y=450 (hoje cerca de 510).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E045, E061
- Status: [ ]

#### E089 — Mostrar a lista antes da dobra em Transportadoras

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O primeiro cartão só aparece em y≈760 em 1366 (nenhum registro na primeira tela) e cada cartão tem de 304 a 341px, com cantos de 40px e 28px de margem interna.
- Usuário percebe: As transportadoras aparecem assim que a tela abre, com os mesmos dados em cartões menores.
- Evidência: `src/pages/Transportadoras.tsx:555`, `src/pages/Transportadoras.tsx:582`, `src/pages/Transportadoras.tsx:686`, `src/pages/Transportadoras.tsx:806`, `src/pages/Transportadoras.tsx:811` (5 pontos)
- Mudança: Exportar (`outline`) e Nova (`default`) dentro das `actions` do PageHeader; os 3 cartões à mão → 3 `StatsCard` de até 80 px em `grid grid-cols-2 lg:grid-cols-3 gap-4`. Cartão da lista `rounded-[2.5rem] p-8` → `rounded-xl border border-border bg-card p-4`, com ícone de 20 px, sem sombra nem movimento, e os mesmos dados de hoje em linhas `text-sm` com `gap-2`; grade `gap-6` → `gap-4`. Na raiz (linha 555), `space-y-8 max-w-[1600px] mx-auto pb-12 p-6` → `space-y-6`.
- Arquivos: `src/pages/Transportadoras.tsx`
- Aceite: `grep -c 'max-w-\[1600px\]' src/pages/Transportadoras.tsx` retorna 0 (hoje 1). Em 1366×768 aparecem 3 ou mais transportadoras inteiras sem rolar (hoje nenhuma).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E045, E063
- Status: [ ]

#### E090 — Mostrar mais conciliações e o status inteiro na lista

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: A lista tem altura fixa de 400 px: aparecem 4 de 24 conciliações com metade da tela vazia abaixo. Nome longo empurra o selo de status para fora, porque o corte de texto não funciona dentro do `ScrollArea`.
- Usuário percebe: A pessoa acha a conciliação do mês mais rápido e lê o status inteiro em cada linha.
- Evidência: `src/pages/conciliacao/ConciliacaoList.tsx:39`, `src/pages/conciliacao/ConciliacaoList.tsx:55`, `src/pages/conciliacao/ConciliacaoList.tsx:57`, `src/pages/conciliacao/ConciliacaoList.tsx:78` (4 pontos)
- Mudança: Linha 39: `<ScrollArea className="h-[400px]">` → `<div className="max-h-[max(400px,calc(100dvh-320px))] overflow-y-auto pr-2">`, e sai o import de ScrollArea. Espaço entre linhas `space-y-2` → `space-y-1`; item `p-3` → `px-3 py-2`. Primeiro andar: nome com `min-w-0 flex-1 truncate` e `title` com o nome inteiro, `gap-2` e selo `shrink-0`. Segundo andar em `text-xs text-muted-foreground`: "Tipo · 12 itens · 3 divergências" com `min-w-0 flex-1 truncate`, e à direita o botão de retomar só com o ícone, `h-6 w-6 shrink-0`, com `aria-label` e `title` iguais ao texto de hoje ("Retomar de onde parou" ou "Retomar rascunho"). Título "Conciliações" → "Conciliações (24)", com o total da lista. "diverg." → "divergências".
- Arquivos: `src/pages/conciliacao/ConciliacaoList.tsx`
- Aceite: Em 1366×768 seis conciliações ou mais inteiras na lista (hoje 4); no extremo o selo de status termina dentro da caixa da linha; grep -c 'diverg\.<' src/pages/conciliacao/ConciliacaoList.tsx retorna 0 (hoje 1)
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E091 — Trazer Diferença e ações para a vista no detalhe da Conciliação

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: Em 1366 a tabela tem 876 px numa caixa de 816: a coluna de ações fica fora da vista e a Diferença não aparece, porque prioridade 3 nunca é desenhada no computador. Cada linha tem 73 px e a tabela rola dentro da página. Acima dela há 5 cartões de 111 px com ícones pulsando, e Importado e Sistema, que explicam a diferença, ficam em 12 px embaixo.
- Usuário percebe: A diferença a explicar aparece primeiro e a ação de conciliar fica visível em cada linha.
- Evidência: `src/pages/conciliacao/ConciliacaoItensTable.tsx:58`, `src/pages/conciliacao/ConciliacaoItensTable.tsx:128`, `src/pages/conciliacao/ConciliacaoItensTable.tsx:138`, `src/components/common/ResponsiveTable.tsx:241`, `src/pages/ConciliacaoFinanceira.tsx:317`, `src/pages/ConciliacaoFinanceira.tsx:328`, `src/pages/ConciliacaoFinanceira.tsx:333`, `src/pages/ConciliacaoFinanceira.tsx:351`, `src/pages/ConciliacaoFinanceira.tsx:365`, `src/pages/ConciliacaoFinanceira.tsx:385` (10 pontos)
- Mudança: Diferença com priority 3 → priority 1, logo depois de Valor; Linha e Descrição com priority 2 → priority 3 (somem no computador) e passam para o title da Referência; linha de 40 px com referência truncada; max-h-[400px] → Pagination de 10 por página; botão 'Conciliar' visível na linha e Ignorar no menu. 5 cartões animados → 6 StatsCard de até 80 px em grid-cols-2 lg:grid-cols-3 gap-4, nesta ordem: Diferença, Importado, Sistema, Conciliados, Divergentes, Pendentes; total de itens em text-xs ao lado do nome da conciliação; sem animate-pulse e animate-bounce; cores success, warning e destructive; valor em dinheiro com `valorLongo` e, a partir de 1 milhão, `formatCurrencyCurto` com o número inteiro em `valorCompleto` (tudo da E063)
- Arquivos: `src/pages/conciliacao/ConciliacaoItensTable.tsx`, `src/pages/ConciliacaoFinanceira.tsx`
- Aceite: Em 1366 com conciliação aberta a tabela tem scrollWidth igual a clientWidth, mostra a coluna Diferença e 10 linhas por página; grep -c 'max-h-\[400px\]' src/pages/conciliacao/ConciliacaoItensTable.tsx retorna 0 (hoje 1). grep -c 'animate-bounce\|Gap de Auditoria\|emerald-500\|rose-500' src/pages/ConciliacaoFinanceira.tsx retorna 0 (hoje 13); em 1366 extremo nenhum valor tem scrollWidth maior que clientWidth
- Impacto: A · Esforço: M · Risco: B
- Depende de: E062, E063
- Status: [ ]

#### E092 — Trocar os cartões de Coletas por tabela e mostrar 8 coletas na primeira tela

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: A primeira coleta começa em y=586 de 768 e só 1 aparece inteira em 1366. Título de 42 px, cartões de número de 105 px e coletas de 160 px de altura.
- Usuário percebe: A pessoa vê pelo menos 8 coletas ao abrir a tela, sem rolar.
- Evidência: `src/pages/Coletas.tsx:526`, `src/pages/Coletas.tsx:530`, `src/pages/Coletas.tsx:882`, `src/pages/Coletas.tsx:1007`, `src/pages/Coletas.tsx:535`, `src/pages/Coletas.tsx:1122`, `src/pages/Coletas.tsx:1136` (7 pontos)
- Mudança: título feito à mão e linha "Fluxo de Entrada Nexus" → `PageHeader` "Coletas", com descrição "Retiradas em fornecedores"; 4 blocos → `StatsCard` de até 80 px; cartão de 160 px → `ResponsiveTable` com linha de 40 px, com Editar e Excluir sempre visíveis na última coluna
- Arquivos: `src/pages/Coletas.tsx`
- Aceite: Em 1366x768 aparecem ao menos 8 coletas inteiras sem rolar; `grep -c 'VirtualizedList' src/pages/Coletas.tsx` retorna 0 (hoje 2).
- Impacto: A · Esforço: G · Risco: M
- Depende de: E042, E062, E063
- Status: [ ]

#### E093 — Trocar os cartões de Envios por tabela e mostrar 8 envios na primeira tela

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O primeiro envio começa em y=696 de 768: nenhum aparece inteiro em 1366. O título tem 52,5 px, cada envio 146 px e a caixa de dados tem 590 px com menos da metade usada. Em 375 cada envio ocupa 403 px.
- Usuário percebe: A pessoa vê pelo menos 8 envios ao abrir a tela, sem rolar.
- Evidência: `src/pages/Envios.tsx:759`, `src/pages/Envios.tsx:842`, `src/pages/Envios.tsx:911`, `src/pages/Envios.tsx:969`, `src/pages/Envios.tsx:1028`, `src/pages/Envios.tsx:767`, `src/pages/Envios.tsx:772`, `src/pages/Envios.tsx:776` (8 pontos)
- Mudança: Título à mão → `PageHeader` com `text-titulo-pagina` e os botões de hoje em `actions`. Blocos de número → `StatsCard` de até 80 px em `grid grid-cols-2 lg:grid-cols-4 gap-4`. `VirtualizedList` com `max-h-[70vh]` → `ResponsiveTable` com linha de 40 px e só a `Pagination` de hoje. Colunas: seleção, Número, Cliente, Situação (`StatusBadge`) e Previsão com prioridade 1; Transportadora, NF e ações (menu de hoje) com prioridade 2; Endereço com prioridade 3 e no `title` do Cliente. Seleção em massa, copiar número e abrir o envio pelo clique continuam. "Ordenar" (linha 911) sai da linha própria e vai para o espaço `acoes` da `FilterBar`, que a E055 pôs na linha dos filtros, antes da contagem. O título é "Envios", sem os textos "Envios de Elite", "Last_Mile_Command" e "SMART EXPEDITION • NEXUS FLOW".
- Arquivos: `src/pages/Envios.tsx`
- Aceite: Em 1366x768 aparecem ao menos 8 envios inteiros sem rolar. Em 375 cada envio mede até 200 px. `grep -c 'VirtualizedList' src/pages/Envios.tsx` retorna 0 (hoje 2).
- Impacto: A · Esforço: G · Risco: M
- Depende de: E042, E055, E062, E063
- Status: [ ]

#### E094 — Remover os sete números fixos da tela Rodonaves

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: Os cartões 6, 7, 1, 8, 11, 11 e 10 são contagens de funções escritas no código, iguais com a base vazia ou cheia, e ocupam cerca de 82px em 1366 e 340px em 375.
- Usuário percebe: A tela mostra só número verdadeiro e o formulário aparece mais cedo, também no celular.
- Evidência: `src/pages/GestaoRodonaves.tsx:99`, `src/pages/GestaoRodonaves.tsx:104`, `src/pages/GestaoRodonaves.tsx:128`, `src/pages/GestaoRodonaves.tsx:149` (4 pontos)
- Mudança: Apagar o bloco "Stats" (linhas 98 a 153: o comentário e a `<div className="grid grid-cols-2 md:grid-cols-7 gap-3">` inteira) e os imports de ícone que ficarem sem uso. As abas sobem e o formulário começa logo depois delas.
- Arquivos: `src/pages/GestaoRodonaves.tsx`
- Aceite: grep -c 'count:' src/pages/GestaoRodonaves.tsx devolve 0 (hoje 7) e em 375 o primeiro campo começa antes de y=670 (hoje ≈1007).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E095 — Tirar o caminho repetido e subir o formulário do Melhor Envio

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: Há duas trilhas de navegação seguidas, 'Rede Logística > Melhor Envio' e 'Integrações > Melhor Envio'; com o selo e a dica de atalho, o primeiro campo começa em y≈575 e Calcular Frete termina em y≈830, fora da tela de 768.
- Usuário percebe: A pessoa vê um caminho só e calcula o frete sem rolar a tela.
- Evidência: `src/pages/GestaoMelhorEnvio.tsx:121`, `src/components/layout/MainLayout.tsx:108`, `src/pages/GestaoMelhorEnvio.tsx:148`, `src/pages/GestaoMelhorEnvio.tsx:34` (4 pontos)
- Mudança: Apagar o `<Breadcrumbs>` das linhas 121 a 123 e o import. Selo de ambiente (linhas 132 a 145) → propriedade `actions` do `PageHeader`, com "Ações terão efeito real!" ao lado quando for produção. `AMBIENTE_BADGE` sem emoji: "Produção", "Ambiente de testes" e "Ambiente não confirmado", com ícone de 16 px antes do texto (Rocket, FlaskConical e AlertTriangle). Apagar a dica das linhas 147 a 149 e pôr "Atalho: Alt+1" até "Atalho: Alt+8" no `title` de cada `TabsTrigger`.
- Arquivos: `src/pages/GestaoMelhorEnvio.tsx`
- Aceite: `grep -c '<Breadcrumbs' src/pages/GestaoMelhorEnvio.tsx` retorna 0 (hoje 1) e em 1366x768 o botão Calcular Frete aparece inteiro sem rolar.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E096 — Trazer a tabela de cotações para o topo do Painel de cotações

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: A lista de cotações começa em y≈1836 em 1366, na terceira tela, depois do comparativo por trecho e do painel de respostas.
- Usuário percebe: A cotação que precisa de resposta aparece assim que a tela abre.
- Evidência: `src/pages/DashboardCotacoes.tsx:342`, `src/pages/DashboardCotacoes.tsx:344`, `src/pages/DashboardCotacoes.tsx:354` (3 pontos)
- Mudança: Mover o `<Card>` da tabela de cotações (começa na linha 354) para antes da grade da linha 342. Ordem final: indicadores, tabela de cotações, comparativo por trecho com respostas recebidas. O conteúdo de cada bloco não muda.
- Arquivos: `src/pages/DashboardCotacoes.tsx`
- Aceite: Em 1366x768 a primeira linha da tabela aparece sem rolar.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E097 — Compactar os indicadores e tornar legíveis os gráficos de Custos

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: São 7 cartões de 145 por 139 px numa fileira: em 1366 o valor R$ 39.087,72 corta na borda, e no celular eles empilham em 888 px e o primeiro gráfico só começa a 1.277 px. Os nomes na pizza saem cortados ("Melhor E…", "…ss 20%") e usam a cor da fatia, quase igual ao fundo. O eixo de valor corta em número grande ("000000k").
- Usuário percebe: Os valores aparecem inteiros e o gráfico pode ser lido sem adivinhar.
- Evidência: `src/pages/CustosDashboard.tsx:274`, `src/pages/CustosDashboard.tsx:276`, `src/pages/CustosDashboard.tsx:278`, `src/pages/CustosDashboard.tsx:57`, `src/pages/CustosDashboard.tsx:364`, `src/pages/CustosDashboard.tsx:406`, `src/pages/CustosDashboard.tsx:409`, `src/pages/CustosDashboard.tsx:445` (8 pontos)
- Mudança: `xl:grid-cols-7` com texto centralizado → 6 `StatsCard` de até 80 px em `grid grid-cols-2 lg:grid-cols-3 gap-4`: Custo total (com "24 entregas" em `trendLabel`), Custo médio por entrega, Variação sobre o mês anterior, Custo por kg, Custo por km, Margem após frete. Valor em dinheiro com `valorLongo` e, a partir de 1 milhão, `formatCurrencyCurto` com o número inteiro em `valorCompleto`, tudo da E063. Pizza com rótulo em volta → barras horizontais da maior para a menor, todas em chart-2, com nome à esquerda em `text-foreground` e valor e percentual no fim da barra. Eixo de valor com `formatCurrencyCurto` e largura de 64 px. Lista `COLORS` só com chart-1 a chart-5.
- Arquivos: `src/pages/CustosDashboard.tsx`
- Aceite: Em 1366 no modo extremo e em 375 no modo normal nenhum valor tem scrollWidth maior que clientWidth; em 375 o primeiro gráfico começa antes de 800 px; grep -c 'xl:grid-cols-7' src/pages/CustosDashboard.tsx retorna 0 (hoje 1). Capturas 375 normal, 1366 normal e 1366 extremo com período fixo: nenhum texto de gráfico cortado; grep -cE 'var\(--(primary|accent|secondary|muted-foreground|destructive)\)\)",' src/pages/CustosDashboard.tsx retorna 0 (hoje 5)
- Impacto: A · Esforço: M · Risco: B
- Depende de: E024, E063
- Status: [ ]

#### E098 — Trocar os cartões de 100 px por tabela no detalhe de Custos Logísticos

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Cada transportadora, região ou cliente ocupa um cartão de cerca de 100 px. Cinco linhas gastam 500 px e os valores não formam coluna. A lista de clientes para em 10 sem avisar.
- Usuário percebe: Dá para comparar custo total e médio de cima a baixo num olhar.
- Evidência: `src/pages/CustosDashboard.tsx:522`, `src/pages/CustosDashboard.tsx:554`, `src/pages/CustosDashboard.tsx:589`, `src/pages/CustosDashboard.tsx:122`, `src/pages/CustosDashboard.tsx:133` (5 pontos)
- Mudança: Card por linha → `ResponsiveTable` com linha de 40 px. Colunas Nome, Entregas, Custo total, Custo médio por entrega e Participação, as quatro últimas em `text-right tabular-nums`, mais Margem só na aba Por Cliente. Como a tabela não tem rodapé, o total entra como último item de `data`, com nome "Total" e `rowClassName` `font-semibold`. Na aba Por Cliente, botão "Ver todos (N)" abaixo da tabela quando houver mais de 10, que mostra a lista inteira. "/ent" sai das linhas e vira o cabeçalho "Custo médio por entrega". As bolinhas coloridas ao lado do nome saem.
- Arquivos: `src/pages/CustosDashboard.tsx`
- Aceite: Em 1366 oito linhas mais o cabeçalho cabem em 400 px; grep -c '/ent' src/pages/CustosDashboard.tsx retorna 0 (hoje 2)
- Impacto: A · Esforço: M · Risco: B
- Depende de: E024, E062, E066
- Status: [ ]

#### E099 — Subir a lista para a primeira tela em Fornecedores e Clientes

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título, números, busca, filtro e ordenação empilham antes da lista. Em 1366x768 o primeiro cartão começa em y=663 em Fornecedores e em y=696 em Clientes, e nenhum aparece inteiro.
- Usuário percebe: A pessoa vê os primeiros fornecedores e clientes assim que abre a tela.
- Evidência: `src/pages/Fornecedores.tsx:531`, `src/pages/Fornecedores.tsx:585`, `src/pages/Clientes.tsx:702` (3 pontos)
- Mudança: 4 blocos empilhados → StatsCard da E063, com até 80 px; botões de ordenação levados para o fim da linha da FilterBar pelo espaço `acoes`, já existente, todos com 36 px de altura; space-y-6 entre blocos
- Arquivos: `src/pages/Fornecedores.tsx`, `src/pages/Clientes.tsx`
- Aceite: Em 1366x768 o primeiro cartão começa em y menor que 450 em /fornecedores e /clientes (hoje 663 e 696) e a primeira fileira aparece inteira sem rolar.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E044, E055, E063, E093
- Status: [ ]

#### E100 — Transformar as faturas em tabela alinhada, com vencidas primeiro

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Cada fatura é um cartão de 102 px e em 1366 só cabem duas e meia; 24 faturas somam 3.086 px, sem página nem busca. Os valores mudam de posição a cada linha porque dependem do tamanho do nome. Com nome longo, os botões caem para a linha de baixo.
- Usuário percebe: Dá para comparar valores e achar a fatura pelo número ou transportadora.
- Evidência: `src/pages/FaturasTransportadora.tsx:661`, `src/pages/FaturasTransportadora.tsx:677`, `src/pages/FaturasTransportadora.tsx:703`, `src/pages/FaturasTransportadora.tsx:707`, `src/pages/FaturasTransportadora.tsx:860` (5 pontos)
- Mudança: Card com flex-wrap → ResponsiveTable com linha de 40 px: Fatura, Transportadora, Vencimento, Situação, Valor, Divergentes ('2 de 12 CT-es'), Diferença, ações; valores em text-right tabular-nums; vencidas em aberto no topo e depois por vencimento; FilterBar com busca por número e transportadora mais o seletor de status atual; Pagination de 10 por página; abaixo de 768 px, o cartão da ResponsiveTable
- Arquivos: `src/pages/FaturasTransportadora.tsx`
- Aceite: Em 1366×768 seis faturas ou mais inteiras na primeira tela (hoje 2); a borda direita da coluna Valor é igual em todas as linhas; a primeira linha é uma fatura vencida nos dados de teste
- Impacto: A · Esforço: G · Risco: M
- Depende de: E055, E062, E066
- Status: [ ]

#### E101 — Compactar a busca de Rotas de transportadoras em uma linha

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O cartão de busca tem cerca de 290px: o ícone do rótulo fica em linha separada do texto, cada lista de estado tem 495px (746px em 1920) e os dois botões ficam empilhados; só 2 resultados aparecem em 1366.
- Usuário percebe: A busca cabe em uma linha e sobra tela para comparar as rotas encontradas.
- Evidência: `src/components/transportadoras/RotaSearchFilter.tsx:77`, `src/components/transportadoras/RotaSearchFilter.tsx:80`, `src/components/transportadoras/RotaSearchFilter.tsx:109`, `src/components/transportadoras/RotaSearchFilter.tsx:135`, `src/components/transportadoras/RotaSearchFilter.tsx:189`, `src/components/ui/label.tsx:7` (6 pontos)
- Mudança: `grid md:grid-cols-[1fr,auto,1fr]` (linha 77) → uma linha `flex flex-wrap items-end gap-4` com Origem, seta, Destino, "Mais filtros", "Buscar" e "Limpar filtros" (só com filtro ativo), todos com 36 px. O `Collapsible` passa a envolver essa linha e os campos extras abrem abaixo dela. `SelectTrigger` com `w-full md:w-60`. Nos `Label` com ícone, `inline-flex items-center gap-2`; ícones `text-green-500` e `text-red-500` → `text-muted-foreground`; seta de 24 → 16 px. Textos: "Mostrar filtros avançados" → "Mais filtros", "Ocultar filtros avançados" → "Menos filtros", "Buscar Transportadoras" → "Buscar", "Limpar" → "Limpar filtros".
- Arquivos: `src/components/transportadoras/RotaSearchFilter.tsx`
- Aceite: Em 1366 o cartão de busca fechado mede até 160px (hoje ≈290) e o primeiro resultado começa antes de y=560 (hoje ≈658).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E059, E061
- Status: [ ]

#### E102 — Padronizar cabeçalho, indicadores e tabelas de Inteligência de Frete

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O título tem 42 px e nome diferente do menu, e depois vêm 8 indicadores, com fretes abusivos e consolidação repetidos: o primeiro gráfico só começa a 719 px em 1366. No celular "R$ 39.087,72" sai cortado e, com valor grande, dois números se sobrepõem. Nas três tabelas à mão, 16 números ficam centralizados ou à esquerda, nenhum à direita, e o custo máximo é sempre vermelho.
- Usuário percebe: As abas aparecem na primeira tela e os valores ficam alinhados para comparar.
- Evidência: `src/pages/InteligenciaFrete.tsx:182`, `src/pages/InteligenciaFrete.tsx:189`, `src/pages/InteligenciaFrete.tsx:192`, `src/pages/InteligenciaFrete.tsx:206`, `src/pages/InteligenciaFrete.tsx:229`, `src/pages/InteligenciaFrete.tsx:235`, `src/pages/InteligenciaFrete.tsx:262`, `src/pages/InteligenciaFrete.tsx:159`, `src/pages/InteligenciaFrete.tsx:165`, `src/pages/InteligenciaFrete.tsx:169`, `src/pages/InteligenciaFrete.tsx:175`, `src/pages/InteligenciaFrete.tsx:411`, `src/pages/InteligenciaFrete.tsx:430`, `src/pages/InteligenciaFrete.tsx:436`, `src/pages/InteligenciaFrete.tsx:580`, `src/pages/InteligenciaFrete.tsx:658` (16 pontos)
- Mudança: h1 próprio → `PageHeader` "Inteligência de Frete" com `text-titulo-pagina` e uma linha de descrição. Faixa preta e 4 cartões → 5 `StatsCard` de até 80 px em `grid grid-cols-2 lg:grid-cols-5 gap-4`: Economia possível (`col-span-2 lg:col-span-1`, com "negociação R$ N" em `trendLabel`), Custo total, Média por entrega, Fretes acima da média (quantidade, com o valor em excesso em `trendLabel` e `title` "Mais de 20% acima da média do estado", que é a regra de hoje), Consolidações (quantidade, com a economia em `trendLabel`). Valor em dinheiro com `valorLongo` e, a partir de 1 milhão, `formatCurrencyCurto` com o número inteiro em `valorCompleto`, tudo da E063. Sem ícone pulsando. As três `<table>` à mão → `ResponsiveTable` com linha de 40 px e valores e quantidades em `text-right tabular-nums`. Custo máximo de `text-destructive` → `text-foreground`.
- Arquivos: `src/pages/InteligenciaFrete.tsx`
- Aceite: Em 1366 as abas começam antes de 400 px; em 375 normal e em 1366 extremo nenhum valor tem scrollWidth maior que clientWidth. `grep -c 'Nexus' src/pages/InteligenciaFrete.tsx` retorna 0 (hoje 2). `grep -cE '<t[hd] className="[^"]*text-center' src/pages/InteligenciaFrete.tsx` retorna 0 (hoje 24). Em 375 cada aba mostra a lista em cartões e a página não rola para o lado.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E042, E062, E063, E066
- Status: [ ]

#### E103 — Mostrar valor em dinheiro nos indicadores de Faturas e baixar a altura

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Os 4 cartões de 128 px mostram só quantidades. O total em aberto e o total vencido, que decidem o pagamento, não aparecem. No celular os cartões empilham em 515 px.
- Usuário percebe: Quem paga sabe quanto deve e quanto já venceu ao abrir a tela.
- Evidência: `src/pages/FaturasTransportadora.tsx:502`, `src/pages/FaturasTransportadora.tsx:806`, `src/pages/FaturasTransportadora.tsx:814`, `src/pages/FaturasTransportadora.tsx:829` (4 pontos)
- Mudança: Contagem em `Card` → 4 `StatsCard` de até 80 px em `grid grid-cols-2 lg:grid-cols-4 gap-4`: Em aberto, Vencidas e Vencem em 7 dias com a soma do valor das faturas e "16 faturas" em `trendLabel`; Divergentes com a soma da diferença e "3 CT-es" em `trendLabel`. As somas entram no cálculo `indicadores` (linha 502), com os mesmos critérios das contagens de hoje. Valor em dinheiro com `valorLongo` e, a partir de 1 milhão, `formatCurrencyCurto` com o número inteiro em `valorCompleto`, tudo da E063.
- Arquivos: `src/pages/FaturasTransportadora.tsx`
- Aceite: Em 1366 a lista começa antes de 460 px; em 375 os 4 indicadores cabem em 180 px
- Impacto: A · Esforço: M · Risco: B
- Depende de: E063
- Status: [ ]

#### E104 — Arrumar a ordem das colunas e a observação do modal de conciliar item

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: O botão fica no meio da tabela, entre Valor e Data. 'Contestar' e 'Aprovar' não dizem o que gravam. A observação digitada não é apagada ao fechar e passa para o próximo item.
- Usuário percebe: A pessoa compara os valores e só então decide, sem gravar texto no item errado.
- Evidência: `src/pages/conciliacao/ConciliacaoDialogs.tsx:92`, `src/pages/conciliacao/ConciliacaoDialogs.tsx:87`, `src/pages/conciliacao/ConciliacaoDialogs.tsx:156`, `src/pages/conciliacao/ConciliacaoDialogs.tsx:177` (4 pontos)
- Mudança: Coluna Ação no meio → última coluna. Título 'Conciliar Manualmente / Gestão de Divergência' → 'Conciliar item'. 'Aprovar' → 'Vincular' e 'Contestar' → 'Vincular com divergência', sem mudar o que cada botão grava. Observação: limpar o estado sempre que o modal fecha, e não só depois de vincular.
- Arquivos: `src/pages/conciliacao/ConciliacaoDialogs.tsx`
- Aceite: `grep -cE '"Contestar"|"Aprovar"' src/pages/conciliacao/ConciliacaoDialogs.tsx` retorna 0 (hoje 1). Em 1366 px, digitar uma observação, fechar com Esc e abrir outro item mostra o campo vazio, e Ação é a última coluna.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### Onda 6: Demais telas

#### E105 — Abrir o Calendário em hoje, com dias distintos e status com cor certa

- Onda: 6 Demais telas
- Tipo: Correção
- Problema: Hoje, o dia escolhido e os dias com eventos ficam iguais aos demais; a única pista é um número de 10,5 px sem legenda, e a coluna da direita abre vazia. Tudo que não é pendente, finalizada ou entregue vira etiqueta vermelha com código cru: 'em_transito', 'conferencia_ok' e 'aguardando_producao' (5 dos 6 eventos do dia 22).
- Usuário percebe: O calendário abre no dia de hoje, mostra quais dias têm movimento e só pinta de vermelho o que é problema.
- Evidência: `src/pages/CalendarioLogistico.tsx:188`, `src/pages/CalendarioLogistico.tsx:189`, `src/pages/CalendarioLogistico.tsx:191`, `src/pages/CalendarioLogistico.tsx:201`, `src/pages/CalendarioLogistico.tsx:34`, `src/pages/CalendarioLogistico.tsx:221`, `src/pages/CalendarioLogistico.tsx:270`, `src/pages/CalendarioLogistico.tsx:248`, `src/pages/CalendarioLogistico.tsx:255`, `src/pages/CalendarioLogistico.tsx:258` (10 pontos)
- Mudança: Data escolhida inicial = hoje; hoje com `border border-foreground`, escolhido com `bg-primary text-primary-foreground`, dia com movimento com bg-muted/50; o número do dia continua e ganha a legenda 'O número é a quantidade de eventos do dia' em text-xs abaixo da grade; botão outline 'Hoje' ao lado das setas do mês. Badge com cor por exclusão → StatusBadge, com os nomes e as cores de `statusConfigs` (E065). Vermelho fica só em ocorrência.
- Arquivos: `src/pages/CalendarioLogistico.tsx`
- Aceite: Ao abrir, a coluna da direita já mostra o dia de hoje; em 1366 e 375 hoje, escolhido e dia com movimento têm fundo ou borda diferentes entre si, e a borda de hoje tem contraste ≥ 3:1. No dia 22 do modo normal só status 'ocorrencia' usa destructive (hoje 5 dos 6 são vermelhos) e nenhum rótulo contém '_'.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E065
- Status: [ ]

#### E106 — Adotar o cabeçalho padrão nas onze telas que o fazem à mão

- Onda: 6 Demais telas
- Tipo: Padronização
- Problema: Onze das 17 telas montam o próprio cabeçalho, em três tamanhos: 52,5 px inclinado com selo em inglês (5 telas), 31,5 px (3) e 21 px com subtítulo colado (3).
- Usuário percebe: Toda tela de administração abre com o título no mesmo lugar e tamanho, e a lista aparece mais cedo.
- Evidência: `src/pages/GerenciamentoUsuarios.tsx:263`, `src/pages/Seguranca.tsx:51`, `src/pages/GestaoWebhooks.tsx:12`, `src/pages/AuditTrail.tsx:65`, `src/components/admin/TelemetriaCabecalho.tsx:42`, `src/pages/admin/DbHealth.tsx:57`, `src/pages/admin/BancoExterno.tsx:113`, `src/pages/admin/QualityGate.tsx:111`, `src/pages/admin/BarramentoEventos.tsx:19`, `src/pages/admin/ParametrosDeNegocio.tsx:152`, `src/pages/admin/Organizacoes.tsx:174` (11 pontos)
- Mudança: h1 próprio, selo em inglês e subtítulo → PageHeader com title, description de uma frase e actions; título em text-titulo-pagina 24/32. Ícones animados e selos saem. O title mantém o nome que a tela já tem; a troca de nome é da E140
- Arquivos: `src/pages/GerenciamentoUsuarios.tsx`, `src/pages/Seguranca.tsx`, `src/pages/GestaoWebhooks.tsx`, `src/pages/AuditTrail.tsx`, `src/components/admin/TelemetriaCabecalho.tsx`, `src/pages/admin/DbHealth.tsx`, `src/pages/admin/BancoExterno.tsx`, `src/pages/admin/QualityGate.tsx`, `src/pages/admin/BarramentoEventos.tsx`, `src/pages/admin/ParametrosDeNegocio.tsx`, `src/pages/admin/Organizacoes.tsx`
- Aceite: grep -L 'PageHeader' src/pages/{GerenciamentoUsuarios,Seguranca,GestaoWebhooks,AuditTrail}.tsx src/components/admin/TelemetriaCabecalho.tsx src/pages/admin/{DbHealth,BancoExterno,QualityGate,BarramentoEventos,ParametrosDeNegocio,Organizacoes}.tsx | wc -l retorna 0 (hoje 11)
- Impacto: M · Esforço: G · Risco: B
- Depende de: E042
- Status: [ ]

### Onda 7: Estados e retorno

#### E107 — Pedir confirmação ao despachar pela janela do envio

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: O cartão pede confirmação antes de despachar. Dentro da janela, "Autorizar Despacho" grava no primeiro clique.
- Usuário percebe: Um clique errado na janela não despacha mais a carga: o sistema pergunta antes.
- Evidência: `src/components/shipping/ExpeditionDetailsDialog.tsx:472`, `src/components/shipping/ExpeditionDetailsDialog.tsx:474`, `src/pages/Despachos.tsx:299`, `src/pages/Despachos.tsx:306`, `src/pages/Despachos.tsx:674` (5 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: gravação direta → `ConfirmDialog` com título "Autorizar despacho" e texto "Confirmar a saída do envio <número>? Esta ação não tem volta."; só grava ao confirmar
- Arquivos: `src/components/shipping/ExpeditionDetailsDialog.tsx`
- Aceite: Em /despachos a 1366 e 375 px, clicar em "Autorizar Despacho" na janela abre a confirmação com o número do envio. Cancelar fecha a confirmação e o envio continua na coluna NF.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

#### E108 — Oferecer criar o primeiro registro em Coletas, Envios e Fretes Internos vazios

- Onda: 7 Estados e retorno
- Tipo: Ajuste
- Problema: Com 0 coletas e nenhum filtro, a caixa de cerca de 400 px diz "Nenhuma coleta encontrada" e só oferece "Limpar filtros". Envios e Fretes Internos vazios mandam para outra tela ("Importar em massa" e "Ir para coletas"), embora tenham botão próprio de criar. Nessas duas, "Ordenar" continua visível com 0 registros.
- Usuário percebe: No primeiro uso, a pessoa sabe como começar e tem o botão de criar na própria mensagem.
- Evidência: `src/pages/Coletas.tsx:987`, `src/pages/Coletas.tsx:1154`, `src/pages/Envios.tsx:911`, `src/pages/Envios.tsx:1171`, `src/pages/FretesInternos.tsx:487`, `src/pages/FretesInternos.tsx:669` (6 pontos)
- Mudança: Coletas: caixa própria → `EmptyStateGuide` "Nenhuma coleta ainda" com ação "Nova coleta". Envios e Fretes: só link → `EmptyStateGuide` com `action` "Novo envio" e "Novo frete" e o link atual em `link`. Nas três, com filtro ativo: título "Nenhum resultado" e ação "Limpar filtros". "Ordenar" escondido com 0 registros
- Arquivos: `src/pages/Coletas.tsx`, `src/pages/Envios.tsx`, `src/pages/FretesInternos.tsx`, `src/pages/__tests__/Coletas.estados.test.tsx`
- Aceite: Com 0 registros e sem filtro, cada uma das 3 telas mostra o botão de criar dentro do aviso e não mostra Ordenar. Com filtro sem resultado, as três mostram "Nenhum resultado" e Limpar filtros.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E109 — Pedir confirmação para remover comprovante

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: "Remover" apaga o vínculo do comprovante no primeiro clique, na coleta e na entrega, sem confirmar nem desfazer.
- Usuário percebe: Um toque errado não faz mais o comprovante sumir.
- Evidência: `src/components/coletas/PickupReceiptUpload.tsx:126`, `src/components/shipping/DeliveryReceiptUpload.tsx:186`, `src/components/shipping/DeliveryReceiptUpload.tsx:251` (3 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: Remoção direta no clique → `ConfirmDialog` com `type="danger"`, título "Remover o comprovante da coleta <número>?" ou "Remover o comprovante da entrega <número>?" e botão "Remover". Nova propriedade obrigatória `numero: string` nos dois componentes, passada por `PickupDetailsDialog.tsx` (`numero_coleta`), `ExpeditionDetailsDialog.tsx` e `KanbanEntregas.tsx` (`numero_entrega`). Os dois testes passam a informar `numero`, e o da coleta confirma na janela depois de clicar em Remover.
- Arquivos: `src/components/coletas/PickupReceiptUpload.tsx`, `src/components/shipping/DeliveryReceiptUpload.tsx`, `src/components/coletas/PickupDetailsDialog.tsx`, `src/components/shipping/ExpeditionDetailsDialog.tsx`, `src/pages/KanbanEntregas.tsx`, `src/components/coletas/PickupReceiptUpload.test.tsx`, `src/components/shipping/DeliveryReceiptUploadOcrFlag.test.tsx`
- Aceite: Clicar em Remover abre a confirmação com o número da coleta ou da entrega. Cancelar mantém o arquivo.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E110 — Corrigir a mensagem de lista vazia da Central de Rastreamento

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Com filtro de situação ou aba sem resultado a tela diz "Cadastre entregas ou coletas para rastrear", mesmo havendo 48 envios, e não há botão.
- Usuário percebe: A pessoa entende que foi o filtro que não achou nada e volta à lista com um clique.
- Evidência: `src/pages/CentralRastreamento.tsx:437`, `src/pages/CentralRastreamento.tsx:441`, `src/pages/CentralRastreamento.tsx:443`, `src/pages/CentralRastreamento.tsx:445` (4 pontos)
- Mudança: Condição só por `searchTerm` → busca, status ou situação ativa: `EmptyState` "Nenhum resultado" com "Limpar filtros"; sem envios: "Nenhum envio cadastrado" com "Novo envio", que abre `/envios?envio=novo`.
- Arquivos: `src/pages/CentralRastreamento.tsx`, `src/pages/__tests__/CentralRastreamento.estados.test.tsx`
- Aceite: Em 1366 e 375, `/central-rastreamento?situacao=extravio` sem itens mostra o botão "Limpar filtros" na área vazia, que devolve a lista; `grep -c 'Cadastre entregas' src/pages/CentralRastreamento.tsx` retorna 0 (hoje 1).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E111 — Avisar quando a Gestão de Box não consegue ler as entregas

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: A tela não trata falha: se a leitura falhar, mostra 16 boxes livres, 0% de ocupação e "Tudo alocado".
- Usuário percebe: Ninguém coloca carga em box ocupado por causa de uma falha de internet.
- Evidência: `src/pages/GestaoBox.tsx:113`, `src/pages/GestaoBox.tsx:146`, `src/hooks/logistics/useBoxManagement.tsx:43` (3 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: falha ignorada → hook devolve `isError` e `refetch`, e a tela mostra `ErrorState` com "Tentar de novo" no lugar da grade e dos números
- Arquivos: `src/hooks/logistics/useBoxManagement.tsx`, `src/pages/GestaoBox.tsx`
- Aceite: Com a leitura de entregas respondendo 503, a tela mostra o aviso de erro e nenhum box livre.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E112 — Orientar a tela vazia de Ocorrências conforme o motivo

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: A lista vazia diz "Nenhum problema registrado no período" mesmo quando a busca ou o filtro é que não achou nada, e não oferece "Nova ocorrência" nem "Limpar filtros".
- Usuário percebe: Quem filtrou errado percebe na hora e volta à lista; quem está começando sabe como registrar.
- Evidência: `src/pages/Ocorrencias.tsx:950`, `src/pages/Ocorrencias.tsx:953`, `src/pages/Ocorrencias.tsx:954`, `src/pages/Ocorrencias.tsx:955`, `src/pages/Ocorrencias.tsx:710` (5 pontos)
- Mudança: Dois textos na área vazia: sem registros → "Nenhuma ocorrência registrada" com o botão "Nova ocorrência"; com busca ou filtro → "Nenhum resultado" com o botão "Limpar filtros". Esconder "Ordenar" quando a lista está vazia.
- Arquivos: `src/pages/Ocorrencias.tsx`, `src/pages/__tests__/Ocorrencias.estados.test.tsx`
- Aceite: Com `/ocorrencias?q=zzz` sem resultado, a área vazia mostra o botão "Limpar filtros"; sem registros e sem filtro, mostra "Nova ocorrência"; nos dois casos "Ordenar" não aparece.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E113 — Dar um caminho no vazio das duas telas de Conciliação

- Onda: 7 Estados e retorno
- Tipo: Ajuste
- Problema: Na Conciliação aparecem duas mensagens lado a lado, sem botão. Na Automática, sem item importado, Executar fica apagado sem explicar, o texto diz 'Pronto para conciliar' e manda ir a outra página sem link.
- Usuário percebe: Quem abre pela primeira vez sabe criar a conciliação e importar o arquivo.
- Evidência: `src/pages/conciliacao/ConciliacaoList.tsx:36`, `src/pages/ConciliacaoFinanceira.tsx:258`, `src/pages/ConciliacaoFinanceira.tsx:262`, `src/pages/ConciliacaoAutomatica.tsx:301`, `src/pages/ConciliacaoAutomatica.tsx:581`, `src/pages/ConciliacaoAutomatica.tsx:583`, `src/pages/ConciliacaoAutomatica.tsx:584` (7 pontos)
- Mudança: Conciliação sem nenhum registro: a grade de lista e detalhe → um `EmptyState` de largura inteira "Nenhuma conciliação ainda", texto "Crie a conciliação, importe o arquivo da transportadora e confira as diferenças" e botão "Nova conciliação", igual ao do topo; com a conciliação desativada em Configurações, o aviso fica sem botão. Automática sem itens importados: "Nenhum item importado" com o botão "Importar na Conciliação", que navega para `/conciliacao`. Automática com itens: "N itens prontos para conciliar" e a frase "Clique em Executar Conciliação no topo". Atualizar o texto esperado no teste de estado.
- Arquivos: `src/pages/conciliacao/ConciliacaoList.tsx`, `src/pages/ConciliacaoFinanceira.tsx`, `src/pages/ConciliacaoAutomatica.tsx`, `src/pages/__tests__/ConciliacaoFinanceira.estados.test.tsx`
- Aceite: Modo vazio em 1366: /conciliacao tem um só EmptyState, com botão; /conciliacao-automatica tem botão que leva a /conciliacao; grep -c 'Pronto para conciliar' src/pages/ConciliacaoAutomatica.tsx retorna 0 (hoje 1)
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E114 — Confirmar a remoção da fatura e avisar a mudança de status

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: No detalhe, Remover apaga a fatura no primeiro clique. Marcar paga e Marcar conciliada também gravam direto e não mostram aviso de sucesso.
- Usuário percebe: Um toque errado não some com a fatura nem muda o status sem a pessoa perceber.
- Evidência: `src/pages/FaturasTransportadora.tsx:1330`, `src/pages/FaturasTransportadora.tsx:1319`, `src/pages/FaturasTransportadora.tsx:1308`, `src/pages/FaturasTransportadora.tsx:390` (4 pontos)
- Mudança: Remover: `excluirFatura.mutate(faturaSelecionada.id)` → `confirmDelete` com o texto `Fatura` mais o número da fatura aberta, e a exclusão só dentro da confirmação. Marcar paga e Marcar conciliada: mesmo clique de hoje, com `onSuccess` passado na própria chamada de `mutate`, que mostra `toast.success` "Fatura marcada como paga" ou "Fatura marcada como conciliada". O aviso não vai no `onSuccess` geral da linha 390, porque Contestar usa a mesma gravação.
- Arquivos: `src/pages/FaturasTransportadora.tsx`
- Aceite: Clicar em Remover abre a confirmação e Cancelar não envia requisição; Marcar paga e Marcar conciliada mostram aviso; grep -c 'onClick={() => excluirFatura.mutate' src/pages/FaturasTransportadora.tsx retorna 0 (hoje 1)
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E115 — Separar falha de conexão de código não encontrado no rastreio

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: A tela não lê o erro da consulta. Se o servidor falha, o cliente vê "Código não encontrado" e acha que o código está errado.
- Usuário percebe: O cliente sabe quando é só tentar de novo e quando o código está errado.
- Evidência: `src/pages/RastreamentoPublico.tsx:158`, `src/pages/RastreamentoPublico.tsx:604` (2 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: Ler também `isError` e `refetch` do `useQuery` da linha 158. Com `isError` e `searchCode`: mesmo bloco centralizado da linha 604, título "Não conseguimos consultar agora", texto "Seu código pode estar certo. Tente de novo em instantes." e botão "Tentar de novo", que chama `refetch`. A condição da linha 604 → `!tracking && !isLoading && !isError && searchCode`.
- Arquivos: `src/pages/RastreamentoPublico.tsx`
- Aceite: Com a consulta respondendo 503, a tela mostra "Tentar de novo" e não mostra "Código não encontrado".
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E116 — Mostrar no início o que atualizou e o que falhou, sem derrubar a página

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Atualizar não gira, não desabilita e não avisa; e se 1 das 4 consultas falha a página inteira vira erro e o botão recarrega o navegador.
- Usuário percebe: A pessoa sabe quando atualizou, e a falha de um bloco não esconde os outros.
- Evidência: `src/pages/Index.tsx:143`, `src/pages/Index.tsx:159`, `src/pages/Index.tsx:354`, `src/pages/Index.tsx:360` (4 pontos)
- Mudança: Botão Atualizar: ao clicar fica desabilitado, com `Loader2` girando e `aria-label` "Atualizando…", até terminar o `Promise.all` de `refetchMetrics`, `refetchAlerts` e `combinedRefetch` (estado próprio do clique, sem usar `isFetching`). Apagar o `if (dashboardHasError)` da linha 354 e o `window.location.reload`. No lugar, `ErrorState` com `size="sm"` só no bloco que falhou: `isErrorAlerts` no painel de alertas (`refetchAlerts`), `isErrorChart` no gráfico (`combinedRefetch`), `isErrorTransportadoras` no ranking (com o `refetch` dessa consulta) e `isErrorMetrics` no bloco de recomendações (`refetchMetrics`). Com `isErrorChart`, os 4 indicadores mostram "Sem dados" em vez de 0. A hora da última atualização fica só na linha da E022.
- Arquivos: `src/pages/Index.tsx`
- Aceite: Com só a consulta de alertas em 503, indicadores e mapa continuam visíveis e o painel de alertas mostra "Tentar novamente"; com rede lenta o botão fica desabilitado até a resposta; `grep -c 'window.location.reload' src/pages/Index.tsx` retorna 0 (hoje 1).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E022, E075
- Status: [ ]

#### E117 — Parar de anunciar crise no início quando não há dados

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Com banco vazio o início mostra 'INTERVENÇÃO CRÍTICA' com índice baixo em vermelho, '0 DELTA DETECTADOS' em vermelho e 'Protocolo de Emergência Ativo' fixo; o vazio dos alertas gasta 415 px com 'NÚCLEO ESTÁVEL'.
- Usuário percebe: O vermelho só aparece quando há problema de verdade, e a pessoa volta a confiar nele.
- Evidência: `src/components/dashboard/IntelligentLogisticsWidget.tsx:57`, `src/components/dashboard/IntelligentLogisticsWidget.tsx:83`, `src/components/dashboard/IntelligentLogisticsWidget.tsx:102`, `src/components/dashboard/IntelligentLogisticsWidget.tsx:147`, `src/components/dashboard/IntelligentLogisticsWidget.tsx:159`, `src/components/dashboard/AlertsPanel.tsx:200`, `src/components/dashboard/AlertsPanel.tsx:259`, `src/components/dashboard/AlertsPanel.tsx:264`, `src/components/dashboard/AlertsPanel.tsx:283` (9 pontos)
- Mudança: Bloco 'Neural Core X9' → 'Recomendações'; quando totalEntregas e totalColetas de useDashboardMetrics são 0, só o EmptyState 'Ainda não há envios suficientes para recomendar algo'; nível baixo passa a se chamar 'Precisa de atenção'. 'Nexus Terminal' → 'Alertas'; com 0 alertas, EmptyState 'Nenhum alerta agora' de até 160 px; contador só acima de zero; 'Protocolo de Emergência' removido.
- Arquivos: `src/components/dashboard/IntelligentLogisticsWidget.tsx`, `src/components/dashboard/AlertsPanel.tsx`
- Aceite: Com banco vazio nenhum elemento dos dois blocos usa destructive e o painel de alertas mede até 160 px de área vazia em 1366. `grep -cE 'NÚCLEO ESTÁVEL|DELTA DETECT|Protocolo de Emerg' src/components/dashboard/AlertsPanel.tsx` retorna 0 (hoje 3) e `grep -cE 'Intervenção Crítica|Neural Core' src/components/dashboard/IntelligentLogisticsWidget.tsx` retorna 0 (hoje 2).
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E118 — Consertar o gráfico do início: vazio explicado, botão que atualiza e topo inteiro

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Sem dados a área fica preta sem frase; o degradê da base apaga os dias da semana; o botão de atualizar só gira 700 ms sem buscar nada; em 1366 os botões passam da borda (até x=1.558) ao lado de selos como 'PREMIUM ANALYTICS'.
- Usuário percebe: A pessoa lê os dias no gráfico, entende quando não há dados e o botão atualiza de verdade.
- Evidência: `src/components/dashboard/PerformanceChart.tsx:75`, `src/components/dashboard/PerformanceChart.tsx:521`, `src/components/dashboard/PerformanceChart.tsx:537`, `src/components/dashboard/PerformanceChart.tsx:438`, `src/components/dashboard/PerformanceChart.tsx:452`, `src/components/dashboard/PerformanceChart.tsx:122`, `src/components/dashboard/PerformanceChart.tsx:569` (7 pontos)
- Mudança: Remover o degradê da base e os selos; sem dados, EmptyState 'Sem envios no período'; o botão chama a prop nova onRefresh, que a Index liga a combinedRefetch; topo em uma linha com o título 'Envios e coletas por dia' em text-titulo-cartao e legenda 'Envios' e 'Coletas'.
- Arquivos: `src/components/dashboard/PerformanceChart.tsx`, `src/pages/Index.tsx`, `src/components/dashboard/LogisticsMapWidget.tsx`, `src/components/dashboard/PerformanceChart.test.tsx`
- Aceite: Em `/?de=2026-12-17&ate=2026-12-23` os 7 dias do eixo aparecem inteiros e sem degradê por cima; com banco vazio há a frase "Sem envios no período"; clicar em atualizar gera requisição; em 1366 nada passa da borda do cartão. `grep -cE 'PREMIUM ANALYTICS|NEXUS LINK|SYSTEM ARCHITECT|DATA CORE' src/components/dashboard/PerformanceChart.tsx` retorna 0 (hoje 5).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E037
- Status: [ ]

#### E119 — Mostrar mensagem, espera e saída em toda lista vazia

- Onda: 7 Estados e retorno
- Tipo: Padronização
- Problema: Das 77 tabelas, 67 não informam o que mostrar quando não há dados e 70 não informam que estão carregando; 49 dos 52 avisos de vazio não oferecem botão.
- Usuário percebe: Quem abre uma tela sem dados entende o motivo e o próximo passo.
- Evidência: `src/components/common/ResponsiveTable.tsx:97`, `src/components/common/ResponsiveTable.tsx:101`, `src/components/common/EmptyState.tsx:69`, `src/components/common/EmptyState.tsx:96`, `src/components/freight/CotacoesFreteManager.tsx:143`, `src/components/eventos/FilaDeEventosPanel.tsx:205`, `src/components/freight/QuotationHistory.tsx:24`, `src/pages/FaturasTransportadora.tsx:654`, `src/components/security/RateLimitDashboardPanel.tsx:316`, `src/pages/admin/QualityGate.tsx:214`, `src/pages/admin/QualityGate.tsx:270` (11 pontos)
- Mudança: Em ResponsiveTable, quando `data` está vazio, não há `emptyState` e `carregando` não é verdadeiro, mostrar `<EmptyState title="Nenhum registro" />`. Em EmptyState e EmptyStateGuide, o mesmo desenho: `rounded-xl border border-dashed border-border`, ícone de 40 px sem anel, título `text-titulo-cartao`. Em Transportadoras e Faturas, passar `action` com o mesmo rótulo e a mesma ação do botão de cadastro do topo; com filtro ativo, título "Nenhum resultado" e `action` "Limpar filtros". As outras listas estão em E108, E112 e E120. As 70 tabelas sem `carregando` recebem o estado de carga da própria consulta.
- Arquivos: `src/components/common/ResponsiveTable.tsx`, `src/components/common/EmptyState.tsx`, `src/**: arquivos com <ResponsiveTable sem carregando`, `src/components/common/EmptyStateGuide.tsx`, `src/pages/Transportadoras.tsx`, `src/pages/FaturasTransportadora.tsx`
- Aceite: Teste: `<ResponsiveTable data={[]}>` sem `emptyState` mostra "Nenhum registro" e com `carregando` não mostra. `grep -L "carregando=" $(grep -rl "<ResponsiveTable" src --include=*.tsx --exclude=*.test.tsx) | wc -l` retorna 0 (hoje 62). Em /faturas-transportadora vazia, com perfil administrador, existe um botão "Nova fatura" dentro do aviso.
- Impacto: A · Esforço: G · Risco: B
- Depende de: E037
- Status: [ ]

#### E120 — Usar o aviso de lista vazia padrão com a saída certa

- Onda: 7 Estados e retorno
- Tipo: Padronização
- Problema: Seis telas montam o aviso à mão e Conquistas não tem nenhum: buscar "zzzz" deixa a área em branco (teste ao vivo). Quando o filtro não acha nada, Fornecedores e Clientes oferecem Cadastrar, Loja e Ranking não oferecem saída e Notificações só diz "Nenhuma notificação".
- Usuário percebe: Quem filtra errado vê "Nenhum resultado" e volta à lista com um clique.
- Evidência: `src/pages/Fornecedores.tsx:765`, `src/pages/Clientes.tsx:958`, `src/pages/Ranking.tsx:492`, `src/pages/LojaRecompensas.tsx:450`, `src/pages/Notificacoes.tsx:365`, `src/components/automation/BusinessRulesManager.tsx:64`, `src/pages/Conquistas.tsx:534` (7 pontos)
- Mudança: Bloco à mão → `EmptyState`. Com filtro ativo: `variant="search"`, título "Nenhum resultado" e ação "Limpar filtros", que chama a mesma função já passada à `FilterBar` de cada tela. Sem filtro: ação "Cadastrar" em Fornecedores e Clientes e "Criar primeira regra" em Regras, com a função de hoje; em Ranking, Loja e Notificações, só o texto de hoje. Conquistas ganha o mesmo bloco abaixo da grade da linha 534 quando a lista filtrada está vazia. Em `LojaRecompensas.cobertura.test.tsx`, a checagem de que não há título h3 passa a conferir que o cartão da recompensa sumiu, porque o `EmptyState` usa h3.
- Arquivos: `src/pages/Fornecedores.tsx`, `src/pages/Clientes.tsx`, `src/pages/Ranking.tsx`, `src/pages/LojaRecompensas.tsx`, `src/pages/Notificacoes.tsx`, `src/components/automation/BusinessRulesManager.tsx`, `src/pages/Conquistas.tsx`, `src/pages/LojaRecompensas.cobertura.test.tsx`
- Aceite: Buscar "zzzz" em /fornecedores, /clientes, /ranking, /loja e /conquistas mostra "Nenhum resultado" e um botão "Limpar filtros" que devolve a lista. No modo vazio, /notificacoes com busca preenchida mostra o mesmo, e /automacao-regras mostra "Criar primeira regra".
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E121 — Manter a tela e mostrar esqueleto na carga de Custos, Dossiê e Relatório PDF

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Custos e Dossiê exibem R$ 0,00 e 0 durante a carga, como se fossem resultado. Custos ainda usa 7 círculos soltos e o Dossiê usa 1. No Relatório PDF, trocar o período apaga a tela inteira e mostra 'Gerando relatório...', embora nada esteja sendo gerado.
- Usuário percebe: A pessoa não confunde carregando com custo zero e continua vendo suas escolhas.
- Evidência: `src/pages/CustosDashboard.tsx:178`, `src/pages/CustosDashboard.tsx:279`, `src/pages/CustosDashboard.tsx:356`, `src/pages/CustosDashboard.tsx:396`, `src/pages/CustosDashboard.tsx:437`, `src/pages/CustosDashboard.tsx:474`, `src/pages/CustosDashboard.tsx:519`, `src/pages/CustosDashboard.tsx:551`, `src/pages/CustosDashboard.tsx:579`, `src/pages/DossieRenegociacao.tsx:210`, `src/pages/DossieRenegociacao.tsx:246`, `src/pages/RelatorioPDF.tsx:437`, `src/pages/RelatorioPDF.tsx:442` (13 pontos)
- Mudança: número zerado, Loader2 e return de tela inteira → `loading` do StatsCard em Custos e no Relatório PDF, e `Skeleton` na altura do número, do gráfico e da tabela no Dossiê; título e campos sempre visíveis; Gerar PDF desligado com 'Carregando entregas'
- Arquivos: `src/pages/CustosDashboard.tsx`, `src/pages/DossieRenegociacao.tsx`, `src/pages/RelatorioPDF.tsx`
- Aceite: Em 1366 px, com a resposta atrasada em 3 s, nenhum indicador das 3 telas mostra R$ 0,00 antes do dado, e o título e os campos do Relatório PDF continuam na tela. `grep -c 'Gerando relatório\.\.\.' src/pages/RelatorioPDF.tsx` retorna 0 (hoje 1) e `grep -c '<Loader2' src/pages/CustosDashboard.tsx` retorna 0 (hoje 7).
- Impacto: A · Esforço: P · Risco: B
- Depende de: E024, E097
- Status: [ ]

#### E122 — Mostrar a falha de entrada dentro do cartão

- Onda: 7 Estados e retorno
- Tipo: Ajuste
- Problema: Senha errada e falha no cadastro só aparecem em aviso no canto, que some sozinho. No cadastro o texto é o erro cru do servidor, em inglês. O acesso bloqueado já aparece no cartão, mas repete a mesma mensagem no canto.
- Usuário percebe: A pessoa vê o motivo ao lado do botão e sabe o que fazer.
- Evidência: `src/pages/Auth.tsx:114`, `src/pages/Auth.tsx:103`, `src/pages/Auth.tsx:173`, `src/pages/Auth.tsx:169` (4 pontos)
- Mudança: Guardar o erro em um estado e mostrar <Alert variant="destructive"> logo acima do botão de envio. Senha errada: "E-mail ou senha incorretos. Confira e tente de novo." Cadastro com e-mail existente: "Este e-mail já tem conta. Entre ou recupere a senha." Qualquer outra falha no cadastro: "Não foi possível criar a conta. Tente de novo em alguns minutos." Remover os toasts das linhas 103, 114 e 169 e nunca exibir error.message. O erro some quando a pessoa digita ou troca de aba.
- Arquivos: `src/pages/Auth.tsx`, `src/pages/auth/AuthFormPanel.tsx`
- Aceite: Em 1366 e 375 px, com senha errada, existe 1 [role=alert] dentro do cartão, ele continua lá após 10 s e não há [data-sonner-toast] na tela. `grep -c "description: error.message" src/pages/Auth.tsx` retorna 0 (hoje 1).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E123 — Dar explicação e saída aos vazios de Custos, Inteligência de Frete e Alertas

- Onda: 7 Estados e retorno
- Tipo: Ajuste
- Problema: Sem dados, Custos mostra 4 molduras de gráfico de 400 px sem texto. Inteligência de Frete diz só 'Sem dados' e desenha tabela sem linhas. Alertas diz 'Nenhum alerta configurado' no fim da página, sem botão, e repete o texto quando é o filtro que não acha nada.
- Usuário percebe: Quem abre sem dados entende o motivo e já tem o próximo clique.
- Evidência: `src/pages/CustosDashboard.tsx:358`, `src/pages/CustosDashboard.tsx:398`, `src/pages/CustosDashboard.tsx:521`, `src/pages/CustosDashboard.tsx:553`, `src/pages/CustosDashboard.tsx:580`, `src/pages/InteligenciaFrete.tsx:360`, `src/pages/InteligenciaFrete.tsx:396`, `src/pages/InteligenciaFrete.tsx:426`, `src/pages/AlertasCusto.tsx:596`, `src/pages/AlertasCusto.tsx:598`, `src/pages/AlertasCusto.tsx:599` (11 pontos)
- Mudança: Custos sem entregas: 4 gráficos e abas → um EmptyState 'Nenhum custo no período' com 'Ver últimos 12 meses', que troca o período; Inteligência de Frete sem entregas: conteúdo da aba → um EmptyState 'Ainda não há entregas com frete' com 'Ver envios', que leva a /envios; Alertas sem cadastro: 'Nenhum alerta criado' com 'Novo alerta', que abre o modal; Alertas com filtro ativo: 'Nenhum resultado' com 'Limpar filtros'
- Arquivos: `src/pages/CustosDashboard.tsx`, `src/pages/InteligenciaFrete.tsx`, `src/pages/AlertasCusto.tsx`, `src/pages/__tests__/AlertasCusto.test.tsx`
- Aceite: Em 1366 px e sem dados, as 3 telas não mostram gráfico nem tabela vazia e mostram um EmptyState com botão. `grep -c 'Nenhum alerta configurado' src/pages/AlertasCusto.tsx` retorna 0 (hoje 1).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E024
- Status: [ ]

#### E124 — Mostrar 'Sem dados' em vez de aprovar ou reprovar metas sem nenhuma entrega

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Com banco vazio o Executivo marca OTIF 0,0% 'Abaixo' em vermelho e tempo '-' como 'Na meta'; o Dashboard SLA marca 0% 'Crítico' e deixa duas abas em branco.
- Usuário percebe: No primeiro uso a tela diz que ainda não há dados, e a diretoria só lê meta aprovada ou reprovada quando houve entrega medida.
- Evidência: `src/pages/DashboardExecutivo.tsx:577`, `src/pages/DashboardExecutivo.tsx:238`, `src/pages/DashboardExecutivo.tsx:995`, `src/pages/DashboardExecutivo.tsx:1013`, `src/pages/DashboardExecutivo.tsx:1017`, `src/pages/SLADashboard.tsx:70`, `src/pages/SLADashboard.tsx:82`, `src/pages/SLADashboard.tsx:217`, `src/pages/SLADashboard.tsx:253`, `src/pages/SLADashboard.tsx:348` (10 pontos)
- Mudança: Sem base → valor '—' e etiqueta 'Sem dados' (bg-muted text-muted-foreground). Sem base é: OTIF com entregues 0, incidentes com totalEntregas 0, divergência com totalColetas 0, tempo com avgColTime 0, ocorrências resolvidas com ocorrencias 0; no Dashboard SLA, totalEntregas 0. Abas 'Por Transportadora' e 'Tendências' com EmptyState 'Nenhuma entrega concluída no período'.
- Arquivos: `src/pages/DashboardExecutivo.tsx`, `src/pages/SLADashboard.tsx`
- Aceite: Com banco vazio, em 1366, nenhuma etiqueta das duas telas usa text-success, text-destructive ou bg-destructive, e as 3 abas do Dashboard SLA mostram uma frase.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### Onda 8: Navegação e acessibilidade

#### E125 — Mostrar no toque o botão do Kanban que só aparece com o mouse

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: O olho do cartão do Kanban tem opacidade 0 até passar o mouse. No celular e no teclado continua invisível, mas ocupa lugar e responde ao toque.
- Usuário percebe: No celular a pessoa vê onde tocar para abrir o detalhe da entrega no Kanban.
- Evidência: `src/pages/KanbanEntregas.tsx:174` (1 ponto)
- Mudança: `opacity-0 group-hover:opacity-100` → sempre visível, em `text-muted-foreground`
- Arquivos: `src/pages/KanbanEntregas.tsx`
- Aceite: `grep -c "opacity-0 group-hover:opacity-100" src/pages/KanbanEntregas.tsx` retorna 0 (hoje 1).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E126 — Manter o item do menu marcado nas telas de detalhe

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: O menu compara o endereço por igualdade. Em /envios/:id nenhum item fica marcado e a seção aberta é "Visão geral". A barra do celular já compara pelo começo do endereço.
- Usuário percebe: Ao abrir um envio, a pessoa continua sabendo em que área está.
- Evidência: `src/components/layout/AppSidebar.tsx:98`, `src/components/layout/AppSidebar.tsx:78`, `src/components/layout/MobileBottomNav.tsx:123` (3 pontos)
- Mudança: Criar `rotaAtiva(pathname, url)` em src/lib/rotaAtiva.ts: verdadeiro quando o endereço é igual a url ou começa com url + "/" (para "/" só vale igual), e também quando /entregas/:id e /rastreamento/:id são comparados com /central-rastreamento. Usar em isActive e secaoDaRota de AppSidebar.tsx e em isActive de MobileBottomNav.tsx, no lugar de `location.pathname === path`. A seção Administração, criada na E003, entra na mesma procura de secaoDaRota.
- Arquivos: `src/components/layout/AppSidebar.tsx`, `src/components/layout/MobileBottomNav.tsx`, `src/lib/rotaAtiva.ts`, `src/components/layout/AppSidebar.test.tsx`
- Aceite: Em 1366 px, em /envios/<id>, #main-navigation tem 1 aria-current="page", no item "Envios", e a seção Operações está aberta. Em /rastreamento/<id>, o item marcado é "Central de Rastreamento". `grep -c 'location.pathname === path' src/components/layout/AppSidebar.tsx` retorna 0 (hoje 1).
- Impacto: A · Esforço: P · Risco: B
- Depende de: E003
- Status: [ ]

#### E127 — Abrir a ficha ao clicar na linha de Ocorrências

- Onda: 8 Navegação e acessibilidade
- Tipo: Ajuste
- Problema: Clicar na linha não faz nada; a ficha só abre pelo menu de três pontos e depois "Ver" (2 cliques).
- Usuário percebe: A pessoa clica em qualquer ponto da ocorrência e a ficha abre na hora, sem procurar o menu.
- Evidência: `src/pages/Ocorrencias.tsx:774`, `src/pages/Ocorrencias.tsx:776`, `src/pages/Ocorrencias.tsx:891`, `src/pages/Ocorrencias.tsx:894`, `src/pages/Ocorrencias.tsx:801` (5 pontos)
- Mudança: Título em `<p>` (linha 801) → `<Link to={`/ocorrencias/${o.id}`}>` com `after:absolute after:inset-0 after:content-['']`, para a área do link cobrir a linha inteira. A linha recebe `relative hover:bg-muted/50`. Caixa de seleção, botões e menu de três pontos recebem `relative z-10` e continuam independentes. O item "Ver" do menu fica como está.
- Arquivos: `src/pages/Ocorrencias.tsx`
- Aceite: Em 1366 e 375 px, um clique em qualquer área livre da linha, ou Enter com o foco no título, leva a /ocorrencias/<id>. Clicar na caixa de seleção ou no menu não muda o endereço.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E128 — Deixar visível e confirmar a ação Finalizar conciliação

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: Finalizar e Excluir ficam escondidos nos três pontos. Finalizar executa no primeiro clique, sem perguntar. Excluir usa ícone de planilha.
- Usuário percebe: A pessoa sabe como encerrar o mês e não encerra por engano.
- Evidência: `src/pages/ConciliacaoFinanceira.tsx:281`, `src/pages/ConciliacaoFinanceira.tsx:295`, `src/pages/ConciliacaoFinanceira.tsx:310` (3 pontos)
- Mudança: Item Finalizar do menu → botão 'Finalizar' `variant="outline"` ao lado do menu. Ele chama `confirm()` de useConfirm (src/components/common/ConfirmProvider.tsx) com o título 'Finalizar [nome]?', a descrição 'Restam N pendentes e diferença de R$ X.' (stats.pendentes e stats.diferenca, com formatCurrency) e verb 'Finalizar'; só o onConfirm chama finalizeConciliacao.mutate. Excluir continua no menu, com o ícone Trash2 no lugar de FileSpreadsheet.
- Arquivos: `src/pages/ConciliacaoFinanceira.tsx`, `src/pages/__tests__/ConciliacaoFinanceira.estados.test.tsx`
- Aceite: Com uma conciliação aberta em 1366 e 375 px, Finalizar aparece sem abrir menu e Cancelar na confirmação não envia requisição.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E129 — Tornar clicáveis e nomeados os itens dos avisos

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: O item do aviso é um div sem papel nem teclado, e clicar só marca como lido. A lixeira só aparece com o mouse em cima, então não existe no celular, e nem ela nem o X têm nome. O aviso pessoal recarrega o sistema inteiro ao abrir.
- Usuário percebe: Tocar no aviso leva à entrega atrasada, e dá para apagar o aviso no celular.
- Evidência: `src/components/notifications/NotificationCenter.tsx:233`, `src/components/notifications/NotificationCenter.tsx:253`, `src/components/notifications/NotificationCenter.tsx:285`, `src/components/notifications/NotificationCenter.tsx:197`, `src/components/notifications/UserNotificationCenter.tsx:156`, `src/components/notifications/UserNotificationCenter.tsx:199`, `src/components/notifications/UserNotificationCenter.tsx:159`, `src/hooks/logistics/useSmartAlerts.tsx:33` (8 pontos)
- Mudança: Cada item vira `li` com dois irmãos: um Link que ocupa o conteúdo e marca como lido, e um botão de lixeira sempre visível em text-muted-foreground, com aria-label "Apagar aviso". Destino no NotificationCenter: exportar ROTAS_ENTIDADE de useSmartAlerts.tsx e montar `${ROTAS_ENTIDADE[entityType]}/${entityId}`; aviso do tipo nexus_tactical abre só /ocorrencias, porque o id dele não é de ocorrência; aviso sem entidade vira botão que só marca como lido. No aviso pessoal, window.location.href → Link para action_url. X com aria-label "Fechar".
- Arquivos: `src/components/notifications/NotificationCenter.tsx`, `src/components/notifications/UserNotificationCenter.tsx`, `src/hooks/logistics/useSmartAlerts.tsx`, `src/components/notifications/NotificationCenter.cobertura.test.tsx`, `src/components/notifications/UserNotificationCenter.cobertura.test.tsx`
- Aceite: Em 375 e 1366 px, Tab alcança cada aviso, Enter em um aviso de entrega leva a /entregas/<id> sem recarregar a página, e nenhum botão do painel fica sem nome acessível. `grep -c 'window.location.href' src/components/notifications/UserNotificationCenter.tsx` retorna 0 (hoje 1).
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E130 — Dar foco e nome aos controles que só funcionam com o mouse

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: O X que limpa o período é um desenho dentro de outro botão; os passos se chamam só "Concluído" ou "Atual"; as fotos e o excluir comentário só aparecem ao passar o mouse.
- Usuário percebe: Dá para limpar datas, trocar de passo e apagar foto pelo teclado e pelo celular.
- Evidência: `src/components/common/DateRangePicker.tsx:192`, `src/components/common/DateRangePicker.tsx:181`, `src/components/common/StepProgress.tsx:101`, `src/components/common/ImageUploader.tsx:76`, `src/components/common/CommentSection.tsx:126`, `src/components/common/CommentSection.tsx:149` (6 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: X do período vira botão irmão, fora do botão principal, com `aria-label="Limpar período"`, e o `id="date"` fixo sai. Passo: o indicador passa a receber o número e o título da etapa, e `aria-label={getStatusLabel()}` → `aria-label="Etapa 2: Resultados, pendente"`. Ações de foto e excluir comentário: somar `group-focus-within:opacity-100 focus-visible:opacity-100` e `[@media(pointer:coarse)]:opacity-100`. Botão de enviar comentário com `aria-label="Enviar comentário"`.
- Arquivos: `src/components/common/DateRangePicker.tsx`, `src/components/common/StepProgress.tsx`, `src/components/common/ImageUploader.tsx`, `src/components/common/CommentSection.tsx`
- Aceite: `grep -c 'id="date"' src/components/common/DateRangePicker.tsx` retorna 0 (hoje 1). Em 1366 px, só com Tab e Enter dá para limpar um período, voltar um passo, apagar uma foto e excluir um comentário, e o botão focado está sempre visível. Em 375 px com toque, os botões de foto e de comentário aparecem sem tocar antes.
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

#### E131 — Mostrar um anel de foco só, igual em tudo

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: Três regras somam anel, contorno e sombra, e há 27 linhas com anel próprio em src/components/ui. Na confirmação, Cancelar aparece com anel branco e azul ao mesmo tempo. Ao clicar com o mouse, alguns itens também ganham anel.
- Usuário percebe: Quem usa o teclado vê com clareza onde está, com o mesmo contorno em todo controle.
- Evidência: `src/index.css:257`, `src/index.css:272`, `src/index.css:274`, `src/components/ui/button.tsx:7`, `src/components/ui/dialog.tsx:193`, `src/components/ui/select.tsx:20` (6 pontos)
- Mudança: Manter o contorno das linhas 264 a 302 de src/index.css e tirar só o `box-shadow` azul da linha 274. Somar aos três seletores `input, textarea, [role="combobox"], [role="checkbox"], [role="switch"], [role="option"]`. Tirar os `focus-visible:ring-*` da regra `*` (linha 257). Em src/components/ui, apagar `focus:ring-*`, `focus-visible:ring-*`, `focus:outline-none` e `focus-visible:outline-none`. Os testes src/lib/focoNavegacao.css.test.ts e src/lib/focoTemas.css.test.ts continuam valendo.
- Arquivos: `src/index.css`, `grep -rlE "focus(-visible)?:(ring|outline)" src/components/ui`
- Aceite: `grep -rnE "focus(-visible)?:ring" src/components/ui | wc -l` retorna 0 (hoje 27). Em 1366 px, na confirmação de excluir cliente, com Tab, o botão tem contorno de 2 px e `box-shadow` igual a none.
- Impacto: M · Esforço: M · Risco: M
- Depende de: —
- Status: [ ]

### Onda 9: Responsivo, textos e formatos

#### E132 — Trocar o jargão da tela de entrada por palavras comuns

- Onda: 9 Responsivo, textos e formatos
- Tipo: Ajuste
- Problema: A tela diz "Acesso ao Hub", "Protocolo_Email", "Código_Acesso", "Resetar Hub", "AUTORIZAR_ACESSO", "Nome do Comandante" e "INJETAR_CONTA_REDE". São 15 linhas com esse jargão em um arquivo.
- Usuário percebe: Quem entra entende de primeira: E-mail, Senha, Entrar.
- Evidência: `src/pages/auth/AuthFormPanel.tsx:117`, `src/pages/auth/AuthFormPanel.tsx:127`, `src/pages/auth/AuthFormPanel.tsx:192`, `src/pages/auth/AuthFormPanel.tsx:220`, `src/pages/auth/AuthFormPanel.tsx:228`, `src/pages/auth/AuthFormPanel.tsx:279`, `src/pages/auth/AuthFormPanel.tsx:282`, `src/pages/auth/AuthFormPanel.tsx:314`, `src/pages/auth/AuthFormPanel.tsx:411` (9 pontos)
- Mudança: Acesso ao Hub vira Entrar; Ingressar na Rede vira Criar conta; Protocolo_Email e Hub_Email viram E-mail; Código_Acesso e Senha_Segurança viram Senha; Resetar Hub vira Esqueci minha senha; AUTORIZAR_ACESSO vira Entrar; SINCRONIZANDO... vira Entrando...; Protocolo_Identidade vira Nome completo; o placeholder Nome do Comandante vira Seu nome; INJETAR_CONTA_REDE vira Criar conta; INICIALIZANDO... vira Criando conta... Rótulos sem maiúsculas forçadas nem espaçamento, em text-sm font-medium. Remover os subtítulos das linhas 127-128 e o trecho "Rumo à Excelência 10/10".
- Arquivos: `src/pages/auth/AuthFormPanel.tsx`
- Aceite: grep -cE "Hub|Protocolo|AUTORIZAR|INJETAR|INICIALIZANDO|SINCRONIZANDO|Comandante|Código_Acesso|Senha_Segurança|Central de Comando|Ingressar|10/10" src/pages/auth/AuthFormPanel.tsx retorna 0 (hoje 15).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E133 — Trocar os nomes inventados por português simples em Coletas

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: Há 10 linhas com termos inventados, como "OTIF Global_Node", "Recebimento_GRID" e "ATRASO_SLA", além de "Grid" e "Insights".
- Usuário percebe: A pessoa entende os números e os botões sem perguntar a ninguém.
- Evidência: `src/pages/Coletas.tsx:555`, `src/pages/Coletas.tsx:563`, `src/pages/Coletas.tsx:647`, `src/pages/Coletas.tsx:674`, `src/pages/Coletas.tsx:722`, `src/pages/Coletas.tsx:736`, `src/pages/Coletas.tsx:745`, `src/pages/Coletas.tsx:818`, `src/pages/Coletas.tsx:1059` (9 pontos)
- Mudança: "Grid" → "Lista"; "Insights" → "Indicadores"; "OTIF Global_Node" → "Coletas conferidas"; "Coleta ➔ Recebimento_GRID" → "Da coleta ao recebimento"; "Ciclo completo de logística_REVERSE" → "Coletas concluídas"; "Performance_Nexus OTIF" → "Coletas conferidas por dia"; "Sincronização de Fluxo Global em Tempo Real" → removido; "Live_Feed" → "Ao vivo"; "Distribuição_Volume" → "Coletas por tipo"; "Inbound" → "Entrada"; "ATRASO_SLA" → "Atrasada"
- Arquivos: `src/pages/Coletas.tsx`
- Aceite: `grep -cE "Nexus|_Node|_GRID|_REVERSE|_Feed|_Volume|ATRASO_SLA|Inbound|Fluxo Global|/> (Grid|Insights)$" src/pages/Coletas.tsx` retorna 0 (hoje 12).
- Impacto: A · Esforço: P · Risco: B
- Depende de: E092
- Status: [ ]

#### E134 — Trocar os nomes inventados por português simples no formulário de coleta

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: Há 16 linhas como "Injetar Coleta_Grid", "Fornecedor_Target", "Aguardando_Node", "CANCELAR_LOG" e "INJETAR_COLETA_REDE".
- Usuário percebe: A pessoa sabe o que preencher e que está salvando uma coleta.
- Evidência: `src/components/coletas/PickupDialog.tsx:329`, `src/components/coletas/PickupDialog.tsx:339`, `src/components/coletas/PickupDialog.tsx:370`, `src/components/coletas/PickupDialog.tsx:432`, `src/components/coletas/PickupDialog.tsx:473`, `src/components/coletas/PickupDialog.tsx:475`, `src/components/coletas/PickupDialog.tsx:476`, `src/components/coletas/PickupDialog.tsx:487`, `src/components/coletas/PickupDialog.tsx:567`, `src/components/coletas/PickupDialog.tsx:597`, `src/components/coletas/PickupDialog.tsx:651`, `src/components/coletas/PickupDialog.tsx:668`, `src/components/coletas/PickupDialog.tsx:680` (13 pontos)
- Mudança: "Injetar Coleta_Grid" → "Nova coleta"; "Editar Protocolo" → "Editar coleta"; "Inbound" → "Entrada"; "Manifesto_ID" → "Número da coleta"; "Aguardando_Node" → "Aguardando Liberação"; "Solicitada_Queue" → "Solicitada"; "Em_Transito_Live" → "Em Trânsito"; "Fornecedor_Target" → "Fornecedor"; "Protocolo de Transporte" → "Tipo de transporte"; "Transportadora_Node" → "Transportadora"; "Data_SLA" → "Data limite"; "Logs_Node Observações" → "Observações"; "CANCELAR_LOG" → "Cancelar"; "INJETAR_COLETA_REDE" → "Criar coleta"; "AUTORIZAR_ATUALIZAÇÃO" → "Salvar coleta"; avisos → "Coleta criada", "Coleta atualizada" e "Não foi possível salvar a coleta", sem a frase da rede Nexus. O prefixo `[LOGÍSTICA_REVERSA]` é gravado no banco e não muda
- Arquivos: `src/components/coletas/PickupDialog.tsx`, `src/components/coletas/PickupDialog.test.tsx`, `src/components/coletas/PickupDialog.cobertura.test.tsx`, `src/components/coletas/PickupUpdatePayload.test.tsx`
- Aceite: `grep -cE "_Node|_NODE|_Grid|_Target|_Queue|_Live|_LOG|_REDE|Nexus|Manifesto_ID|Data_SLA|AUTORIZAR_|Injeção|Injetado|Protocolo|Inbound" src/components/coletas/PickupDialog.tsx` retorna 0 (hoje 16) e `npx vitest run src/components/coletas` passa.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

#### E135 — Trocar os nomes inventados por português simples em Envios, Despachos, Kanban e Box

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: "Entregues_OK", "NF_LINKED", "Fila Limpa", "Nenhum rastro binário localizado", "Kanban de Entregas 10/10", "Smart Allocate" e "Warehouse_Intelligence" não dizem o que são.
- Usuário percebe: Cada etiqueta se explica, sem precisar perguntar.
- Evidência: `src/pages/Envios.tsx:879`, `src/pages/Envios.tsx:892`, `src/pages/Despachos.tsx:475`, `src/pages/Despachos.tsx:615`, `src/pages/Despachos.tsx:619`, `src/pages/Despachos.tsx:648`, `src/pages/KanbanEntregas.tsx:657`, `src/pages/GestaoBox.tsx:253`, `src/pages/GestaoBox.tsx:289`, `src/components/shipping/ExpeditionDetailsDialog.tsx:219`, `src/components/shipping/ExpeditionDetailsDialog.tsx:259`, `src/components/shipping/ExpeditionDetailsDialog.tsx:453`, `src/components/shipping/ExpeditionDetailsDialog.tsx:547` (13 pontos)
- Mudança: Envios: "Entregues_OK" → "Entregues"; "Ocorrências_Delta" → "Ocorrências". Despachos: "Carregando Malha Logística..." → "Carregando envios"; "BOX_" → "Box "; "NF_LINKED" → "Com NF"; "NF_PENDING" → "Sem NF"; "Fila Limpa" → "Nenhum envio nesta etapa"; confirmação → "Confirmar a saída do envio <número>? Esta ação não tem volta.". Kanban: "10/10" → removido. Box: "Warehouse_Intelligence" → removido; "Smart Allocate" → "Alocar automaticamente". Janela do despacho: "EXPEDITION_HUB_ACTIVE" → removido; "Histórico_Logs" → "Histórico"; "Executar Protocolo_Fluxo" → "Próxima etapa"; "Nenhum rastro binário localizado." → "Nenhuma movimentação ainda."; "no sistema Nexus" → "no sistema"
- Arquivos: `src/components/shipping/ExpeditionDetailsDialog.tsx`, `src/pages/Despachos.tsx`, `src/pages/Envios.tsx`, `src/pages/GestaoBox.tsx`, `src/pages/KanbanEntregas.tsx`, `src/pages/Despachos.test.tsx`
- Aceite: `grep -cE "de Elite|Last_Mile|SMART EXPEDITION|Entregues_OK|Ocorrências_Delta|Live_Nexus|[Mm]alha|BOX_$|NF_LINKED|NF_PENDING|Fila Limpa|10/10|Smart Allocate|Warehouse_|EXPEDITION_HUB|Histórico_Logs|Protocolo_Fluxo|rastro binário|AUTORIZAR DESPACHO|Nexus" src/components/shipping/ExpeditionDetailsDialog.tsx src/pages/Despachos.tsx src/pages/Envios.tsx src/pages/GestaoBox.tsx src/pages/KanbanEntregas.tsx` retorna 0 nos 5 (hoje 5, 8, 5, 2 e 1) e `npx vitest run src/pages/Despachos.test.tsx` passa.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E080, E093
- Status: [ ]

#### E136 — Escrever o atraso do jeito que se fala no Painel SLA

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: O aviso na tela diz 'ATRASADA' e, embaixo, '-72h restantes', com número negativo. A lista do Painel SLA mostra 'Atraso 72h' e, no atraso de minutos, 'Atraso 0h'. A notificação gravada repete o emoji de sirene e 'Faltam Nh para o prazo'.
- Usuário percebe: A pessoa lê 'Atrasada há 3 dias' e entende o atraso na hora, no aviso e na lista.
- Evidência: `src/hooks/logistics/useSLAAlerts.tsx:111`, `src/hooks/logistics/useSLAAlerts.tsx:116`, `src/hooks/logistics/useSLAAlerts.tsx:146`, `src/hooks/logistics/useSLAAlerts.tsx:148`, `src/pages/PainelSLA.tsx:495`, `src/pages/PainelSLA.tsx:503` (6 pontos)
- Mudança: Criar `textoPrazo(horas: number, atrasado: boolean)` em src/lib/textoPrazo.ts, usando o valor absoluto das horas: atraso menor que 1 h → 'Atrasada há menos de 1 hora'; até 47 h → 'Atrasada há N horas'; a partir de 48 h → 'Atrasada há N dias'; no prazo → 'Falta menos de 1 hora', 'Faltam N horas' ou 'Faltam N dias', com o mesmo corte e singular quando N é 1. Usar na descrição do aviso (148), na mensagem da notificação (113 a 117) e na lista, onde a frase substitui o par 'Atraso' ou 'Restam' + 'Nh' (495 e 503). Os emojis das linhas 111, 112 e 146 saem. Regra de quando avisar não muda.
- Arquivos: `src/lib/textoPrazo.ts`, `src/hooks/logistics/useSLAAlerts.tsx`, `src/pages/PainelSLA.tsx`, `src/lib/textoPrazo.test.ts`
- Aceite: Em src/lib/textoPrazo.test.ts, textoPrazo(-72, true) devolve 'Atrasada há 3 dias' e textoPrazo(0, true) devolve 'Atrasada há menos de 1 hora'. `grep -cE '🚨|h restantes|horas_restantes\}h' src/hooks/logistics/useSLAAlerts.tsx` retorna 0 (hoje 4) e `grep -c 'horasRestantes)}h' src/pages/PainelSLA.tsx` retorna 0 (hoje 1).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E137 — Reescrever os textos do rastreamento da entrega em português simples

- Onda: 9 Responsivo, textos e formatos
- Tipo: Ajuste
- Problema: Há 16 linhas na tela e 4 no cartão de previsão com nomes inventados, como "Partilha Segura", "Compartilhar_Grid", "Re-Sync", "Previsão_SLA" e "AGUARDANDO_API". Também há texto sem acento.
- Usuário percebe: A pessoa reconhece na hora ações comuns como compartilhar, atualizar e ver o histórico.
- Evidência: `src/pages/RastreamentoRealTime.tsx:375`, `src/pages/RastreamentoRealTime.tsx:382`, `src/pages/RastreamentoRealTime.tsx:385`, `src/pages/RastreamentoRealTime.tsx:415`, `src/pages/RastreamentoRealTime.tsx:426`, `src/pages/RastreamentoRealTime.tsx:444`, `src/pages/RastreamentoRealTime.tsx:463`, `src/pages/RastreamentoRealTime.tsx:533`, `src/pages/RastreamentoRealTime.tsx:539`, `src/pages/RastreamentoRealTime.tsx:560`, `src/pages/RastreamentoRealTime.tsx:625`, `src/pages/RastreamentoRealTime.tsx:694`, `src/pages/RastreamentoRealTime.tsx:707`, `src/pages/RastreamentoRealTime.tsx:722`, `src/pages/RastreamentoRealTime.tsx:735`, `src/components/logistics/TrackingPredictiveInsights.tsx:71`, `src/components/logistics/TrackingPredictiveInsights.tsx:82`, `src/pages/RastreamentoRealTime.tsx:278`, `src/pages/RastreamentoRealTime.tsx:666` (19 pontos)
- Mudança: "Partilha Segura" → "Compartilhar"; "Compartilhar_Grid" → "Compartilhar rastreamento"; "Link Nexus copiado!" → "Link copiado"; "Re-Sync" → "Atualizar"; "Mapa_Live" → "Mapa"; "Logs Detalhados" → "Histórico"; "Previsão_SLA" → "Previsão"; "NF Remessa_Grid" → "NF de remessa"; "Valor do Frete_Finance" → "Valor do frete"; "Código de Tracking Ext" → "Código de rastreamento"; "AGUARDANDO_API" → "Ainda sem código"; "Nexus Core" → "Sistema"; "Sincronizando Rede Nexus..." → "Carregando rastreamento"; "Centro de Distribuição_CD" → "Centro de distribuição"; "Nenhum log de micro-evento encontrado_NODE" → "Nenhuma movimentação ainda"; frase da linha 385 → "Envie o link para quem precisa acompanhar."; no cartão, "IA Predictive Insights" → "Previsão de atraso", "Probabilidade de Atraso_SLA" → "Chance de atraso", "Deltas Estimados" → "Atraso estimado", "Ações Recomendadas_Nexus" → "O que fazer". Acentos corrigidos nos textos das duas peças. As linhas 791, 817 e 832 já saem na E073.
- Arquivos: `src/components/logistics/TrackingPredictiveInsights.tsx`, `src/pages/RastreamentoRealTime.tsx`
- Aceite: `grep -cE 'Nexus|_Grid|_Live|_SLA|_Finance|_API|Re-Sync|Partilha|_CD|_NODE' src/pages/RastreamentoRealTime.tsx` retorna 0 (hoje 16; 13 depois da E073) e `grep -cE 'Nexus|_SLA|Deltas|Insights<|IA Predictive' src/components/logistics/TrackingPredictiveInsights.tsx` retorna 0 (hoje 4).
- Impacto: A · Esforço: P · Risco: B
- Depende de: E073
- Status: [ ]

#### E138 — Usar palavras comuns na situação e nos números de Transportadoras

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: A situação aparece como 'ACTIVE_NODE' ou 'OFFLINE' e os indicadores são 'Ativas_Grid' e 'Movimentação Total_Node'; o nome da pessoa de contato vem com ícone de telefone.
- Usuário percebe: A pessoa vê na lista se a transportadora está homologada e pode ser usada.
- Evidência: `src/pages/Transportadoras.tsx:958`, `src/pages/Transportadoras.tsx:697`, `src/pages/Transportadoras.tsx:710`, `src/pages/Transportadoras.tsx:723`, `src/pages/Transportadoras.tsx:773`, `src/pages/Transportadoras.tsx:883` (6 pontos)
- Mudança: 'ACTIVE_NODE' → 'Homologada' e 'OFFLINE' → 'Não homologada'; 'Total Parceiros' → 'Total'; 'Ativas_Grid' → 'Homologadas'; 'Movimentação Total_Node' → 'Entregas'; 'Score' → 'Nota'; ícone Phone → User na linha do nome de contato (883). Atualizar as buscas por esses textos em Transportadoras.lista.cobertura.test.tsx.
- Arquivos: `src/pages/Transportadoras.tsx`, `src/pages/Transportadoras.lista.cobertura.test.tsx`
- Aceite: `grep -cE 'ACTIVE_NODE|OFFLINE|_Grid|_Node|Total Parceiros' src/pages/Transportadoras.tsx` retorna 0 (hoje 4) e `npx vitest run src/pages/Transportadoras.lista.cobertura.test.tsx` passa.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E139 — Acentuar todos os textos de Faturas das Transportadoras

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Os textos estão sem acento: 'Conferencia', 'Diferenca', 'Emissao', 'Nao foi possivel', 'Vencida ha 1d'. São 26 linhas na tela e 7 no texto do e-mail de contestação aberto para a transportadora.
- Usuário percebe: A tela passa confiança e o texto lido pela transportadora sai correto.
- Evidência: `src/pages/FaturasTransportadora.tsx:777`, `src/pages/FaturasTransportadora.tsx:686`, `src/pages/FaturasTransportadora.tsx:726`, `src/pages/FaturasTransportadora.tsx:918`, `src/pages/FaturasTransportadora.tsx:1349`, `src/lib/faturas/fatura.ts:34`, `src/lib/faturas/fatura.ts:287`, `src/lib/faturas/fatura.ts:304`, `src/lib/faturas/fatura.ts:306`, `src/lib/faturas/fatura.ts:308` (10 pontos)
- Mudança: Texto sem acento → português correto nos dois arquivos: Conferência, contestação, Diferença, Emissão, Número, Série, Situação, Ações, Observações, importação, cotação, inválido, 'Não foi possível'. No e-mail, também 'revisão', 'até', 'úteis', 'tolerância' e 'Setor de logística'. 'Vencida ha 1d' → 'Vencida há 1 dia', com plural a partir de 2. 'CT-e(s)' → 'CT-e' quando é 1 e 'CT-es' quando são mais. Nomes de campo, id e valor de status gravado (em_conferencia) não mudam. Os textos esperados em fatura.test.ts acompanham.
- Arquivos: `src/pages/FaturasTransportadora.tsx`, `src/lib/faturas/fatura.ts`, `src/lib/faturas/fatura.test.ts`
- Aceite: grep -cE 'Nao |Diferenca|Emissao|Situacao|Acoes|Observacoes|Contestacao de|>Numero<|>Serie<|digitavel<|Conferencia de|Vencida ha|sem cotacao|sem identificacao|Cabecalho|importacao dos|Aplicar conferencia|a contestacao' src/pages/FaturasTransportadora.tsx retorna 0 (hoje 26); grep -cE 'Em conferencia|sem cotacao|Diferenca total|Contestacao da|em conferencia ate|apresenta diferenca' src/lib/faturas/fatura.ts retorna 0 (hoje 7); npx vitest run src/lib/faturas passa
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E140 — Unificar o nome das telas com o nome do menu

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: Oito telas têm título diferente do menu: Identity Nexus é Usuários, Cyber Security é Segurança, Event Gate é Webhooks, Quality Gate é Portão de Qualidade.
- Usuário percebe: A pessoa clica em Usuários no menu e a tela que abre se chama Usuários.
- Evidência: `src/lib/routes.ts:106`, `src/lib/routes.ts:118`, `src/pages/GerenciamentoUsuarios.tsx:271`, `src/pages/Seguranca.tsx:59`, `src/pages/GestaoWebhooks.tsx:20`, `src/components/admin/TelemetriaCabecalho.tsx:50`, `src/pages/APIDocumentation.tsx:211`, `src/pages/RateLimitDashboard.tsx:9`, `src/pages/admin/QualityGate.tsx:111`, `src/pages/MapaSite.tsx:73` (10 pontos)
- Mudança: Identity Nexus → Usuários; Cyber Security → Segurança; Event Gate → Webhooks; Telemetria Nexus → Telemetria; API Documentation → Documentação da API; Rate Limiting Dashboard → Limite de Requisições; Quality Gate → Portão de Qualidade; Mapa do sistema → Mapa do Site
- Arquivos: `src/pages/GerenciamentoUsuarios.tsx`, `src/pages/Seguranca.tsx`, `src/pages/GestaoWebhooks.tsx`, `src/components/admin/TelemetriaCabecalho.tsx`, `src/pages/APIDocumentation.tsx`, `src/pages/RateLimitDashboard.tsx`, `src/pages/admin/QualityGate.tsx`, `src/pages/MapaSite.tsx`, `src/components/admin/TelemetriaCabecalho.test.tsx`
- Aceite: `grep -rnE 'Identity Nexus|Cyber Security|Event Gate|Telemetria Nexus|API Documentation|Rate Limiting Dashboard|>Quality Gate<|Mapa do sistema' src/pages src/components --include=*.tsx --exclude=*.test.tsx | wc -l` retorna 0 (hoje 8) e `npx vitest run src/components/admin/TelemetriaCabecalho.test.tsx` passa.
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E141 — Trocar os nomes inventados por português simples na janela da coleta

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: Há 24 linhas nos dois arquivos, como "SYNC_NODE_ACTIVE", "Hash_ID", "Custos_Fin", "Agendar_Fluxo" e, na conferência, "MODO_CONFERÊNCIA_CEGA". O manifesto em PDF, que vai para fora, sai como "MANIFESTO DE COLETA NEXUS".
- Usuário percebe: A equipe entende a tela da coleta, e a transportadora recebe um manifesto com nome comum.
- Evidência: `src/components/coletas/PickupDetailsDialog.tsx:294`, `src/components/coletas/PickupDetailsDialog.tsx:353`, `src/components/coletas/PickupDetailsDialog.tsx:390`, `src/components/coletas/PickupDetailsDialog.tsx:398`, `src/components/coletas/PickupDetailsDialog.tsx:440`, `src/components/coletas/PickupDetailsDialog.tsx:480`, `src/components/coletas/PickupDetailsDialog.tsx:486`, `src/components/coletas/PickupDetailsDialog.tsx:507`, `src/components/coletas/PickupDetailsDialog.tsx:546`, `src/components/coletas/PickupDetailsDialog.tsx:687`, `src/components/coletas/PickupDetailsDialog.tsx:712`, `src/components/coletas/PickupDetailsDialog.tsx:721`, `src/components/coletas/PickupDetailsDialog.tsx:869`, `src/components/coletas/PickupDetailsDialog.tsx:966`, `src/components/coletas/PickupConference.tsx:151`, `src/components/coletas/PickupConference.tsx:276`, `src/components/coletas/PickupConference.tsx:356`, `src/components/coletas/PickupConference.tsx:389`, `src/components/coletas/PickupDetailsDialog.tsx:406`, `src/components/coletas/PickupDetailsDialog.tsx:749`, `src/components/coletas/PickupDetailsDialog.tsx:919`, `src/components/coletas/PickupConference.tsx:152`, `src/components/coletas/PickupConference.tsx:192`, `src/components/coletas/PickupConference.tsx:248` (24 pontos)
- Mudança: Janela: "LALAMOVE_ACTIVE" → "Lalamove"; "SYNC_NODE_ACTIVE", "TRACKING_LIVE" e "Hash_ID" → removidos; "Custos_Fin" → "Custos"; "Timeline" → "Histórico"; "Origem_Node" → "Fornecedor"; "Transporte_Grid" → "Transporte"; "GED_Nexus Documentos" → "Documentos"; "Gerar Manifesto_PDF" → "Gerar manifesto em PDF"; "Agendar_Fluxo" → "Agendar coleta"; botão "Abrir Conferência Blindada" → "Conferir coleta"; "Ações de Protocolo" → "Próximo passo"; "Gestão Financeira_Node" → "Custos da coleta"; "Injeção de Rede" → "Registro criado"; "Sequência de histórico não encontrada_NODE" → "Nenhuma movimentação ainda". PDF: "MANIFESTO DE COLETA NEXUS" → "MANIFESTO DE COLETA"; rodapé "Protocolo Digital Nexus Logistics" → removido. Conferência: "Divergência Detectada_NODE" → "Divergência encontrada"; "Conferência Blindada OK" → "Conferência concluída"; "MODO_CONFERÊNCIA_CEGA" → "Conferência sem ver o esperado"; "Falha de Protocolo_GRID" → "Diferença encontrada"; "FINALIZAR_CONFERÊNCIA_BLINDADA" → "Concluir conferência"; "Pular para Entrada Manual Blindada" → "Digitar manualmente"; "A conferência blindada" no aviso da câmera → "A conferência". O comentário da linha 102 acompanha
- Arquivos: `src/components/coletas/PickupDetailsDialog.tsx`, `src/components/coletas/PickupConference.tsx`, `src/components/coletas/PickupDetailsDialog.abas.test.tsx`, `src/components/coletas/PickupDetailsDialog.cobertura.test.tsx`, `src/components/coletas/PickupDetailsDialog.custo.test.tsx`, `src/components/coletas/PickupCustoReal.test.tsx`, `src/components/coletas/PickupUpdatePayload.test.tsx`
- Aceite: `grep -cE "_NODE|_Node|_GRID|_Grid|_ACTIVE|_LIVE|_Fin\b|_Fluxo|Hash_ID|_PDF|NEXUS|Nexus|_CEGA|[Bb]lindada|BLINDADA|Injeção" src/components/coletas/PickupDetailsDialog.tsx src/components/coletas/PickupConference.tsx` retorna 0 nos dois (hoje 17 e 7) e `npx vitest run src/components/coletas` passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: —
- Status: [ ]

#### E142 — Trocar o vocabulário 'Nexus Blast' na Cotação multicanal

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: O botão que dispara os pedidos chama-se 'Iniciar Nexus Blast', as etapas são 'Mapear Trecho' e 'Nexus Blast' e a prioridade é 'Estratégia Nexus (Priorização)' com 'Perf: 10%'. São 16 linhas em dois arquivos.
- Usuário percebe: A pessoa sabe que aquele botão envia pedido de preço de verdade para as transportadoras.
- Evidência: `src/pages/CotacaoMultiCanal.tsx:1507`, `src/pages/CotacaoMultiCanal.tsx:1482`, `src/pages/CotacaoMultiCanal.tsx:1439`, `src/pages/CotacaoMultiCanal.tsx:1474`, `src/pages/CotacaoMultiCanal.tsx:1511`, `src/pages/CotacaoMultiCanal.tsx:1891`, `src/pages/CotacaoMultiCanal.tsx:167`, `src/pages/CotacaoMultiCanal.tsx:171`, `src/pages/CotacaoMultiCanal.tsx:175`, `src/pages/CotacaoMultiCanal.tsx:981`, `src/pages/CotacaoMultiCanal.tsx:1035`, `src/pages/CotacaoMultiCanal.tsx:1525`, `src/pages/CotacaoMultiCanal.tsx:1558`, `src/pages/CotacaoMultiCanal.tsx:2020`, `src/components/freight/NexusCoverageMap.tsx:74`, `src/components/freight/NexusCoverageMap.tsx:194` (16 pontos)
- Mudança: 'Iniciar Nexus Blast' → 'Pedir cotação a todas (N)', com N = carriers.length; 'Iniciando Nexus Blast: Cotação Automatizada em Massa' → 'Enviando os pedidos de cotação'; 'O Nexus Blast enviará' → 'O sistema enviará'; nos demais avisos e no andamento, 'Nexus Blast' → 'Pedido de cotação'; etapas → 'Trecho', 'Pedidos', 'Respostas' e 'Escolha'; 'Estratégia Nexus (Priorização)' → 'Prioridade'; 'Perf' → 'Desempenho'; a frase 'Equilíbrio sugerido pelo Nexus' sai; no mapa, 'Nexus Intelligence: Mapa de Cobertura (Praças)' → 'Mapa de cobertura' em text-titulo-cartao e 'O Nexus utiliza' → 'O sistema usa'. Não mexer nas linhas 918, 944 e 961, que são gravadas no banco. O nome do botão no README dos testes acompanha.
- Arquivos: `src/pages/CotacaoMultiCanal.tsx`, `src/components/freight/NexusCoverageMap.tsx`, `tests/e2e/README.md`
- Aceite: grep -nE 'Nexus|Perf: ' src/pages/CotacaoMultiCanal.tsx src/components/freight/NexusCoverageMap.tsx | grep -vE '//|/\*|import |NexusCoverageMap( |\()|handleNexusBlast|[nN]exusStrategy|"Nexus Blast: |Nexus_Blast_Enabled' não devolve nada (hoje 16 linhas).
- Impacto: A · Esforço: P · Risco: B
- Depende de: E037, E045
- Status: [ ]

#### E143 — Tratar mês anterior sem custo na variação de Custos Logísticos

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Sem custo no mês anterior, a conta divide por 1 e mostra +3908700.0%. Quando a variação é zero, aparece +0.0% em vermelho com seta de alta.
- Usuário percebe: A comparação com o mês anterior passa a ser um número em que dá para confiar.
- Evidência: `src/pages/CustosDashboard.tsx:231`, `src/pages/CustosDashboard.tsx:302`, `src/pages/CustosDashboard.tsx:314` (3 pontos)
- Mudança: O cálculo devolve null quando não há mês anterior ou o custo dele é 0 (sai o `|| 1` da linha 231). null → '—' com 'Sem mês anterior' em text-xs text-muted-foreground, sem seta. Variação zero → '0,0%' em text-foreground, sem seta. Queda → text-success e alta → text-destructive, com seta. variation.toFixed(1) → formatPercent de src/lib/formatters.ts, com '+' na alta.
- Arquivos: `src/pages/CustosDashboard.tsx`
- Aceite: Em 1366 px, com custo neste mês e nenhum no anterior, o cartão mostra '—' e 'Sem mês anterior', sem percentual. Com dois meses iguais, mostra '0,0%' sem seta. `grep -c 'variation.toFixed' src/pages/CustosDashboard.tsx` retorna 0 (hoje 1).
- Impacto: A · Esforço: P · Risco: B
- Depende de: E097
- Status: [ ]

#### E144 — Trocar o vocabulário de máquina nos componentes comuns

- Onda: 9 Responsivo, textos e formatos
- Tipo: Ajuste
- Problema: Peças usadas em todo o app têm 15 linhas com texto de máquina ou sem acento, como "Enterprise On", "Template_NODE", "Registros_Sync OK", "AUTORIZAR_INJEÇÃO_DE_5_ITENS" e "Recuperação de Falha Crítica".
- Usuário percebe: A pessoa entende o que aconteceu e o que o botão faz.
- Evidência: `src/components/common/RealtimeStatus.tsx:45`, `src/components/common/RealtimeStatus.tsx:47`, `src/components/common/CSVImporter.tsx:229`, `src/components/common/CSVImporter.tsx:240`, `src/components/common/CSVImporter.tsx:260`, `src/components/common/CSVImporter.tsx:303`, `src/components/common/CSVImporter.tsx:351`, `src/components/common/ErrorBoundary.tsx:136`, `src/components/common/ConfirmProvider.tsx:101`, `src/components/common/ErrorState.tsx:130`, `src/components/common/RealtimeStatus.tsx:25`, `src/components/common/ErrorBoundary.tsx:174`, `src/components/common/ErrorState.tsx:135` (13 pontos)
- Mudança: RealtimeStatus: "Enterprise On" → "Conectado"; "Sincronização 10/10 ativa" → "Dados atualizados em tempo real"; os três avisos → "Verificando o sistema…", "Verificação concluída" e "A verificação falhou. Tente de novo em alguns minutos.". CSVImporter: "Template_NODE" → "Baixar modelo"; "Protocolo_Importação Nexus" → "Como preparar o arquivo"; "Sincronizando Buffer_Node" → "Lendo o arquivo"; "Registros_Sync OK" → "Arquivo pronto para importar"; "AUTORIZAR_INJEÇÃO_DE_5_ITENS" → "Importar 5 registros", com singular quando é 1. ErrorBoundary: "Recuperação de Falha Crítica" → "Esta tela não abriu"; "Codigo do erro" → "Código do erro". ConfirmProvider: "⚠️ Ação Crítica" → "Confirmar ação". ErrorState: "Nao foi possivel carregar esta area" → "Não foi possível carregar esta área"; "A conexao com o servidor" → "A conexão com o servidor". Ajustar os testes de ErrorBoundary, ErrorState e RotasDoRegistro.
- Arquivos: `src/components/common/RealtimeStatus.tsx`, `src/components/common/CSVImporter.tsx`, `src/components/common/ErrorBoundary.tsx`, `src/components/common/ConfirmProvider.tsx`, `src/components/common/ErrorState.tsx`, `src/components/common/ErrorBoundary.test.tsx`, `src/components/common/ErrorBoundary.cobertura.test.tsx`, `src/components/common/ErrorState.test.tsx`, `src/components/common/RotasDoRegistro.erro.test.tsx`
- Aceite: `grep -rnE '_NODE|_Importação|Buffer_Node|_Sync|INJEÇÃO|"Enterprise On"|10/10|protocolo Nexus|Auditoria Nexus|Protocolo de auto|Recuperação de Falha|Ação Crítica|Nao foi possivel|A conexao com|>Codigo do erro' src/components/common --include=*.tsx --exclude=*.test.tsx | wc -l` retorna 0 (hoje 15) e `npx vitest run src/components/common` passa.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

#### E145 — Garantir letra de 16 px nos campos e 44 px nos itens de menu em tela de toque

- Onda: 9 Responsivo, textos e formatos
- Tipo: Ajuste
- Problema: No toque, campo de texto com letra menor que 16 px faz o iPhone dar zoom, e o item de menu tem menos de 44 px de altura.
- Usuário percebe: No celular a tela não pula ao digitar e o item do menu é fácil de acertar com o dedo.
- Evidência: `src/index.css:455`, `src/index.css:456`, `src/components/ui/textarea.tsx:11`, `src/components/ui/dropdown-menu.tsx:82` (4 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: No bloco `pointer: coarse` de src/index.css: `input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), select, textarea, [role=combobox]` com `font-size: max(16px, 1rem)`, e `[role=menuitem], [role=option]` com `min-height: 44px`.
- Arquivos: `src/index.css`
- Aceite: Em 375 px com toque, todo campo de texto visível em /ocorrencias tem letra de 16 px ou mais e cada item de menu aberto tem 44 px de altura ou mais.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E059
- Status: [ ]

#### E146 — Alinhar os números e usar vírgula nas tabelas do Dossiê

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: As seis colunas de número ficam à esquerda: o text-right está num trecho interno que não ocupa a célula. Percentuais saem com ponto: 23.5%.
- Usuário percebe: A tabela pode ser usada na negociação e comparada sem esforço.
- Evidência: `src/pages/DossieRenegociacao.tsx:23`, `src/pages/DossieRenegociacao.tsx:114`, `src/pages/DossieRenegociacao.tsx:123`, `src/pages/DossieRenegociacao.tsx:133`, `src/pages/DossieRenegociacao.tsx:165`, `src/pages/DossieRenegociacao.tsx:301` (6 pontos)
- Mudança: Nas seis colunas de número, `<span className="text-right tabular-nums">` → propriedade `className: 'text-right tabular-nums'` da coluna, que o ResponsiveTable aplica na célula. toFixed(1) nas linhas 23 e 301 → formatPercent de src/lib/formatters.ts, mantendo '—' quando o valor é nulo. Título da coluna 'Prazo' → 'Prazo cumprido'. No teste, '50.0%' → '50,0%'.
- Arquivos: `src/pages/DossieRenegociacao.tsx`, `src/pages/__tests__/DossieRenegociacao.test.tsx`
- Aceite: Em 1366 px os valores de cada coluna de número têm a mesma borda direita do título. `grep -c 'toFixed' src/pages/DossieRenegociacao.tsx` retorna 0 (hoje 2) e `npx vitest run src/pages/__tests__/DossieRenegociacao.test.tsx` passa.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E066
- Status: [ ]

#### E147 — Escrever os status em português e separar as cores no gráfico de Relatórios

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: A rosca mostra 'aguardando_liberacao', 'conferencia_ok' e 'chegou_expedicao', e cinco das seis fatias são do mesmo roxo. Só os 6 primeiros status entram, sem avisar, e o percentual é calculado só sobre eles.
- Usuário percebe: A pessoa entende em que etapa os envios estão.
- Evidência: `src/pages/Relatorios.tsx:195`, `src/pages/Relatorios.tsx:214`, `src/pages/Relatorios.tsx:216`, `src/pages/Relatorios.tsx:219`, `src/pages/Relatorios.tsx:600` (5 pontos)
- Mudança: código cru → getStatusLabel de src/components/common/statusHelpers.ts, já com todos os nomes desde a E065; rosca → barras horizontais ordenadas da maior para a menor, com as 5 maiores e 'Outros', todas em chart-2, nome em text-foreground e percentual sobre o total; clique na barra continua abrindo o detalhe, menos em 'Outros'
- Arquivos: `src/pages/Relatorios.tsx`
- Aceite: Em 1366 e 375 px, nenhum texto do gráfico tem '_' e nenhum rótulo aparece cortado. `grep -c 'statusLabels' src/pages/Relatorios.tsx` retorna 0 (hoje 2).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E065
- Status: [ ]

#### E148 — Formatar data, dinheiro e tamanho em um lugar só

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: Já existem `formatDate`, `formatCurrency` e `formatFileSize`, mas 5 formatadores de data, 1 de moeda e 12 de tamanho foram refeitos em telas. Há ainda 24 linhas com `toLocaleString()` sem idioma ou com `R$` colado no número, 4 delas do tipo `R$${x.toFixed(0)}`.
- Usuário percebe: O mesmo valor aparece igual em toda tela: 23/12/2026 e R$ 1.234,56.
- Evidência: `src/lib/formatters.ts:30`, `src/lib/formatters.ts:56`, `src/lib/formatters.ts:261`, `src/components/freight/SmartCarrierSelector.tsx:112`, `src/components/freight/QuickQuoteWidget.tsx:128`, `src/pages/CustosDashboard.tsx:364`, `src/pages/DashboardExecutivo.tsx:728`, `src/pages/Lixeira.tsx:26`, `src/pages/IntegracoesTransportadoras.tsx:74`, `src/features/db-observability/components/WalHealthCard.tsx:15`, `src/pages/Ranking.tsx:247`, `src/components/ui/animated-number.tsx:23`, `src/pages/MapaRotas.tsx:510`, `src/pages/ImportacaoMassa.tsx:664` (14 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: Trocar as cópias por `formatDate`, `formatDateTime`, `formatCurrency` e `formatFileSize`. `toLocaleString()` em número → `formatNumber`; em data (MapaRotas:510 e ImportacaoMassa:664) → `formatDateTime`. Usar `formatCurrencyCurto`, criado na E063, nos eixos de gráfico que ainda montam o valor à mão, e `formatCurrency` em QuickQuoteWidget:128.
- Arquivos: `src/lib/formatters.ts`, `src/lib/formatters.test.ts`, `src/components/ui/animated-number.tsx`, `grep -rlE "(function|const) (formatBytes|fmtBytes|formatarData|formatCurrency)\b" src --include=*.tsx`, `grep -rlE 'toLocaleString\(\)|R\$\$?\{[^}]*toFixed' src --include=*.tsx --exclude=*.test.tsx`
- Aceite: `grep -rnE "(function|const) (formatBytes|fmtBytes|formatarData|formatCurrency)\b" src --include=*.tsx | wc -l` retorna 0 (hoje 18) e `grep -rnE 'toLocaleString\(\)|R\$\$?\{[^}]*toFixed' src --include=*.tsx --exclude=*.test.tsx | wc -l` retorna 0 (hoje 24).
- Impacto: M · Esforço: M · Risco: B
- Depende de: E063
- Status: [ ]

### Onda 10: Blindagem

#### E149 — Barrar cor, tamanho e canto fora do padrão antes de publicar

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: Nada impede que uma tela nova traga de volta cor fixa, letra 900 ou canto feito à mão. Somar isso à regra `no-restricted-syntax` do lint apagaria as que existem: o bloco da linha 136 já anula o da linha 106.
- Usuário percebe: As telas continuam com a mesma aparência à medida que o sistema cresce.
- Evidência: `eslint.config.js:106`, `eslint.config.js:136`, `package.json:34`, `scripts/ci/typecheck-ratchet.mjs:1` (4 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: Criar `scripts/ci/check-design-tokens.mjs` com lista de exceções em JSON, no modelo de typecheck-ratchet: conta cor fixa, branco e preto, `font-black`, `italic`, `tracking-*`, `rounded-[`, `z-[`, `shadow-[`, `text-2xl` a `text-9xl`, `text-[Npx]` e classe inexistente, e falha se subir. Comando `npm run validate:design-tokens` e um teste vitest que o chama, sem mexer em workflow.
- Arquivos: `scripts/ci/check-design-tokens.mjs`, `scripts/ci/design-tokens-baseline.json`, `package.json`, `tests/contracts/design-tokens.spec.ts`
- Aceite: `grep -c 'validate:design-tokens' package.json` retorna 1 (hoje 0). `npm run validate:design-tokens` termina com 0; ao somar `text-red-500` num arquivo de src, termina com 1 e mostra arquivo e linha.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E035, E041, E046, E047, E049, E051
- Status: [ ]

#### E150 — Criar uma página de referência com os componentes e seus estados

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: Não há lugar que mostre botão, campo, cartão, tabela e avisos em todos os estados; cada mudança de base precisa ser conferida em 78 telas.
- Usuário percebe: Erros de aparência são corrigidos antes de chegar às telas de trabalho.
- Evidência: `src/lib/rotasComElemento.ts:214`, `src/lib/routes.ts:117`, `src/components/layout/menuSections.ts:220`, `src/components/ui/button.tsx:31`, `src/components/common/EmptyState.tsx:34`, `src/components/common/ErrorState.tsx:112` (6 pontos). NÃO VERIFICADO VISUALMENTE
- Mudança: Criar `src/pages/admin/GuiaVisual.tsx` na rota `/admin/guia-visual`, com `requiresAdmin: true` em src/lib/routes.ts, `tipo: "admin"` e importação com lazy em src/lib/rotasComElemento.ts e item 'Guia visual' em adminItems de menuSections.ts. Mostra cores, tamanhos de texto e Button, Input, Select, Textarea, Card, Badge, tabela, EmptyState e ErrorState em repouso, desligado, ocupado e com erro, em uma coluna no tema ativo. O outro tema se confere pelo comando 'Alternar Tema' da busca geral. Usa as peças reais, sem cópia de estilo.
- Arquivos: `src/pages/admin/GuiaVisual.tsx`, `src/lib/routes.ts`, `src/lib/rotasComElemento.ts`, `src/components/layout/menuSections.ts`
- Aceite: `/admin/guia-visual` abre para administrador e, em 375, 1366 e 1920 px, nos dois temas, `document.documentElement.scrollWidth` é igual a `innerWidth`. `grep -c 'guia-visual' src/lib/routes.ts` retorna 1 (hoje 0) e `npx vitest run src/lib/routes.test.ts src/lib/rotasComElemento.test.ts src/components/layout/menuSections.test.ts` passa.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E037, E058, E059, E061, E062, E064, E119
- Status: [ ]

## Backlog além das 150

219 títulos. São achados com evidência, de impacto médio ou baixo.

**Quebras de design** (19)

- Acabar com a coluna preta ao lado da saúde do sistema
- Mostrar inteiro o texto do cartão no Kanban de Entregas
- Consertar o botão Escanear cortado em Envios
- Tirar a rolagem lateral do topo de Envios e Gestão de Box no celular
- Corrigir o botão Fechar gigante na janela do box no celular
- Fazer as janelas de etiqueta e de frete caberem no celular
- Corrigir título e subtítulo que saem da tela no celular em Logística Reversa e Rastreamento de Motorista
- Corrigir a contagem de registros quando há filtro de situação na Central de Rastreamento
- Encaixar os filtros da lista de eventos de Mapa de Rotas
- Trocar os cartões brancos da aba Automação em Configuração de frete
- Corrigir a edição de regra que abre em branco em Automação de Regras
- Tirar as chaves de SMS e Slack que não ligam em Configurações
- Empilhar endereço e descrição na Documentação da API no celular
- Mostrar o nome das 12 abas de Segurança no celular
- Conter as abas de Telemetria e Webhooks no celular
- Mostrar o botão Excluir das decisões sem depender do mouse
- Tirar a linha de cima dos ícones do histórico
- Colorir a faixa e os selos de situação do rastreio público
- Mostrar o nome do sistema no topo do menu

**Fundação** (1)

- Alinhar a tela de abertura, a cor do navegador e o anel do menu ao azul do sistema

**Fontes e proporções globais** (3)

- Tirar a margem dobrada de Fornecedores e Clientes
- Diminuir a altura gasta entre o cabeçalho e o título
- Declarar só os pesos de letra que o padrão usa

**Componentes base** (7)

- Tirar o recuo dobrado da janela de detalhe
- Deixar as abas rolarem dentro da própria faixa no celular
- Mostrar o tamanho da página no seletor da lista
- Tirar a caixa azul em volta dos botões do cabeçalho
- Deixar o cartão com três versões e sem reagir ao mouse quando não abre nada
- Avisar que o botão está ocupado e tirar o efeito de onda
- Deixar os dias do calendário quadrados e do tamanho da célula

**Telas das tarefas frequentes** (24)

- Mostrar a barra de personalização só durante a edição e com palavras comuns
- Encolher o bloco de pontos no início e falar português comum
- Reduzir os 13 comandos do mapa do início e tirar o que não funciona
- Dar rótulo aos campos e texto ao botão da cotação rápida
- Destacar a ação principal e adiantar a prévia na Exportação
- Mostrar os documentos já anexados na janela da coleta
- Encurtar o cartão de Despachos e mostrar o número completo do envio
- Juntar os dois botões iguais da conferência de coleta
- Reservar a cor forte para o que precisa de ação em Coletas e Envios
- Ajustar proporção e hierarquia da Gestão de Box
- Compactar indicadores e recuo de Logística Reversa
- Paginar e ajustar colunas da tabela de Logística Reversa
- Arrumar título, respiro e hierarquia da ficha da ocorrência
- Mostrar o filtro ativo com nome legível em Logística Reversa
- Paginar e baixar a altura das linhas na tabela de cotações
- Abrir Configuração de frete já com uma transportadora escolhida
- Limitar as notificações e trazer os alertas para o topo em Alertas de Custo
- Parar de pedir dados que o Novo Alerta não grava
- Identificar cada alerta na lista de Alertas de Custo
- Dar fundo ao balão de dica e fazê-lo caber na tela
- Diferenciar notificação nova da já lida
- Remover o segundo olho da senha no login
- Ajustar proporção e hierarquia da tela de entrada
- Ajustar proporção do resultado do rastreio público

**Demais telas** (47)

- Tirar os indicadores repetidos da tela de Análises
- Dizer 'Dentro da meta' ou 'Fora da meta' nas Análises e no Dashboard Executivo
- Separar volume e percentual no gráfico das Análises
- Colocar legenda e cores distintas na distribuição de status
- Alinhar os números do Dashboard Executivo e tirar a tabela repetida do fim
- Compactar o Dashboard SLA: tabela de transportadoras e números que cabem
- Não classificar como 'Crítico' a transportadora sem entrega avaliada no Painel OTIF
- Simplificar os indicadores e formatar os valores do Painel OTIF
- Reduzir o cabeçalho de Mapa de Rotas
- Alargar o formulário de Logística Reversa e mostrar erro no campo
- Tornar legíveis os alertas de rastreamento e seus estados
- Simplificar os controles de Rastreamento de Motorista
- Tirar os enfeites que cobrem o mapa em Mapa de Rotas
- Dar leitura simples aos resultados da cotação
- Simplificar a aba de recomendação da Cotação de frete
- Destacar o preço nos cartões de recomendação da Cotação multicanal
- Compactar o comparativo por trecho no Painel de cotações
- Encolher e traduzir o painel de respostas e o histórico do Painel de cotações
- Trocar o selo 'Melhor opção' por 'Maior nota' em Rotas
- Traduzir e encurtar os cartões de Integrações
- Deixar claro o sim e o não na Matriz de capacidades
- Priorizar o resultado e simplificar os termos da Conciliação Automática
- Dizer que o gráfico de Relatórios mostra 7 dias e usar números inteiros
- Subir a comparação e destacar a mais barata no Dossiê
- Tirar a escolha dupla de tipo e aproximar Gerar PDF
- Reduzir a altura das regras em Automação de Regras
- Encolher o pódio e mostrar os nomes inteiros no Ranking
- Clarear as conquistas e os prêmios bloqueados
- Separar os botões dos avisos nos prêmios da Loja
- Esconder busca e filtros em Meus Resgates e Entregas
- Mostrar o botão de trocar a foto no Perfil
- Reduzir as linhas de integração e tirar o código interno em Configurações
- Igualar margem e largura das quatro telas técnicas
- Separar Apagar dados do botão de editar em Usuários
- Encurtar os indicadores de Usuários e Reset de Senha
- Colocar a coluna de ações no fim de Reset de Senha e Lixeira
- Organizar os botões da Telemetria
- Colorir os indicadores da Telemetria só quando houver problema
- Tirar as caixas de altura fixa das tabelas
- Transformar os cartões de webhook em lista compacta
- Padronizar os quatro blocos da tela de Webhooks
- Dar prioridade ao nome da tela no Mapa
- Tirar da vitrine do login depoimentos e selos técnicos
- Explicar com clareza o pedido de nova senha
- Dar nome às etapas da barra de andamento do rastreio
- Arrumar o topo da página não encontrada
- Arrumar cabeçalho, textos e minimizar do assistente

**Estados e retorno** (48)

- Fazer o botão Atualizar das Análises atualizar, e não apagar o período
- Explicar o vazio no Dashboard Executivo e na Exportação
- Explicar o Kanban de Entregas vazio uma vez só
- Trocar as telas de espera por esqueletos sem perder o título em Coletas, Despachos, Kanban, Fretes e Box
- Corrigir o aviso de exclusão de envio
- Mostrar o erro embaixo do campo no formulário de coleta
- Explicar a lista vazia de Logística Reversa e oferecer a ação
- Explicar a falta de pedidos em Rastreamento de Motorista
- Deixar claros os avisos de sucesso e erro em Ocorrências
- Mostrar o erro no campo e focar o primeiro campo ao registrar ocorrência
- Avisar quando a ocorrência do link não existe ou não carrega
- Mostrar progresso e resultado ao atualizar a Central de Rastreamento
- Refazer carregando, erro e não encontrado do rastreamento da entrega
- Desligar as ações sem pedido e traduzir o status em Rastreamento de Motorista
- Mostrar data nos eventos e estado vazio em Mapa de Rotas
- Avisar quando faltam tabelas de frete em Cotação de frete
- Mostrar no próprio campo o que falta em Cotação de frete e Nova transportadora
- Pedir confirmação antes de excluir uma cotação salva
- Nomear a transportadora e a tabela nas confirmações de exclusão
- Preencher os estados vazios de Painel de cotações, Cotação multicanal e Rotas
- Dizer o que falta para calcular o frete no Melhor Envio
- Mostrar um só aviso quando Integrações não carrega
- Manter o título da Matriz de capacidades no erro e no carregamento
- Ordenar, paginar e ligar os itens da Conciliação Automática
- Mostrar o erro no campo ao criar fatura e conciliação
- Dizer o que Exportar CSV e Gerar PDF levam em Relatórios
- Dar retorno aos botões Atualizar de Custos e Verificar de Alertas
- Tentar de novo sem recarregar a página nas telas financeiras
- Pedir confirmação antes de excluir regra em Automação de Regras
- Corrigir o aviso falso ao excluir fornecedor
- Escrever o que falta para cadastrar fornecedor
- Mostrar o histórico de importações também vazio, carregando ou com erro
- Manter as abas de período quando não há ranking
- Explicar como liberar as notificações bloqueadas
- Mostrar primeiro os pedidos pendentes em Reset de Senha
- Avisar quando não há decisões de frete na Auditoria
- Dividir em páginas as listas longas da Administração
- Adicionar busca na Lixeira
- Dar um estado de erro com botão aos cartões da Saúde do Banco
- Não mostrar erro e vazio juntos na Saúde do Banco
- Completar os vazios que faltam em Saúde, Telemetria e Decisões
- Pedir a confirmação uma vez só ao limpar a Telemetria
- Levar o alerta de segurança até a solução
- Avisar quando a leitura de Segurança falha
- Explicar por que Consultar está desligado no Banco Externo
- Pôr o botão de tentar de novo junto do erro em três telas
- Dar saída no link de senha vencido e na senha trocada
- Tirar a faixa de sem conexão de cima do cabeçalho

**Navegação e acessibilidade** (23)

- Levar ao envio ou à coleta a partir do Calendário e dar nome aos dias
- Abrir box pelo teclado na Gestão de Box
- Dar nome aos botões de ícone e caixas de seleção
- Abrir a ficha ao clicar no número do envio
- Dar nome às caixas de seleção e ao leitor de código em Ocorrências
- Guardar os filtros de Tipo e Status de Ocorrências no endereço
- Dar nome ao botão de compartilhar no celular e tirar o Voltar repetido
- Ligar o rótulo Estado do destino ao campo do destino
- Ligar rótulos e dar nome aos botões de ícone do Melhor Envio
- Guardar a aba aberta no endereço em Cotação, Rotas e Configuração de frete
- Definir uma ação principal no detalhe da fatura
- Ligar rótulo e campo nas telas de Relatório, Relatório PDF e Faturas
- Dar nome às caixas de seleção e às chaves
- Nomear a chave de ligar e o resultado da entrega em Webhooks
- Ligar os rótulos aos campos do formulário de decisão
- Ligar cada erro ao seu campo e permitir preenchimento automático
- Refletir criar conta e esqueci a senha no endereço
- Marcar só a tela atual na trilha
- Devolver o foco ao fechar a busca e as preferências com Esc
- Limpar os resultados e atalhos falsos da busca geral
- Fechar as ações rápidas com Esc e tirar o botão de cima das listas
- Dar nome e lugar ao sino riscado do cabeçalho
- Informar o andamento da barra de progresso ao leitor de tela

**Responsivo, textos e formatos** (45)

- Trocar inglês e termos de sistema por português comum nas telas de análise e prazo
- Escrever meses e datas em português nos gráficos e tendências
- Usar a mesma largura no Painel SLA e na Exportação
- Escrever o status com acento na prévia e no arquivo exportado
- Dizer Envio e explicar os campos nos formulários de Envios e Fretes Internos
- Mostrar status em português nas janelas e na etiqueta
- Escrever datas, pesos e quantidades no padrão brasileiro
- Trocar os emojis por ícones e alinhar a lista de Fretes Internos
- Corrigir as frases de ajuda que prometem o que a tela não faz
- Traduzir os textos de Mapa de Rotas
- Corrigir os rótulos enganosos dos indicadores de Ocorrências
- Trocar jargão e códigos de status por português na Central de Rastreamento
- Separar as abas que se sobrepõem no celular em Rodonaves e Painel de cotações
- Corrigir a palavra quebrada '?ltima carga' em Integrações
- Reescrever o aviso do Melhor Envio para quem opera a cotação
- Traduzir as abas de integração e automação em Configuração de frete
- Dar nomes de tarefa às subabas da Rodonaves
- Corrigir acentos e erros técnicos na conta da Rodonaves e no simulador de reajuste
- Escrever prazo do mesmo jeito em toda a área de frete
- Imprimir todas as linhas e escrever os status nos arquivos exportados
- Fazer ações e abas de Custos e Inteligência de Frete caberem no celular
- Escrever em linguagem simples as abas de Inteligência de Frete
- Corrigir a leitura do bloco Frete acima do valor da NF
- Explicar as taxas e a eficiência em Relatórios
- Formatar CNPJ, CEP e telefone nos cadastros
- Impedir que os ícones encolham nos cartões de cadastro
- Trocar o vocabulário de máquina no importador
- Traduzir os códigos do histórico de execução de regras
- Escrever números de pontos e moedas com ponto de milhar
- Mostrar a raridade em português em Conquistas
- Traduzir os tipos no filtro de Notificações
- Empilhar os campos de Perfil e dos cadastros no celular
- Mostrar a situação da integração no celular
- Trocar Role por Papel na tela de Usuários
- Enxugar o topo da Auditoria
- Esconder peso e destino vazios nas decisões de frete
- Traduzir os textos da Saúde do Banco e tirar os emojis
- Corrigir os nomes das abas da Telemetria
- Traduzir a tela de Limite de Requisições
- Traduzir a situação das decisões de arquitetura
- Tirar nomes de tabela e código dos textos para o usuário
- Limpar os textos do rastreio público
- Encurtar o painel Mais do celular com seções que fecham
- Unificar os textos dos painéis de aviso e de ajuda
- Simplificar o painel de preferências

**Blindagem** (2)

- Apagar os 23 componentes que ninguém usa
- Ficar com um só esqueleto de carregamento

## Propostas além do refinamento

Mudam estrutura, fluxo ou identidade, por isso são só títulos. Nenhuma foi detalhada.

- Dividir o Painel SLA em abas
- Unir Dashboard SLA, Painel OTIF e Painel SLA em uma tela de prazos com abas
- Definir uma versão do início por função (operação, gestão, diretoria)
- Mover saúde do sistema e terminal do início para a área de administração
- Mostrar semana e lista no Calendário, além do mês
- Usar uma única ficha de envio em /envios, /despachos e /kanban-entregas
- Unir Despachos e Kanban de Entregas, que mostram as mesmas etapas com nomes diferentes
- Dividir a ficha do despacho em Dados, Documentos e Custos
- Trocar o arrastar da Gestão de Box por escolher entrega e depois box
- Unir Rastreamento de Motorista à ficha da entrega ou da coleta, no lugar de tela separada
- Levar os alertas de rastreamento para uma aba própria na Central, em vez do fim da página
- Abrir a ficha da ocorrência em painel lateral para manter a lista visível
- Dar endereço próprio ao detalhe da logística reversa
- Unificar os formulários de criar e editar ocorrência em um componente só
- Unir Cotação de frete e Cotação multicanal em um só caminho
- Unir Integrações de transportadoras e Matriz de capacidades em duas abas da mesma tela
- Reduzir as 10 abas da Rodonaves às tarefas do dia e agrupar o resto
- Abrir Transportadoras em tabela, com o cartão só no celular
- Unir Conciliação e Conciliação Automática em uma tela só
- Levar Relatórios, Relatório PDF e Conciliação Automática do menu Cadastros para Financeiro
- Unir Relatórios e Relatório PDF
- Reunir Custos Logísticos, Inteligência de Frete e Dossiê em um painel com abas
- Mover o limite de frete sobre NF para Parâmetros de Negócio
- Levar o ranking de colaboradores de Relatórios para Gamificação
- Unir Automação de Regras com a aba Automações de Configurações
- Abrir o envio ou a coleta ao clicar na notificação
- Juntar os campos de CSV e Excel em um só
- Trocar os cartões de Fornecedores e Clientes por tabela em telas largas
- Mover Dois Fatores para um lugar só, hoje em Perfil e em Configurações
- Abrir o cliente ao clicar no nome, em vez de copiar
- Fazer as etapas da importação seguirem o arquivo escolhido e o resultado
- Agrupar os cerca de 40 cartões da Saúde do Banco em abas: Resumo, Desempenho, Espaço, Segurança
- Reduzir as 12 abas de Segurança a 5 grupos: Resumo, Acesso, Dispositivos, Histórico, Configuração
- Separar a tela de Segurança em Minha conta e Segurança do sistema
- Unir Limite de Requisições com a aba de mesmo nome em Segurança
- Agrupar as telas só para técnicos (ADR, Portão de Qualidade, API, Banco Externo) sob um item Técnico do menu
- Editar parâmetros de negócio com campos de número e unidade em vez de JSON
- Guardar a aba aberta no endereço em Segurança, Telemetria e Auditoria
- Juntar sino, envelope e sino de atraso em um painel de avisos só
- Abrir a página não encontrada dentro do sistema quando a pessoa está logada
- Criar uma tela única de ajuda com assistente, atalhos e "Algo confuso?"
- Fazer a busca geral abrir direto o registro encontrado, não a lista
- Reservar um lugar só para convites de instalar e de permitir avisos, hoje no mesmo canto dos avisos e do voltar ao topo
- Reescrever a apresentação inicial: tirar Alpha, Workshop, Setup e XP Bonus
- Juntar EmptyState e EmptyStateGuide em um só componente
- Juntar CSVImporter e ExcelImporter em um só envio de planilha, que já aceita os dois tipos
- Tirar o "Copiar link" do cabeçalho da página, pois ele já está no topo do app
- Trocar a versão do tailwind-merge pela que atende Tailwind 3
