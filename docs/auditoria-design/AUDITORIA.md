# AUDITORIA DE REFINAMENTO DE DESIGN

Repositório `adm01-debug/Loggi_Flow_V2`, código da `main` em `e537834`, medido em 22 e 23 de dezembro de 2026.
Padrão decidido: [`PADRAO-ALVO.md`](PADRAO-ALVO.md). Etapas: [`PLANO-150.md`](PLANO-150.md). Pedido: [`BRIEFING.md`](BRIEFING.md).

**Como foi medido.** As telas com login foram abertas em uma cópia local do mesmo código, com banco simulado e dados inventados; nenhum
dado real foi lido na tela. O arquivo de estilo gerado localmente é idêntico ao publicado em <https://loggi.gift.app.br>. As telas
públicas foram abertas também em produção. Foram 78 endereços em 375×812, 1366×768 e 1920×1080, nos modos normal, vazio e
extremo (nome de 80 letras, valor de 9 dígitos, 300 registros), mais o tema claro em 1366.

## 1. Resumo para o dono

O sistema faz muita coisa e o código está organizado, mas a aparência atrapalha o trabalho. Os títulos são enormes, o texto que se lê é
miúdo, os nomes das telas não batem com o menu e várias telas mostram enfeite antes do dado. Parte do que parece "feio" é defeito:
o botão principal perdeu a cor para quem está logado, o menu do dia a dia some em notebook para o administrador e a ficha do envio
abre vazia.

### 1.1 Notas

| Dimensão                          |    Nota | Número que sustenta                                                                                    |
| --------------------------------- | ------: | ------------------------------------------------------------------------------------------------------ |
| Tamanho e proporção do texto      |       1 | 57,5% dos textos com menos de 12 px; 68 de 73 telas de trabalho com algum texto de 30 px ou mais       |
| Nomes e linguagem                 |       2 | 45 de 71 telas com título diferente do menu                                                            |
| Densidade das listas              |       2 | nenhuma das 19 telas com tabela mostra 8 linhas em 1366×768                                            |
| Celular                           |       3 | 30 de 78 endereços com conteúdo passando da tela em 375 px                                             |
| Botões e campos                   |       3 | 27 alturas de botão; 33,2% no padrão; nenhum campo no padrão                                           |
| Cor e contraste                   |       4 | 86,3% dos textos legíveis no escuro, 65,3% no claro; o tema claro nem liga                             |
| Movimento e acabamento            |       3 | 18% das animações no tempo certo; 143 sombras diferentes                                               |
| Estados (carregando, vazio, erro) |       4 | 67 de 77 tabelas não dizem nada quando vazias; 47 avisos de erro sem saída                             |
| Navegação                         |       5 | Voltar e filtros no endereço existem em 25 telas; menu do administrador com 28 px visíveis em notebook |
| Acessibilidade                    |       5 | nenhuma imagem sem descrição; 208 controles sem nome na tela                                           |
| Espaçamento                       |       7 | 93% dos espaços já na escala                                                                           |
| Ícones                            |       8 | uma biblioteca só, mesma espessura                                                                     |
| **Geral**                         | **3,9** | média simples das 12                                                                                   |

As notas são julgamento meu sobre o número ao lado; o número é medido.

### 1.2 Os 10 piores problemas

1. **O botão principal ficou sem cor.** Para quem está logado, "Nova coleta" e "Novo envio" parecem texto solto (etapa E001).
2. **O menu do dia a dia some em notebook para o administrador.** Sobram 28 px para 829 px de itens (etapa E003).
3. **Início, Custos e Dossiê não param de carregar.** Mostram zeros, e o Início repete a consulta ao banco sem parar (etapa E024).
4. **A ficha do envio abre vazia.** Cliente, endereço e comprovante não aparecem (etapa E002).
5. **O texto de trabalho é pequeno demais e o título, grande demais.** Texto com 10 a 12 px, título com até 63 (etapas E033 e E042).
6. **O cabeçalho não cabe em notebook.** Título, busca, avisos e usuário saem pela direita em 1366 px (etapa E004).
7. **Avisos de atraso cobrem a tela.** Foram 9 empilhados a cada carga no teste (etapa E023).
8. **As telas têm nome inventado.** Fornecedores é "Supply Matrix", Usuários é "Identity Nexus" (etapas E044 e E140).
9. **No celular, tarefas essenciais quebram.** O formulário de coleta passa da tela e o mapa de rotas fica com 2 px de altura (etapas E007 e E027).
10. **Há informação inventada na tela.** Posição da coleta, dados do rastreamento e sete números fixos da Rodonaves (etapas E071, E073, E094 e E069).

### 1.3 O que o usuário vai perceber depois

- Lê tudo sem aproximar o rosto, e o título ocupa uma linha.
- Reconhece o botão principal de cada tela na hora.
- Encontra no menu e no título o mesmo nome, em português.
- Vê mais registros ao abrir uma lista: a meta é 8 linhas onde hoje cabem de 0 a 5.
- Trabalha no celular sem arrastar a tela para o lado.
- Sabe o que aconteceu depois de cada clique e o que fazer quando a tela está vazia ou deu erro.

## 2. O que importa neste sistema (Fase 0)

### 2.1 Para que serve e quem usa

O Loggi Flow controla a logística de uma empresa de brindes: retirada do material no fornecedor (coleta), conferência,
cotação do frete, despacho, rastreamento até o cliente, ocorrências e custo.

O código só conhece dois papéis de acesso, `admin` e `user` (`src/integrations/supabase/types.ts`, enum `app_role`;
`docs/agentes/regras-dominio.md`). Os perfis de uso abaixo foram deduzidos das seções do menu (`src/lib/routes.ts:45-128`) e dos
8 fluxos que o próprio sistema mede (`src/features/telemetria/indicadores.ts:34-75`). **Frequência real não verificada**: a
telemetria de navegação ainda não tem uma semana completa registrada (`docs/LINHA_DE_BASE_NAVEGACAO.md`). O peso vem da
posição no fluxo, dos atalhos fixos da barra do celular (Início, Envios, Coletas, Buscar) e do tamanho da lógica de cada tela.

| Perfil                         | Acesso            | Onde usa                              | Uso                                       |
| ------------------------------ | ----------------- | ------------------------------------- | ----------------------------------------- |
| Operador de coleta e expedição | `user`            | notebook na expedição e celular em pé | contínuo                                  |
| Comprador de frete (cotação)   | `user`            | notebook ou monitor de escritório     | contínuo                                  |
| Financeiro                     | `user`            | notebook ou monitor                   | diário, em blocos                         |
| Gestor                         | `user` ou `admin` | monitor grande, celular para consulta | várias vezes ao dia, consulta rápida      |
| Administrador                  | `admin`           | notebook                              | eventual; mas também opera as telas acima |
| Cliente final                  | sem login         | celular                               | eventual (`/rastrear/:trackingCode`)      |

### 2.2 Tarefas frequentes, passo a passo

**Operador de coleta e expedição**

| #   | Tarefa                          | Caminho                                                         | Procura primeiro                    | Ação principal        |
| --- | ------------------------------- | --------------------------------------------------------------- | ----------------------------------- | --------------------- |
| O1  | Ver o que precisa sair hoje     | Início → alerta → Coletas ou Envios                             | o que está atrasado                 | abrir o item atrasado |
| O2  | Abrir uma coleta                | Coletas → Nova coleta → salvar                                  | fornecedor e data                   | Nova coleta           |
| O3  | Acompanhar e avançar uma coleta | Coletas → abrir → mudar situação                                | código, fornecedor, situação, prazo | avançar situação      |
| O4  | Conferir o material que chegou  | Coletas → abrir → Conferência → contar → confirmar              | item e quantidade esperada          | confirmar quantidade  |
| O5  | Cadastrar e despachar um envio  | Envios → Novo envio; Cotação e Despacho → anexar NF → despachar | cliente, NF, transportadora         | despachar             |
| O6  | Guardar volume no box           | Gestão de Box → box livre → alocar                              | box livre                           | alocar                |
| O7  | Registrar ocorrência            | Ocorrências → Nova → salvar                                     | envio e tipo                        | Nova ocorrência       |
| O8  | Descobrir onde está um envio    | Rastreamento → busca → abrir                                    | situação e última posição           | buscar                |

**Comprador de frete**

| #   | Tarefa                                          | Caminho                                                     | Procura primeiro         | Ação principal    |
| --- | ----------------------------------------------- | ----------------------------------------------------------- | ------------------------ | ----------------- |
| C1  | Cotar um frete                                  | Cotação Frete → destino, peso, valor → calcular             | menor preço e prazo      | calcular          |
| C2  | Cotar em várias transportadoras                 | Cotação Multicanal → trecho → disparar → comparar → decidir | proposta melhor avaliada | escolher proposta |
| C3  | Ver respostas pendentes                         | Dashboard de Cotações → responder ou escolher               | cotação sem resposta     | escolher          |
| C4  | Consultar transportadora e rota                 | Transportadoras ou Rotas → filtrar → abrir                  | contato, praça, prazo    | abrir             |
| C5  | Cotar e coletar na Rodonaves ou no Melhor Envio | Rodonaves RTE / Melhor Envio → aba → enviar                 | valor e protocolo        | enviar            |

**Financeiro**

| #   | Tarefa                            | Caminho                                                | Procura primeiro                  | Ação principal       |
| --- | --------------------------------- | ------------------------------------------------------ | --------------------------------- | -------------------- |
| F1  | Conferir fatura da transportadora | Faturas → abrir → comparar CT-e → aprovar ou contestar | diferença entre cotado e cobrado  | aprovar ou contestar |
| F2  | Conciliar período                 | Conciliação → Nova → conferir itens                    | itens divergentes                 | conferir             |
| F3  | Acompanhar custo                  | Custos Logísticos → período                            | custo do período e variação       | mudar período        |
| F4  | Preparar renegociação             | Dossiê → período → exportar PDF                        | volume e preço por transportadora | exportar             |
| F5  | Achar frete abusivo               | Inteligência de Frete → lista                          | valor em excesso                  | abrir envio          |

**Gestor**

| #   | Tarefa                          | Caminho                                              | Procura primeiro   | Ação principal       |
| --- | ------------------------------- | ---------------------------------------------------- | ------------------ | -------------------- |
| G1  | Ver se a operação está no prazo | Início ou Painel SLA                                 | quantos atrasados  | abrir atrasados      |
| G2  | Comparar transportadoras        | Painel OTIF → ranking                                | pior e melhor      | abrir transportadora |
| G3  | Ver resultado do mês            | Dashboard Executivo                                  | meta batida ou não | mudar período        |
| G4  | Tirar relatório                 | Relatórios ou Relatório PDF → tipo e período → gerar | tipo de relatório  | gerar                |
| G5  | Consultar cliente ou fornecedor | Clientes ou Fornecedores → busca → abrir             | nome e contato     | buscar               |

**Administrador** (além das tarefas acima)

| #   | Tarefa                  | Caminho                                         | Procura primeiro       | Ação principal |
| --- | ----------------------- | ----------------------------------------------- | ---------------------- | -------------- |
| A1  | Criar ou ajustar acesso | Usuários → editar papel                         | nome e papel           | editar         |
| A2  | Aprovar troca de senha  | Reset de Senha → aprovar                        | pedidos pendentes      | aprovar        |
| A3  | Ver quem mudou o quê    | Auditoria → filtro                              | data, pessoa, registro | filtrar        |
| A4  | Restaurar item excluído | Lixeira → restaurar                             | nome do item           | restaurar      |
| A5  | Ajustar regra de frete  | Configuração de Frete → transportadora → salvar | regra em vigor         | salvar         |

**Cliente final**: P1, abrir o link recebido e ver onde está o pedido (`/rastrear/:trackingCode`); procura a situação e a
data prevista.

### 2.3 Retrato do uso hoje

O banco de produção está quase vazio: 0 coletas, envios, clientes, fornecedores e ocorrências, 5 transportadoras e
7 pessoas (leitura do contexto gerado da branch `contexto`). Por isso **a tela que a pessoa vê hoje é a tela vazia**, e os estados vazios
ganharam peso alto no plano.

### 2.4 Referências de proporção

| Produto                                                                  | O que serve de medida                                                                                                                | Fonte                                                                                                                                                |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shopify Admin (Polaris)                                                  | corpo 13 px no desktop e 16 px no celular; título de cartão 14 px; título de página 20 px; espaços de 4 em 4 px                      | valores lidos do pacote `@shopify/polaris-tokens` 9.4.2: <https://www.npmjs.com/package/@shopify/polaris-tokens>                                     |
| SAP Fiori (usado em TM e EWM, os módulos de transporte e armazém da SAP) | linha e barra de 32 px com mouse, 44 px no toque; a letra não muda entre as duas densidades; nunca misturar densidades na mesma tela | <https://www.sap.com/design-system/fiori-design-web/v1-148/foundations/visual/cozy-compact>                                                          |
| ShipStation (expedição)                                                  | grade de pedidos com colunas configuráveis e visões salvas em abas logo acima da grade                                               | <https://help.shipstation.com/hc/en-us/articles/360045864791-Create-Custom-Views> (lido só pelo trecho da busca; a página recusa leitura automática) |

Comparação direta: o título de página aqui vai de 21 a 63 px; nessas referências medidas o maior título de tela de trabalho tem 20 px.

## 3. Inventário em números (Fase 1)

Fonte: leitura sintática dos 919 arquivos `.ts`/`.tsx` de `src/` (sem testes) e medição no navegador de 78 endereços em 375×812,
1366×768 e 1920×1080, nos modos normal, vazio e extremo, mais tema claro em 1366 (779 medições).

### 3.1 Escala e proporção

**Os 30 maiores textos do sistema.** Tamanho em 1366 px, com a base atual de 14 px.

|   # |   px | Onde                                                                    | Texto                          |
| --: | ---: | ----------------------------------------------------------------------- | ------------------------------ |
|   1 |   63 | `src/pages/MapaRotas.tsx:361`                                           | título "Nexus Tactical_Grid"   |
|   2 |   63 | `src/pages/auth/AuthHeroSection.tsx:333`                                | slogan do login (vitrine)      |
|   3 | 52,5 | `src/components/admin/TelemetriaCabecalho.tsx:42`                       | título "Telemetria Nexus"      |
|   4 | 52,5 | `src/components/dashboard/IntelligentLogisticsWidget.tsx:146`           | nota de saúde, no início       |
|   5 | 52,5 | `src/components/dashboard/KPICard.tsx:269`                              | valor do indicador, no início  |
|   6 | 52,5 | `src/components/dashboard/XPProgressBar.tsx:78`                         | pontos do usuário, no início   |
|   7 | 52,5 | `src/components/onboarding/OnboardingWizard.tsx:410`                    | "+ XP" da apresentação inicial |
|   8 | 52,5 | `src/features/db-observability/components/GlobalHealthScoreCard.tsx:44` | nota do banco                  |
|   9 | 52,5 | `src/pages/AuditTrail.tsx:65`                                           | título "Auditoria"             |
|  10 | 52,5 | `src/pages/CalendarioLogistico.tsx:106`                                 | título "Agenda Logística"      |
|  11 | 52,5 | `src/pages/Clientes.tsx:592`                                            | título "Base Clientes"         |
|  12 | 52,5 | `src/pages/Configuracoes.tsx:183`                                       | título "Nexus Hub"             |
|  13 | 52,5 | `src/pages/CotacaoFrete.tsx:188`                                        | título "Cotação Nexus"         |
|  14 | 52,5 | `src/pages/CotacaoMultiCanal.tsx:1388`                                  | título "Freight Command"       |
|  15 | 52,5 | `src/pages/Despachos.tsx:383`                                           | título "Expedição"             |
|  16 | 52,5 | `src/pages/Envios.tsx:759`                                              | título "Envios de Elite"       |
|  17 | 52,5 | `src/pages/Fornecedores.tsx:494`                                        | título "Supply Matrix"         |
|  18 | 52,5 | `src/pages/GerenciamentoUsuarios.tsx:263`                               | título "Identity Nexus"        |
|  19 | 52,5 | `src/pages/GestaoBox.tsx:240`                                           | título "Gestão de Box"         |
|  20 | 52,5 | `src/pages/GestaoRodonaves.tsx:56`                                      | título "Rodonaves RTE"         |
|  21 | 52,5 | `src/pages/GestaoWebhooks.tsx:12`                                       | título "Event Gate"            |
|  22 | 52,5 | `src/pages/Index.tsx:371`                                               | título "Loggi Flow Command"    |
|  23 | 52,5 | `src/pages/LogisticaReversa.tsx:191`                                    | título "Logística Reversa"     |
|  24 | 52,5 | `src/pages/PainelOTIF.tsx:255`                                          | título "Gestão OTIF"           |
|  25 | 52,5 | `src/pages/RastreamentoMotorista.tsx:123`                               | título "Telemetria Viva"       |
|  26 | 52,5 | `src/pages/Relatorios.tsx:344`                                          | título "Métricas Nexus"        |
|  27 | 52,5 | `src/pages/Seguranca.tsx:51`                                            | título "Cyber Security"        |
|  28 | 52,5 | `src/pages/Transportadoras.tsx:558`                                     | título "Gestão Malha"          |
|  29 |   42 | `src/components/dashboard/AlertsPanel.tsx:199`                          | "NEXUS", título de bloco       |
|  30 |   42 | `src/components/dashboard/PerformanceChart.tsx:287`                     | número no centro do gráfico    |

- 24 dos 30 são título ou enfeite em tela de trabalho; só os números 4, 5, 8 e 30 são dado.
- **68 das 73 telas de trabalho** têm texto de 30 px ou mais. O teto do padrão é 28 px.
- Título de página: 40 telas com 31,5 px, 22 com 52,5, 5 com 42, 4 com 26,25, 3 com 21, 2 com 63. Duas não têm título
  (`/matriz-capacidades` no estado de erro e `/reset-password`).

**Endereço → tamanho do título em 1366 px**

|         px | Telas                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|         63 | `/auth`, `/mapa-rotas`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
|       52,5 | `/`, `/admin/telemetria`, `/auditoria`, `/calendario`, `/clientes`, `/configuracoes`, `/cotacao-frete`, `/cotacao-multicanal`, `/despachos`, `/envios`, `/envios/:id`, `/fornecedores`, `/gerenciamento-usuarios`, `/gestao-box`, `/gestao-rodonaves`, `/logistica-reversa`, `/painel-otif`, `/rastreamento-motorista`, `/relatorios`, `/seguranca`, `/transportadoras`, `/webhooks`                                                                                                                                                                                                                                                                                                                                                                                                     |
|         42 | `/coletas`, `/coletas/:id`, `/config-frete`, `/inteligencia-frete`, `/sla-dashboard`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
|       31,5 | `/admin/adr`, `/admin/barramento-eventos`, `/admin/organizacoes`, `/admin/parametros-negocio`, `/alertas-custo`, `/analises`, `/aprovacao-reset-senha`, `/automacao-regras`, `/central-rastreamento`, `/conciliacao`, `/conciliacao-automatica`, `/conquistas`, `/custos`, `/dashboard-cotacoes`, `/dashboard-executivo`, `/documentacao-api`, `/dossie-renegociacao`, `/entregas`, `/entregas/:id`, `/exportacao`, `/faturas-transportadora`, `/fretes-internos`, `/importacao-massa`, `/integracoes-transportadoras`, `/limite-requisicoes`, `/lixeira`, `/loja`, `/mapa`, `/melhor-envio`, `/notificacoes`, `/ocorrencias`, `/ocorrencias/:id`, `/painel-sla`, `/pendencias`, `/perfil`, `/ranking`, `/rastreamento`, `/rastreamento/:id`, `/relatorio-pdf`, `/rotas-transportadoras` |
|      26,25 | `/kanban-entregas`, `/rastrear`, `/rastrear/:trackingCode`, página não encontrada                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
|         21 | `/admin/banco-externo`, `/admin/portao-qualidade`, `/admin/saude-banco`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| sem título | `/matriz-capacidades`, `/reset-password`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

- Razão título ÷ corpo: mediana 2,57; máximo 5,1. No padrão-alvo é 1,7.
- Ícone do cabeçalho de página: caixa de 56 px (`src/components/common/PageHeader.tsx:71`).
- Botões: 27 alturas desenhadas, de 7 a 246 px; as mais comuns são 44 (1.126), 36 (836) e 41 (365). 213 botões trocam a altura na mão.
- Campos: 44, 49 e 56 px, sempre com texto de 12,25 px.
- Cartões: 14 combinações de padding. Modais: 109, com 4 tamanhos oficiais e mais de 20 larguras escritas à mão.
- Menu lateral de 240 px; o cabeçalho passa da borda direita em 1366 (vai até x = 1.516).

**Todo texto com 30 px ou mais em tela de trabalho** (61 pontos no código):

- 63 px (1): `src/pages/MapaRotas.tsx:361`.
- 52,5 px (25): `src/components/admin/TelemetriaCabecalho.tsx:42`, `src/components/dashboard/IntelligentLogisticsWidget.tsx:146`, `src/components/dashboard/KPICard.tsx:269`, `src/components/dashboard/XPProgressBar.tsx:78`, `src/features/db-observability/components/GlobalHealthScoreCard.tsx:44`, `src/pages/AuditTrail.tsx:65`, `src/pages/CalendarioLogistico.tsx:106`, `src/pages/Clientes.tsx:592`, `src/pages/Configuracoes.tsx:183`, `src/pages/CotacaoFrete.tsx:188`, `src/pages/CotacaoMultiCanal.tsx:1388`, `src/pages/Despachos.tsx:383`, `src/pages/Envios.tsx:759`, `src/pages/Fornecedores.tsx:494`, `src/pages/GerenciamentoUsuarios.tsx:263`, `src/pages/GestaoBox.tsx:240`, `src/pages/GestaoRodonaves.tsx:56`, `src/pages/GestaoWebhooks.tsx:12`, `src/pages/Index.tsx:371`, `src/pages/LogisticaReversa.tsx:191`, `src/pages/PainelOTIF.tsx:255`, `src/pages/RastreamentoMotorista.tsx:123`, `src/pages/Relatorios.tsx:344`, `src/pages/Seguranca.tsx:51`, `src/pages/Transportadoras.tsx:558`.
- 42 px (9): `src/components/dashboard/AlertsPanel.tsx:199`, `src/components/dashboard/PerformanceChart.tsx:287`, `src/components/dashboard/PerformanceChart.tsx:456`, `src/components/dashboard/QuickActions.tsx:243`, `src/components/dashboard/XPProgressBar.tsx:66`, `src/pages/Coletas.tsx:530`, `src/pages/ConfiguracoesFrete.tsx:387`, `src/pages/InteligenciaFrete.tsx:159`, `src/pages/SLADashboard.tsx:124`.
- 31,5 px (26): `src/components/common/PageHeader.tsx:85`, `src/components/dashboard/DraggableDashboard.tsx:454`, `src/components/dashboard/LogisticsMapWidget.tsx:442`, `src/components/dashboard/LogisticsMapWidget.tsx:456`, `src/components/dashboard/LogisticsMapWidget.tsx:493`, `src/components/dashboard/LogisticsMapWidget.tsx:1043`, `src/components/gamification/LevelUpModal.tsx:65`, `src/components/melhorenvio/MEUsuarioPanel.tsx:115`, `src/pages/Despachos.tsx:444`, `src/pages/InteligenciaFrete.tsx:194`, `src/pages/Ocorrencias.tsx:587`, `src/pages/Ocorrencias.tsx:612`, `src/pages/Ocorrencias.tsx:637`, `src/pages/Ocorrencias.tsx:662`, `src/pages/PainelOTIF.tsx:301`, `src/pages/PainelOTIF.tsx:326`, `src/pages/PainelOTIF.tsx:351`, `src/pages/PainelOTIF.tsx:376`, `src/pages/RastreamentoRealTime.tsx:337`, `src/pages/admin/BarramentoEventos.tsx:19`, `src/pages/admin/Organizacoes.tsx:174`, `src/pages/admin/ParametrosDeNegocio.tsx:152`, `src/pages/admin-telemetria/TelemetryStatsCards.tsx:36`, `src/pages/admin-telemetria/TelemetryStatsCards.tsx:56`, `src/pages/admin-telemetria/TelemetryStatsCards.tsx:76`, `src/pages/admin-telemetria/TelemetryStatsCards.tsx:96`.

**Primeiro dado útil em 1366×768** (telas com tabela):

| Tela                      | Início da tabela (px) | Linhas visíveis | Altura da linha |
| ------------------------- | --------------------: | --------------: | --------------: |
| `/lixeira`                |                   402 |               5 |              65 |
| `/admin/organizacoes`     |                   526 |               5 |              45 |
| `/logistica-reversa`      |                   607 |               2 |              73 |
| `/aprovacao-reset-senha`  |                   618 |               2 |              65 |
| `/gerenciamento-usuarios` |                   628 |               1 |             101 |
| `/exportacao`             |                   692 |               1 |              45 |
| `/central-rastreamento`   |                   697 |               0 |              82 |
| `/painel-otif`            |                 1.004 |               0 |              54 |
| `/inteligencia-frete`     |                 1.109 |               0 |              33 |
| `/dashboard-executivo`    |                 1.745 |               0 |              65 |
| `/dashboard-cotacoes`     |                 1.836 |               0 |              77 |
| `/painel-sla`             |                 3.515 |               0 |              43 |

Nenhuma das 19 telas com tabela chega a 8 linhas e nenhuma mantém o cabeçalho da tabela fixo.

### 3.2 Fontes

| Item                  | Valor                                                                                              |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| Declaradas            | Plus Jakarta Sans e Outfit (`src/index.css:53-54`), carregadas por `index.html` com `display=swap` |
| Desenhadas em 1366 px | Plus Jakarta 84,2%, padrão do sistema 7,3%, mono 6,1%, Outfit 1,5%, Helvetica 0,8%                 |
| Pesos baixados        | Plus Jakarta 300, 400, 500, 600, 700; Outfit 400 a 800                                             |
| Peso mais escrito     | `font-black` (900), 889 usos. Não é baixado: o navegador engrossa a letra por conta própria        |
| Mono                  | 166 usos, boa parte em número e etiqueta comum                                                     |

### 3.3 Texto

12 tamanhos de classe em 3.626 usos; 57,5% do que aparece em 1366 px tem menos de 12 px (`text-xs` vale 10,5 px).
Espaçamento de letra: 12 valores, 1.010 usos, entre eles `tracking-widest` (418) e 7 valores soltos de 0,1 a 0,6 em. Maiúsculas forçadas: 1.015.
Itálico: 239. Quatro alturas de linha declaradas, 96 usos.

### 3.4 Cor

| Item                               |                                                                                                                                                                                 Número |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| Usos de token semântico            |                                                                                                                                                                                  7.108 |
| Paleta crua do Tailwind            |                                                             654 usos, 214 valores (`src/pages/RastreamentoPublico.tsx` 48, `src/pages/Despachos.tsx` 29, `src/pages/MapaRotas.tsx` 29) |
| Branco e preto crus                |                                                                                                          1.222 usos, 65 valores (`src/components/dashboard/LogisticsMapWidget.tsx` 92) |
| Hex em classe                      |                                                                                                                                                                                 8 usos |
| Variáveis usadas e nunca definidas |                                                                                                          13; a pior é `--primary-rgb`, com 30 usos (`src/components/ui/button.tsx:12`) |
| Classes usadas e sem CSS           | `card-base` 68, `stat-card` 24, `card-interactive` 18, `card-raised` 14, `scrollbar-none` 12, `h-4.5` 10, `ease-out-expo` 9, `animate-scan` 8, `custom-scrollbar` 5, `gradient-text` 3 |

Contraste dos pares de token (mínimo 4,5:1 em texto e 3:1 em borda de controle):

| Par                                |   Escuro |    Claro |
| ---------------------------------- | -------: | -------: |
| texto / fundo                      |    16,08 |    19,10 |
| texto suave / cartão               |     7,47 |     4,75 |
| texto suave / suave                |     6,82 | **4,34** |
| item de menu / fundo do menu       |     9,45 | **2,17** |
| texto do botão primário / primária | **2,85** |     5,20 |
| texto sobre sucesso                | **2,53** | **2,53** |
| texto sobre destrutiva             | **3,61** | **3,61** |
| texto sobre info                   | **2,74** | **2,74** |
| sucesso / cartão                   |     7,41 | **2,59** |
| alerta / cartão                    |     9,69 | **1,98** |
| borda de campo / cartão            | **1,10** | **1,23** |

Na tela: 2.520 de 18.447 textos reprovam no escuro (86,3% passam) e 6.492 de 18.697 no claro (65,3% passam). O claro foi
forçado para medir: hoje a opção não liga.

### 3.5 Espaçamento

93,0% dos 7.781 usos estão na escala. Fora dela: `gap-1.5` (84), `mt-0.5` (44), `py-1.5` (44), `p-5` (29), `py-20` (18).
O problema não está na escala e sim em duas regras com `!important` (`src/index.css:248-253`), que mandam em todo `p-4` e
`md:p-6` e anulam ajustes locais, e na margem somada entre `Card` e `CardContent`.

### 3.6 Forma e movimento

| Item              |             Valores distintos |  Usos | Observação                                                        |
| ----------------- | ----------------------------: | ----: | ----------------------------------------------------------------- |
| Raio              |                 19 desenhados | 1.793 | 13 valores escritos à mão, de `rounded-[1rem]` a `rounded-[5rem]` |
| Sombra            |                           143 |   649 | boa parte com brilho colorido e medida solta                      |
| Borda grossa      | `border-2` 140, `border-4` 10 |   150 |                                                                   |
| Camada            |                            11 |   130 | `z-[60]`, `z-[100]`, `z-[9999]`                                   |
| Desfoque de fundo |                             9 |   182 | `backdrop-blur-xl` 92                                             |
| Duração           |                             7 |   266 | 82% acima de 250 ms; 38 de 1 segundo                              |
| Animação          |                            28 |   659 | 52 `animate-ping`, 18 `animate-bounce`                            |

### 3.7 Layout

Conteúdo limitado a 1600 px no layout (`src/components/layout/MainLayout.tsx:103`) e outra vez dentro de 11 telas. 39 larguras máximas diferentes.
Quatro telas técnicas usam margem própria.

### 3.8 Componentes

| Item                        | Número                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------- |
| Compartilhados              | 60 em `src/components/ui`, 45 em `src/components/common`, 10 em `src/components/layout` |
| Sem nenhum uso              | 23 (17 em `ui`, 6 em `common`)                                                          |
| `Button` / botão nativo     | 872 / 38                                                                                |
| `Card` / cartão feito à mão | 376 / 263 (`rounded-*` + `border` + `p-*` em uma `div`)                                 |
| Tabela                      | `ResponsiveTable` em 70 arquivos, `Table` direta em 4, `<table>` nativa em 6            |
| Título de página            | `PageHeader` em 33 arquivos; 44 `h1` escritos à mão                                     |
| Vazio                       | `EmptyState` em 46 arquivos, `EmptyStateGuide` em 5, texto solto no resto               |
| Espera                      | `Loader2` 212 usos em 142 arquivos, dois arquivos de esqueleto                          |
| `style` direto              | 101 (25 na etiqueta impressa, que precisa disso)                                        |
| `!important`                | 4 em `src/components/ui/button.tsx`, 2 regras globais em `src/index.css:248-253`        |
| Formatadores próprios       | mais de 40 funções `format*` ou `fmt*` espalhadas                                       |

### 3.9 Ícones

Uma biblioteca só (lucide-react): 265 ícones, 2.401 usos, espessura única. Tamanhos: 19 valores. 16 px nominais em 46%, 20 em
16%, 12 em 15%; 96 usos com 40 px ou mais. `h-4.5` não existe e deixa o ícone com 24 px.

### 3.10 Estados dos componentes interativos

| Componente                 | hover |        foco        | ativo | desligado |          ocupado           |                erro                |
| -------------------------- | :---: | :----------------: | :---: | :-------: | :------------------------: | :--------------------------------: |
| Botão                      |  sim  |        sim         |  sim  |    sim    |      sem `aria-busy`       |                sim                 |
| Campo de texto             |  não  |        sim         |   —   |    sim    |            não             | sim, sem ligar a mensagem ao campo |
| Texto longo                |  não  |        sim         |   —   |    sim    |            não             |                não                 |
| Seletor                    |  não  | sim, anel próprio  |   —   |    sim    |            não             |                não                 |
| Caixa de seleção e chave   |  não  |        sim         |   —   |    sim    |            não             |                não                 |
| Aba                        |  sim  |        sim         |  sim  |    sim    |             —              |                 —                  |
| Cabeçalho ordenável        |  sim  | **não** (só mouse) |   —   |     —     |             —              |                 —                  |
| Indicador (`StatsCard`)    |   —   |         —          |   —   |     —     |            sim             |                não                 |
| Tabela (`ResponsiveTable`) |   —   |         —          |   —   |     —     | sim, mas 70 usos não ligam |                não                 |

### 3.11 Acessibilidade

| Item                                  | Número                                                   |
| ------------------------------------- | -------------------------------------------------------- |
| Imagem sem `alt`                      | 0                                                        |
| Botão só com ícone sem nome no código | 31 (`src/components/dashboard/LogisticsMapWidget.tsx` 3) |
| Controle sem nome medido na tela      | 208 em 78 telas (1366, normal)                           |
| Campo sem `id` nem nome no código     | 117, dos quais 51 só com texto de exemplo                |
| Bloco clicável sem papel nem teclado  | 8                                                        |
| `outline-none` sem foco no lugar      | 11 em 7 arquivos                                         |
| Alvo menor que 24 px                  | 212 em 78 telas                                          |
| Movimento reduzido                    | respeitado (`src/index.css:422-440`)                     |

### 3.12 Textos e formatos

- 111 ocorrências de vocabulário inventado (Nexus, Matrix, Tactical, Command, Fleet) em 46 arquivos, mais dezenas de rótulos com
  sublinhado, como "REGISTROS_SYNC" e "AUTORIZAR_ACESSO".
- **45 de 71 telas têm no título um nome diferente do menu** (exemplos: Fornecedores → "Supply Matrix", Usuários → "Identity Nexus").
- `toLocaleString()` sem idioma: 20 usos em 11 arquivos. `R$` com `toFixed` (ponto no lugar da vírgula): 4 em 3 arquivos.
- 47 avisos de erro sem dizer o que fazer, em 30 arquivos.
- Filtro, aba ou página guardados no endereço em 25 telas, pelos ganchos `*NaUrl` de `src/hooks/common`. As demais perdem o estado ao voltar.

### 3.13 Linha de base

O % é a parte dos usos que já está dentro do padrão-alvo. É o número que mede o progresso das 150 etapas.

| Dimensão                      |               Dentro do padrão hoje | Como foi medido                                                     |
| ----------------------------- | ----------------------------------: | ------------------------------------------------------------------- |
| Tamanho de texto              |            **0,9%** (178 de 19.255) | textos desenhados em 1366 px com 12, 14, 16, 18, 24 ou 28 px        |
| Texto com 12 px ou mais       |                           **42,5%** | mesmos textos; 57,5% aparecem com menos de 12 px                    |
| Peso de letra                 |          **58,0%** (1.229 de 2.118) | classes `font-*` até 700                                            |
| Título de página até 28 px    | **9,2%** (7 de 76 telas com título) | `h1` medido em 1366 px                                              |
| Cor por token                 |          **79,1%** (7.108 de 8.992) | classes semânticas contra paleta crua, branco/preto cru e hex       |
| Contraste de texto            |        **86,3%** (15.927 de 18.447) | pares medidos na tela, tema escuro, 1366 px                         |
| Espaçamento na escala         |          **93,0%** (7.237 de 7.781) | classes de padding, margem e gap em 0, 4, 8, 12, 16, 24, 32, 48, 64 |
| Raio                          |          **76,4%** (1.347 de 1.762) | `lg`, `xl`, `2xl`, `full`                                           |
| Sombra                        |              **27,9%** (180 de 646) | `none`, `sm`, `md`, `lg`                                            |
| Borda de 1 px                 |              **80,9%** (773 de 955) | classes de largura de borda                                         |
| Camada (z-index)              |              **88,5%** (115 de 130) | 0 a 50 em dezenas                                                   |
| Duração de animação           |               **18,0%** (48 de 266) | até 250 ms                                                          |
| Altura de botão               |          **33,2%** (1.033 de 3.108) | 32, 36 ou 40 px desenhados em 1366 px                               |
| Altura de campo               |                   **0%** (0 de 161) | 32, 36 ou 40 px; hoje 44, 49 e 56                                   |
| Nome da tela igual ao do menu |                **36,6%** (26 de 71) | rótulo em `src/lib/routes.ts` contra o `h1`                         |

## 4. Espaços vazios e quebras

Uma linha por tela. "Passa: 914 px" em uma tela de 375 quer dizer que o conteúdo chega até a posição 914, medido pelo navegador. Sem esse aviso, nada passa da borda no modo normal.

| Tela                                  | 375 px                                                                                                   | 1366 px                                                                              | 1920 px                                                              | Conteúdo extremo                                                            | Vazio                                                                                  |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `/`                                   | 9.556 px; painel de IA cobre dois terços do mapa; a página rola 20 px de lado **Passa: 914 px.**         | 6.432 px; botões do topo cortados; barra de situação sobreposta **Passa: 1.530 px.** | 5.537 px; última letra do título cortada; 780 px vazios nas métricas | nomes de serviço passam do cartão da saúde do sistema                       | 4.980 px; 'Intervenção crítica' e contador vermelho sem nenhum dado                    |
| `/analises`                           | 1.799 px; ordem boa; números espaçados                                                                   | gráficos começam em y=674, abaixo da dobra                                           | números muito espalhados na largura                                  | linha do percentual some no zero por causa da escala única                  | 'Sem dados no período selecionado' correto nos gráficos, mas 'Abaixo da meta' com zero |
| `/dashboard-executivo`                | 3.363 px; tabela do fim rola de lado (461 em 297 px) **Passa: 499 px.**                                  | 2.003 px; tabela repete o topo                                                       | mesmo desenho, mais espaço vazio                                     | custo mensal invade o cartão vizinho; eixo do gráfico cortado               | 'Na meta' sem dado e 'Analisando…' para sempre                                         |
| `/sla-dashboard`                      | tempo médio e aba vazam                                                                                  | 1.627 px; 1,5 transportadora sem rolar                                               | nome e percentual ainda mais afastados                               | nome longo cabe; números sem separador de milhar                            | 'Crítico' com zero entregas e aba em branco                                            |
| `/painel-otif`                        | 2.531 px; subtítulo quebra em 4 linhas                                                                   | ranking só em y≈895, fora da primeira tela                                           | igual                                                                | custo médio passa do cartão e eixo cortado                                  | dois quadros 'Sem dados' e 'Abaixo da Meta' sem entregas                               |
| `/painel-sla`                         | 13.970 px; data quebra em 2 linhas; rótulos dos indicadores cortados                                     | 8.442 px; 3 linhas sem rolar                                                         | conteúdo com 1.358 px, mais estreito que as vizinhas                 | aviso diz '-72h restantes'                                                  | 3.922 px de painéis vazios                                                             |
| `/exportacao`                         | 3.952 px; botões de larguras diferentes                                                                  | 1 linha da prévia sem rolar                                                          | conteúdo com 1.358 px                                                | tabela cabe; 300 registros com aviso de 100 exibidos                        | botões apagados sem explicação                                                         |
| `/calendario`                         | cabe em uma tela; lista fica abaixo do calendário                                                        | cabe em uma tela                                                                     | igual, mais espaço vazio                                             | 'doca cheia' em vermelho legível                                            | igual a um calendário comum, sem aviso de mês vazio                                    |
| `/coletas`                            | etiquetas cortadas em x=493, 376 px por coleta **Passa: 531 px.**                                        | 1 coleta inteira visível, código em 3 linhas                                         | endereço RUA... com cerca de 1000 px livres                          | linha sobe para 177 px                                                      | caixa de 400 px sem botão de criar                                                     |
| `/coletas/:id`                        | abas uma por cima da outra; formulário com 550 px de largura **Passa: 531 px.**                          | blocos colados; ação fora da vista                                                   | ação em y=910                                                        | não capturado em separado                                                   | id fora da lista não mostra aviso                                                      |
| `/envios`                             | 403 px por envio, rolagem lateral até 408 px **Passa: 408 px.**                                          | nenhum envio inteiro visível                                                         | cerca de 2,7 envios visíveis                                         | nome em 3 linhas e ícone encolhe para 4 px                                  | manda importar, sem Novo envio                                                         |
| `/envios/:id`                         | tela inteira vazia **Passa: 408 px.**                                                                    | 672x117 px vazios                                                                    | 672x117 px vazios                                                    | mesma causa, imagem não aberta                                              | vazia, sem dizer que não achou                                                         |
| `/despachos`                          | 3.335 px de página, abas da janela sobrepostas                                                           | primeiro cartão em y=770                                                             | 4 cartões inteiros na primeira faixa                                 | 6.962 px de página                                                          | bom: explica e leva para Coletas                                                       |
| `/kanban-entregas`                    | 1 coluna de 9 visível, busca sem rótulo                                                                  | 3 de 9 colunas                                                                       | 4 colunas e meia de 9                                                | cartão cortado pela coluna                                                  | 9 vezes Vazio com contraste 1,22                                                       |
| `/fretes-internos`                    | trajeto em 7 linhas; formulário com 403 px de largura                                                    | 3 fretes inteiros visíveis                                                           | 8 fretes inteiros visíveis                                           | endereços em 2 linhas, sem quebra grave                                     | manda para Coletas, sem Novo frete                                                     |
| `/gestao-box`                         | rolagem lateral até 438 px; botão Fechar de 349 px **Passa: 438 px.**                                    | segunda fila de boxes cortada                                                        | cabe inteira                                                         | igual ao normal, a simulação não ocupou boxes                               | Tudo alocado sem haver entregas                                                        |
| `/ocorrencias`                        | Botão cobre os selos; lista começa em y=1.150                                                            | 1 ocorrência visível; lista em y=680                                                 | Cartões largos e vazios; linha espalhada                             | Texto longo corta em 2 linhas; sem quebra nova                              | Só a ponta do ícone aparece em y=700; sem ação                                         |
| `/ocorrencias/:id`                    | Tela cheia, metade de baixo vazia                                                                        | Janela de 672 px, conteúdo encostado nas abas                                        | Igual a 1366                                                         | não capturado                                                               | Ficha igual, só muda o fundo                                                           |
| `/logistica-reversa`                  | Título sai da tela; página de 5.088 px **Passa: 404 px.**                                                | 2 linhas visíveis; tabela em y=571                                                   | Selo de status com 210 px                                            | 300 linhas sem paginação                                                    | Frase única sem ação                                                                   |
| `/central-rastreamento`               | Abas cortadas; 1º envio em y=1.140 **Passa: 487 px.**                                                    | 0 a 1 envio visível                                                                  | Sobra largura e linha ainda tem 73 px                                | Transportadora passa de 4 linhas                                            | Pede para cadastrar, sem botão                                                         |
| `/entregas/:id` e `/rastreamento/:id` | Abas e etapas cortadas **Passa: 436 px.**                                                                | Dados úteis só em y=1.119                                                            | Coluna direita curta e muito vazio                                   | não capturado                                                               | Igual ao normal, porque a captura devolve o mesmo envio                                |
| `/rastreamento-motorista`             | Subtítulo cortado na borda **Passa: 397 px.**                                                            | Controles em duas linhas                                                             | Muito vazio abaixo                                                   | Igual ao normal até escolher pedido                                         | Lista abre em branco com 9 px                                                          |
| `/mapa-rotas`                         | Mapa com 2 px de altura                                                                                  | Faixa preta de 2.300 px abaixo do mapa                                               | Mesma faixa preta                                                    | Texto do evento cortado na borda                                            | Cartão de eventos preto e sem texto                                                    |
| `/cotacao-frete`                      | 8 abas em 4 linhas; formulário começa em y≈676 **Passa: 448 px.**                                        | Formulário em y≈510; etapas sem nome                                                 | Cerca de 500px vazios abaixo do formulário                           | Sem quebra no formulário                                                    | 0 tabelas e nenhum aviso de que a cotação não vai sair                                 |
| `/cotacao-multicanal`                 | Rolagem lateral (382px); resultados depois de todo o formulário **Passa: 382 px.**                       | Formulário em 352px com campos cortados                                              | Formulário legível, tipo de frete ainda cortado                      | Nomes com reticências, valores cabem                                        | Dois terços da tela em branco                                                          |
| `/dashboard-cotacoes`                 | Abas sobrepostas; página de 5.629px                                                                      | Tabela na terceira tela, linhas de 77px                                              | Grande espaço vazio nos blocos por trecho                            | 31.200px de página, linhas de até 285px                                     | Coluna de 725x600px em branco e vazio sem botão                                        |
| `/transportadoras`                    | Rolagem lateral (395px); dica cortada em x=-96 **Passa: 518 px.**                                        | Nenhum cartão na primeira tela **Passa: 1.487 px.**                                  | Menu visível só em parte dos cartões                                 | Nome longo sai do cartão                                                    | A captura vazia ainda trouxe 5 transportadoras; vazio lido só no código                |
| `/rotas-transportadoras`              | Terceira aba cortada sem indicação **Passa: 425 px.**                                                    | Só 2 resultados na primeira tela                                                     | Listas de estado com 746px                                           | 300 rotas agrupadas em 5 cartões, sem paginação interna                     | Mensagem sem botão                                                                     |
| `/config-frete`                       | Painel vazio de 363px abaixo da lista                                                                    | Painel direito vazio de 725x363px                                                    | Mesmo vazio, mais largo                                              | Nomes longos quebram em 2 linhas                                            | Igual ao normal, com regras padrão                                                     |
| `/gestao-rodonaves`                   | Rolagem lateral (416px); formulário em y≈1000; subabas sobrepostas **Passa: 416 px.**                    | 10 abas mais 6 subabas                                                               | Abas centralizadas e resto à esquerda                                | Sem quebra além das de largura                                              | Os 7 números continuam iguais                                                          |
| `/melhor-envio`                       | Chaves viram círculos de 44px                                                                            | Botão termina em y≈830                                                               | Volumes deixam coluna vazia à direita                                | Sem dados longos nesta aba                                                  | Igual ao normal                                                                        |
| `/integracoes-transportadoras`        | Moldura do ícone do título com 27px                                                                      | Dois avisos contraditórios no erro                                                   | Igual a 1366                                                         | Carregamento só com o cabeçalho                                             | Mesmo erro do normal                                                                   |
| `/matriz-capacidades`                 | Tabela rola de lado com a primeira coluna fixa                                                           | Cabe inteira com 10 colunas                                                          | Cabe com folga                                                       | Carregamento sem título                                                     | Erro sem título                                                                        |
| `/custos`                             | 7 indicadores empilhados em 888 px; ações e abas passam da borda (408 em 375) **Passa: 390 px.**         | Primeiro número a 328 px; cartões de 139 px; valor corta na borda; cartões colados   | Mesma estrutura, gráficos largos e listas de 100 px por linha        | Valores e eixos cortados                                                    | Molduras de gráfico sem texto                                                          |
| `/inteligencia-frete`                 | Valor cortado no cartão; abas encostadas; última coluna sob a borda                                      | Primeiro gráfico a 719 px; números centralizados                                     | Mesma ordem, muito espaço nas laterais das tabelas                   | Números da faixa se sobrepõem                                               | 'Sem dados' e tabela só com cabeçalho                                                  |
| `/conciliacao`                        | Lista ocupa a tela; detalhe abre abaixo sem levar até ele                                                | 4 de 24 conciliações visíveis; ações da tabela fora da vista                         | Metade inferior vazia com lista de 400 px                            | Selo de status e valor saem da caixa; linhas de 125 px                      | Duas mensagens lado a lado sem botão                                                   |
| `/conciliacao-automatica`             | Resultado só depois de 6 cartões; página de 5.370 px                                                     | Tabela a 660 px após executar; cabeçalho longe do número                             | Dois cartões largos com um número pequeno cada                       | Não aberto em imagem                                                        | Não aberto em imagem; pelo código o botão fica apagado sem motivo                      |
| `/faturas-transportadora`             | Indicadores empilhados tomam a tela; detalhe mais largo que a tela                                       | 2 faturas e meia visíveis; valores em posição diferente a cada linha                 | 5 faturas visíveis com grandes vãos                                  | Botões caem para a linha de baixo                                           | EmptyState bom, sem botão dentro do bloco                                              |
| `/dossie-renegociacao`                | 4 indicadores empilhados em 502 px                                                                       | Tabela a 512 px; números à esquerda                                                  | Colunas muito afastadas, difícil seguir a linha                      | Valor encosta na borda do cartão; nomes em 2 linhas                         | Mensagens curtas sem ação                                                              |
| `/alertas-custo`                      | Notificações enchem a tela; a página anda para o lado (435 em 375)                                       | Página de 4.041 px; primeiro alerta a 3.500 px                                       | Mesma lista em linhas de 1.570 px quase vazias                       | 50 notificações antes dos alertas; textos em 2 linhas                       | 'Nenhum alerta configurado' no fim, sem botão                                          |
| `/relatorios`                         | Página anda para o lado (444 em 375); rótulos da rosca cortados **Passa: 444 px.**                       | Blocos colados; status em código; cinco fatias da mesma cor                          | Mesma tela esticada                                                  | Sem quebra nova além da rosca                                               | Quatro caixas de 350 px com texto curto                                                |
| `/relatorio-pdf`                      | Cartão órfão na última fileira, por baixo da barra                                                       | Bloco cabe em uma tela; cartão órfão                                                 | Campos de 500 px para textos curtos                                  | Sem quebra                                                                  | Tela inteira some, inclusive o período                                                 |
| `/fornecedores`                       | Linha de apoio do título cortada na direita e caixa de seleção vira quadrado de 44 px **Passa: 413 px.** | Primeiro cartão começa em y=665, nenhum cartão inteiro na primeira tela              | Filtro Estado sozinho com 1420 px de largura                         | Ícones do cartão encolhem para 6 a 8 px e nome corta sem dica               | Aviso de lista vazia aparece em y=755, quase fora da tela, abaixo de 4 números zerados |
| `/clientes`                           | Balão de dica sai da tela e perde o botão de fechar **Passa: 449 px.**                                   | Botões do topo quebram em duas linhas e a lista começa depois de y=640               | Filtros esticados e cartões com muito espaço vazio                   | Horário de entrega invade o cartão vizinho                                  | Vazio feito à mão, abaixo de números zerados                                           |
| `/importacao-massa`                   | Botão do modelo vira ícone sem nome e ícones das abas encolhem                                           | Etapas 2, 3 e 4 sem nome; metade direita vazia                                       | Trilha de etapas para 400 px antes do fim do cartão                  | Abas e histórico aguentam                                                   | Histórico some por completo, sem aviso                                                 |
| `/automacao-regras`                   | Chave liga e desliga vira círculo de 44 px                                                               | Só 4 regras na primeira tela, linhas de 102 px                                       | Texto à esquerda e ações a mais de 1200 px                           | Nome comprido empurra os botões                                             | Vazio claro nas regras; histórico abre em Somente falhas                               |
| `/ranking`                            | Moedas escondidas e pódio ocupa a tela                                                                   | Primeira linha da lista só em y=1050                                                 | Pódio com 640 px vazios de cada lado                                 | Números sem ponto de milhar                                                 | Estado vazio troca a tela inteira e tira as abas de período (visto no código)          |
| `/conquistas`                         | Abas passam 8 px da largura e a tela anda para o lado                                                    | 3 colunas de números soltos e cartões a partir de y=631                              | Cartões largos com pouco texto                                       | Terceira linha da descrição aparece cortada ao meio; XP sem ponto de milhar | Hoje: 7 conquistas bloqueadas, tudo apagado a 60%                                      |
| `/loja`                               | Abas medem 670 px e a tela toda anda para o lado **Passa: 665 px.**                                      | Dois filtros sem nome; cartões a partir de y=557                                     | Preço e botão a 440 px de distância                                  | Descrição sem limite estica o cartão para 6 linhas                          | Hoje: 7 prêmios, só 1 ao alcance                                                       |
| `/notificacoes`                       | Caixa de seleção vira quadrado branco de 44 px                                                           | 4 blocos antes da lista, que começa em y=515                                         | Lixeira a 1200 px do texto                                           | Aguenta bem, texto limitado a duas linhas                                   | Vazio com uma linha apagada, sem explicação                                            |
| `/pendencias`                         | Bem resolvido                                                                                            | Bem resolvido                                                                        | Aviso com 1600 px de largura para duas linhas                        | Igual ao normal, fila fica no aparelho                                      | Claro e bem escrito                                                                    |
| `/perfil`                             | Nome e telefone lado a lado com 148 px cada                                                              | Rótulo Email encosta no campo de cima                                                | Campos com 500 px e metade da tela vazia                             | Não há captura                                                              | Igual ao normal                                                                        |
| `/configuracoes`                      | Situação da integração escondida e balão de dica cortado **Passa: 407 px.**                              | 4 integrações ocupam 400 px                                                          | Nome à esquerda e botão a 1300 px                                    | Não há captura                                                              | Igual ao normal, tudo Pendente                                                         |
| `/gerenciamento-usuarios`             | Subtítulo passa da borda (425 de 375 px) e os 3 cartões vêm antes da lista **Passa: 425 px.**            | Só 1 linha de usuário visível                                                        | Mesma pilha, com sobra lateral                                       | Nomes longos quebram bem; papéis empilhados aumentam a linha                | Texto Nenhum usuário encontrado, sem orientação                                        |
| `/seguranca`                          | 12 abas viram ícones sem nome                                                                            | Abas em 2 linhas e 8 indicadores de 160 px                                           | Cartão da nota com metade vazia                                      | Sem quebra                                                                  | 0 sessão(ões), 0 dispositivo(s)                                                        |
| `/webhooks`                           | Abas cortadas (466 de 375 px) **Passa: 466 px.**                                                         | 2 cartões por tela; página de 8.819 px                                               | Igual, com linhas muito largas                                       | 79.256 px sem páginas                                                       | Quatro vazios com desenhos diferentes                                                  |
| `/aprovacao-reset-senha`              | 3 cartões empilhados antes da lista; 4.241 px                                                            | 2 linhas visíveis; pendentes misturados                                              | Igual                                                                | 21.397 px sem páginas                                                       | Texto simples                                                                          |
| `/auditoria`                          | Subtítulo passa da borda (393 de 375 px) **Passa: 393 px.**                                              | Aviso fixo de 84 px antes do conteúdo                                                | Cartões muito largos e baixos                                        | Ícone do alerta encolhe                                                     | Nenhuma mensagem: a tela termina no título                                             |
| `/lixeira`                            | 20.413 px de rolagem                                                                                     | 5 linhas visíveis de 125                                                             | Ação no meio da tabela, longe do nome                                | 34.902 px                                                                   | Bom: usa EmptyState                                                                    |
| `/admin/saude-banco`                  | 32.376 px; Exportar CSV no limite **Passa: 382 px.**                                                     | 19.464 px de página                                                                  | Igual                                                                | 47.525 px                                                                   | Erro e vazio aparecem juntos; cartão de tarefas fica em branco                         |
| `/documentacao-api`                   | Endereço quebra em coluna de 2 letras; 5.104 px                                                          | Abas coladas na busca                                                                | Grande vazio entre endereço e descrição                              | Dados fixos, sem variação                                                   | Busca sem resultado não mostra mensagem                                                |
| `/admin/telemetria`                   | Página estoura: 771 de 375 px **Passa: 752 px.**                                                         | Blocos colados uns nos outros                                                        | Conteúdo preso ao meio, com sobra de cerca de 255 px de cada lado    | 20.914 px                                                                   | Indicadores vermelhos com valor 0                                                      |
| `/admin/banco-externo`                | Botão coberto por aviso                                                                                  | Formulário inteiro cabe                                                              | Campos de 740 px para textos curtos                                  | Igual ao normal                                                             | Igual ao normal                                                                        |
| `/limite-requisicoes`                 | 2.483 px, legível                                                                                        | Registros só em 1.363 px, em caixa de 300 px                                         | Coluna direita com cerca de 450 px vazios                            | Textos longos passam da linha                                               | Tabela só com cabeçalho e 290 px em branco                                             |
| `/admin/adr`                          | 9.117 px; situação separada do título                                                                    | 3 decisões por tela, 220 px cada                                                     | Igual, linhas muito largas                                           | 92.892 px                                                                   | Texto simples, sem botão                                                               |
| `/admin/portao-qualidade`             | Título colado no subtítulo; 4 cartões empilhados                                                         | Duas caixas vazias somam cerca de 780 px                                             | Igual                                                                | Igual ao normal                                                             | Tabelas só com cabeçalho                                                               |
| `/admin/barramento-eventos`           | Botão de atualizar solto no meio                                                                         | Conteúdo recuado 28 px em relação ao título                                          | Igual                                                                | Igual ao normal                                                             | Não visto: a leitura falha no ambiente                                                 |
| `/admin/parametros-negocio`           | Legível                                                                                                  | 3 parâmetros por tela, 125 px cada                                                   | Coluna de 784 px no meio                                             | Descrição longa quebra bem                                                  | Lista sempre preenchida no ambiente                                                    |
| `/admin/organizacoes`                 | Botão Criar fica sem alinhamento com o campo                                                             | 5 linhas visíveis; três margens diferentes                                           | Coluna de 896 px no meio                                             | Código longo quebra em 2 linhas                                             | Bom: usa EmptyState e explica                                                          |
| `/mapa`                               | Boa lista; ícone Copiar link solto                                                                       | 6 nomes cortados para caber o endereço                                               | Boa                                                                  | Captura pegou o carregamento                                                | Não depende de dados                                                                   |
| `/auth`                               | Só o formulário; h1 escondido; olho extra abaixo do campo                                                | Vitrine passa da altura e corta o depoimento; Voltar sobre o logotipo                | Cerca de 700 px vazios entre vitrine e cartão                        | Não se aplica: sem dado                                                     | Não se aplica: sem dado                                                                |
| `/reset-password`                     | Cartão ocupa a largura; cadeados ausentes                                                                | Cartão central; título colado no subtítulo                                           | Cartão central com muito vazio, aceitável                            | Não se aplica                                                               | Não se aplica                                                                          |
| `/rastrear`                           | Campo e botão lado a lado; texto de exemplo cortado                                                      | Metade de baixo vazia                                                                | Coluna de 560 px no centro, resto vazio                              | Não se aplica sem código                                                    | Código não encontrado com aviso claro                                                  |
| `/rastrear/:trackingCode`             | Situação quebra em 4 linhas                                                                              | Histórico em meia coluna; aviso de erro técnico em inglês                            | Igual a 1366, com laterais vazias                                    | Destino cortado com reticências e sem dica                                  | Aviso de não encontrado                                                                |
| página não encontrada                 | h1 com 16 px, do tamanho do corpo                                                                        | 404 com 11 px; lupa ausente                                                          | Coluna central, resto vazio                                          | Não se aplica                                                               | Busca sem resultado tem texto de ajuda                                                 |
| casca (cabeçalho, menu, avisos)       | Avisos cobrem a barra; botão de 72 px cobre a lista; painéis passam da borda                             | 233 px de cabeçalho fora da tela; 28 px para o menu principal                        | Cabe, mas título cortado; menu principal com 172 px                  | XP 9.999.999 alarga ainda mais o cabeçalho                                  | Avisos vazios com texto em inglês                                                      |

Resumo das quebras medidas (endereços em que algum conteúdo passa da borda): 375 px, 30 no normal e 30 no extremo;
1366 px, 2 e 9; 1920 px, 0 e 6. O Kanban rola de lado por desenho e não conta como quebra.

## 5. Na cadeira do usuário (Fase 2)

### 5.1 Percurso das tarefas frequentes

Perguntas: (1) sabe o que fazer? (2) enxerga onde clicar? (3) entende o controle? (4) vê que deu certo?

| Tarefa                         |  1  |  2  |  3  |       4        | Causa visual                                                                                                   |
| ------------------------------ | :-: | :-: | :-: | :------------: | -------------------------------------------------------------------------------------------------------------- |
| O1 Ver o que precisa sair hoje | não | não | não |      não       | os 4 indicadores do dia ficam depois de 2,4 telas de rolagem; o alerta não abre o item; Atualizar não confirma |
| O2 Abrir uma coleta            | não | não | não |      sim       | "Nova coleta" sem fundo; formulário com nomes inventados e 550 px de largura em tela de 375                    |
| O3 Avançar uma coleta          | não | não | não |      sim       | a próxima ação está no fim da rolagem da janela; abas em jargão                                                |
| O4 Conferir o material         | sim | não | sim |      sim       | dois botões iguais lado a lado; abas escritas uma sobre a outra no celular                                     |
| O5 Cadastrar e despachar envio | não | não | não |      sim       | "Novo envio" com contraste 1,05:1; "Prosseguir" não diz para onde; a fila começa fora da tela                  |
| O6 Guardar no box              | não | não | não |      sim       | alocar em box escolhido só arrastando; "Smart Allocate"                                                        |
| O7 Registrar ocorrência        | sim | não | não |      não       | "Nova" sem fundo; a linha não abre a ficha; o aviso não diz qual ocorrência                                    |
| O8 Achar um envio              | sim | sim | não |      não       | em 1366×768 cabe no máximo 1 envio; dois filtros com o mesmo sentido                                           |
| C1 Cotar um frete              | não | não | sim |      não       | "Calcular" parece texto solto e fica longe dos campos; erro só em aviso que some                               |
| C2 Cotar em várias             | não | não | não |      sim       | botão de busca a 1.317 px do topo; "Nexus Blast" não diz que envia pedidos                                     |
| C3 Ver respostas               | sim | não | sim |      sim       | a tabela começa a 1.836 px do topo                                                                             |
| C4 Consultar transportadora    | não | não | não |      sim       | título "Gestão Malha"; o menu de ações some do cartão em 1366 e 375                                            |
| C5 Rodonaves e Melhor Envio    | sim | não | não |      não       | botão fora da tela em 768 px; CEP inválido não responde nada                                                   |
| F1 Conferir fatura             | sim | não | não |      não       | 5 botões iguais no detalhe; mudar situação não avisa                                                           |
| F2 Conciliar                   | não | não | não |      sim       | "Finalizar" escondido nos três pontos; Diferença fora da vista                                                 |
| F3 Acompanhar custo            | não | sim | não |      não       | com o período padrão a tela não termina de carregar                                                            |
| F4 Preparar renegociação       | não | sim | sim | não verificado | mesma causa da F3                                                                                              |
| F5 Achar frete abusivo         | não | não | não |      não       | 8 indicadores e 7 abas antes da lista; botão que abre a própria aba                                            |
| G1 Ver o prazo                 | sim | não | não |      não       | a linha de vencimento não abre o item                                                                          |
| G2 Comparar transportadoras    | sim | sim | não |      sim       | "Malha Ativa" e "Fluxo Total"                                                                                  |
| G3 Ver resultado do mês        | não | sim | não |      sim       | etiqueta diz "Abaixo" quando o valor passou do limite                                                          |
| G4 Tirar relatório             | sim | não | não |      sim       | dois controles para a mesma escolha; o botão fica no meio                                                      |
| G5 Consultar cliente           | não | não | não |      sim       | os dois filtros mostram apenas "TODOS"; clicar no nome copia                                                   |
| A1 Ajustar acesso              | não | não | não |      sim       | título "Identity Nexus"; botões sem contorno; "Role"                                                           |
| A2 Aprovar troca de senha      | sim | sim | sim |      sim       | pendentes misturados com os já decididos                                                                       |
| A3 Ver quem mudou o quê        | sim | sim | não |      sim       | "Nexus Decision Audit", "Live Monitoring Active"                                                               |
| A4 Restaurar item              | sim | sim | sim |      sim       | lista longa, sem busca                                                                                         |
| A5 Ajustar regra de frete      | não | não | não |      sim       | título em inglês; os nomes não parecem clicáveis                                                               |
| P1 Cliente vê o pedido         | não | não | não |      sim       | situação em 17,5 px; títulos do histórico a 1,24:1                                                             |

Só 2 das 29 tarefas (A2 e A4) passam nas quatro perguntas. As duas ficam na área de administração.

### 5.2 As 10 heurísticas de Nielsen

| Heurística                      | Situação    | Prova principal                                                                                       |
| ------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------- |
| 1. Estado do sistema visível    | fraca       | Atualizar sem retorno; Custos e Dossiê sem fim de carga (`src/pages/CustosDashboard.tsx:149`)         |
| 2. Linguagem do mundo real      | muito fraca | 45 de 71 títulos diferentes do menu; vocabulário inventado em 46 arquivos                             |
| 3. Controle e liberdade         | média       | há desfazer na exclusão; filtros se perdem ao voltar em Ocorrências (`src/pages/Ocorrencias.tsx:244`) |
| 4. Consistência e padrões       | muito fraca | 6 tamanhos de título, 27 alturas de botão, 19 raios, 143 sombras                                      |
| 5. Prevenção de erro            | média       | falta confirmação em remover comprovante, fatura, cotação salva e regra                               |
| 6. Reconhecer em vez de lembrar | fraca       | filtros que só dizem "TODOS"; ícones sem nome; ações que só aparecem com o mouse                      |
| 7. Eficiência                   | fraca       | nenhuma tabela com 8 linhas à vista em notebook                                                       |
| 8. Estética e minimalismo       | muito fraca | início com 25 botões primários; 68 de 73 telas com texto acima do teto                                |
| 9. Reconhecer e corrigir erro   | fraca       | 47 avisos de erro sem saída; erro em aviso que some, longe do campo                                   |
| 10. Ajuda                       | média       | dicas e atalhos existem, mas a dica cobre a lista e o texto é técnico                                 |

### 5.3 Achados por tela

O que chama atenção primeiro, contra o que a pessoa procura. As etapas citadas estão no plano.

| Tela                              | A pessoa procura                                                  | Salta primeiro                                                       | Carregando, vazio e erro                                                                   | Etapas                                                                                                           |
| --------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| /                                 | O que está atrasado, quantos envios em curso e o que fazer agora. | O nome do produto em 52,5 px e o bloco de pontos.                    | erro em 1 de 4 consultas derruba a página inteira; gráfico preto sem aviso                 | E005, E006, E021, E022, E024, E043, E068, E069, E075, E076, E077, E078, E079, E116, E117, E118                   |
| /analises                         | Se o prazo e o custo melhoraram no período.                       | O título e a fileira de números soltos.                              | carregando com ícone girando; erro toma a página                                           | só as gerais                                                                                                     |
| /dashboard-executivo              | Se as metas do mês estão sendo cumpridas.                         | O botão da IA.                                                       | carregando só um ícone central; erro com repetição                                         | E124, E148                                                                                                       |
| /sla-dashboard                    | Quais transportadoras cumprem o prazo.                            | Título de 42 px e os quatro números coloridos.                       | erro com repetição; ranking tem vazio bom                                                  | E043, E124                                                                                                       |
| /painel-otif                      | Ranking das transportadoras por entrega no prazo.                 | Título de 52,5 px.                                                   | carregando com alvo girando; erro com repetição                                            | E043, E066                                                                                                       |
| /painel-sla                       | O que vence ou já venceu.                                         | Botão 'Configurar metas'.                                            | carregando só 'Carregando…'; vazio de uma linha                                            | E085, E136                                                                                                       |
| /exportacao                       | Baixar os dados do período.                                       | Botão 'Atualizar prévia'.                                            | carregando 'Carregando…'; erro recarrega a página                                          | E066                                                                                                             |
| /calendario                       | O que chega e sai hoje e nesta semana.                            | Título de 52,5 px.                                                   | carregando com ícone; erro recarrega a página                                              | E043, E105                                                                                                       |
| /coletas                          | as coletas de hoje e as atrasadas                                 | título de 42 px, os blocos de número e o selo ciano                  | espera troca a página toda; erro recarrega a página                                        | E007, E010, E052, E065, E092, E108, E125, E133, E134                                                             |
| /coletas/:id                      | o que falta fazer e os dados da retirada                          | topo de 230 px e etiqueta laranja LALAMOVE_ACTIVE                    | documentos sempre dizem nenhum anexado                                                     | E008, E052, E071, E081, E109, E141                                                                               |
| /envios                           | um envio pelo número ou cliente                                   | ENVIOS DE ELITE com 52,5 px e o selo ciano                           | espera em esqueleto; erro com tentar de novo                                               | E002, E009, E054, E055, E065, E093, E108, E119, E135                                                             |
| /envios/:id                       | cliente, endereço, comprovante e NF                               | uma janela vazia                                                     | sem espera, sem erro e sem não encontrado                                                  | E002                                                                                                             |
| /despachos                        | o que precisa sair hoje e o que está vencido                      | 4 blocos coloridos com números repetidos                             | espera com texto inventado; erro com tentar de novo                                        | E008, E052, E070, E080, E081, E107, E109, E135                                                                   |
| /kanban-entregas                  | em que etapa está cada entrega                                    | 10/10 no título e as colunas vazias                                  | espera com círculo; erro recarrega a página                                                | E015, E109, E125, E135                                                                                           |
| /fretes-internos                  | fretes pendentes e em trânsito                                    | etiquetas coloridas e emojis                                         | espera com círculo; erro com tentar de novo                                                | E052, E063, E108                                                                                                 |
| /gestao-box                       | um box livre para a carga                                         | título de 52,5 px                                                    | falha de leitura vira 16 boxes livres                                                      | E111, E135                                                                                                       |
| /ocorrencias                      | Ocorrências pendentes e o próximo passo de cada uma               | 4 cartões de indicador com números grandes                           | Carregando com esqueleto (bom); erro troca a página inteira                                | E026, E038, E055, E059, E067, E086, E112, E127, E130, E145                                                       |
| /ocorrencias/:id                  | O que houve, com qual entrega e o que fazer                       | Cinco botões de contato iguais                                       | Sem carregando e sem "não encontrada"                                                      | E072                                                                                                             |
| /logistica-reversa                | Devoluções em aberto e em que ponto estão                         | Título de 52 px                                                      | Carregando com esqueleto; erro recarrega a página                                          | E015, E029, E065                                                                                                 |
| /central-rastreamento             | Onde está um envio e quais estão atrasados                        | "Atrasados 24" repetido 5 vezes                                      | Ícone girando; erro recarrega a página                                                     | E011, E015, E035, E062, E063, E065, E082, E083, E110                                                             |
| /entregas/:id e /rastreamento/:id | Onde está, quando chega e se atrasou                              | Barra "15% COMPLETO" e mapa                                          | Carregando em tela cheia; não encontrado com termos técnicos                               | E011, E073, E087, E137                                                                                           |
| /rastreamento-motorista           | Onde está o motorista do pedido                                   | Título "Telemetria Viva"                                             | Sem estado de erro dos pedidos                                                             | só as gerais                                                                                                     |
| /mapa-rotas                       | Entregas no mapa                                                  | Título de 63 px em duas linhas                                       | Ícone girando; erro recarrega a página                                                     | E027, E028                                                                                                       |
| /cotacao-frete                    | O frete mais barato para um destino e peso                        | O título de 52,5px                                                   | Carregando e erro existem; erro recarrega a página inteira                                 | E019, E035, E038, E045, E052, E059, E088, E130                                                                   |
| /cotacao-multicanal               | Pedir preço a várias transportadoras e comparar                   | O aviso técnico e o título 'Freight Command'                         | Carregando com esqueleto; aviso de integração em linguagem técnica                         | E019, E032, E045, E142                                                                                           |
| /dashboard-cotacoes               | A cotação que ainda precisa de resposta ou escolha                | O comparativo por trecho                                             | Carregando com frase em maiúsculas; erro com ErrorState                                    | E096                                                                                                             |
| /transportadoras                  | Situação e contato de uma transportadora                          | O título 'Gestão Malha'                                              | Erro recarrega a página inteira                                                            | E016, E045, E052, E054, E055, E089, E138                                                                         |
| /rotas-transportadoras            | Quem atende uma rota e por quanto                                 | O cartão de busca                                                    | Erro com ErrorState; carregando existe                                                     | E052, E101                                                                                                       |
| /config-frete                     | Acesso, regiões e regra de uma transportadora                     | O título 'Nexus Freight Config'                                      | Aba Automação com cartões brancos ilegíveis                                                | E015, E045, E052                                                                                                 |
| /gestao-rodonaves                 | Rastrear uma nota ou pedir coleta na Rodonaves                    | O título e os 7 números                                              | Erro técnico em inglês e sem acento na aba Conta                                           | E030, E045, E052, E094                                                                                           |
| /melhor-envio                     | Preço do Melhor Envio e gerar etiqueta                            | As duas trilhas e o selo de ambiente                                 | Erros das abas são claros e iguais entre si                                                | E095                                                                                                             |
| /integracoes-transportadoras      | Saber se cada integração está funcionando                         | A faixa vermelha de erro                                             | Sucesso visto com resposta simulada da função                                              | só as gerais                                                                                                     |
| /matriz-capacidades               | O que cada transportadora faz                                     | O cartão de erro sem título                                          | Sucesso visto com resposta simulada da função                                              | só as gerais                                                                                                     |
| /custos                           | Quanto gastei de frete e com quem                                 | Título em maiúsculas e R$ 0,00                                       | Carregando: 7 círculos e zeros. Vazio: só Por Cliente. Erro: existe, com recarga da página | E024, E052, E097, E098, E121, E123, E143, E148                                                                   |
| /inteligencia-frete               | Onde o frete está caro e quanto dá para economizar                | Faixa preta com brilho verde                                         | Carregando: círculo. Vazio: texto curto. Erro: recarga da página                           | E052, E102, E123                                                                                                 |
| /conciliacao                      | O que não bateu entre fatura e sistema                            | Cartões coloridos com ícones pulando                                 | Vazio e carregando simples; erro com recarga da página                                     | E066, E090, E091, E104, E113, E128                                                                               |
| /conciliacao-automatica           | Quantos itens bateram e quais não                                 | Título em maiúsculas; depois de executar, o cartão branco de R$ 0,00 | Carregando: círculo com texto espaçado. Erro: sem ação de tentar de novo                   | E066, E113                                                                                                       |
| /faturas-transportadora           | Qual fatura venceu e quanto pagar                                 | Bordas vermelhas e selos de vencida                                  | Carregando: texto. Vazio: ok. Erro: sem ação                                               | E017, E042, E058, E066, E100, E103, E114, E119, E139                                                             |
| /dossie-renegociacao              | Quem cobra mais e quem atrasa                                     | R$ 0,00 e círculo girando                                            | Carregando: círculo e zeros. Vazio: texto. Erro: recarga da página                         | E024, E066, E121, E146                                                                                           |
| /alertas-custo                    | Qual limite estourou                                              | Lista longa de notificações                                          | Carregando: círculo. Vazio: texto. Erro: recarga da página                                 | E123                                                                                                             |
| /relatorios                       | Quantas coletas e envios no período                               | 'Métricas Nexus' em 52 px                                            | Carregando: círculo. Vazio: texto. Erro: recarga da página                                 | E050, E052, E147                                                                                                 |
| /relatorio-pdf                    | Qual relatório baixar                                             | Indicadores soltos no topo                                           | Carregando troca a tela inteira. Vazio prende a pessoa. Erro sem ação                      | E031, E121                                                                                                       |
| /fornecedores                     | o fornecedor, o telefone e se há coleta pendente                  | título "Supply Matrix" de 52,5 px                                    | Carregando com esqueleto e erro com nova tentativa; vazio feito à mão                      | E044, E054, E056, E057, E063, E084, E099, E120                                                                   |
| /clientes                         | o cliente, o contato e o horário de entrega                       | título "Base Clientes" de 52,5 px e balão de dica sobre os cartões   | Carregando com esqueleto e erro com nova tentativa                                         | E025, E035, E038, E044, E054, E055, E056, E057, E059, E060, E063, E067, E084, E099, E119, E120, E131, E144, E145 |
| /importacao-massa                 | onde soltar a planilha e qual modelo usar                         | cartão de etapas com 176 px quase vazio                              | Histórico não tem carregando, vazio nem erro                                               | E019, E042, E052, E060, E144                                                                                     |
| /automacao-regras                 | quais regras estão ligadas e se falharam                          | títulos repetidos e lixeiras vermelhas                               | Carregando só com texto                                                                    | E056, E120                                                                                                       |
| /ranking                          | a própria posição e quem está à frente                            | pódio de 306 px com nomes cortados                                   | Carregando sem título; erro recarrega a página inteira                                     | E057, E120, E148                                                                                                 |
| /conquistas                       | o que já ganhou e o que falta                                     | cartões com borda branca grossa                                      | Busca sem resultado deixa a área em branco                                                 | E057, E120                                                                                                       |
| /loja                             | o que dá para resgatar com as moedas                              | ícones coloridos e saldo de moedas                                   | Carregando sem título; busca vazia sem limpar filtros                                      | E057, E120                                                                                                       |
| /notificacoes                     | o que é novo e precisa de ação                                    | caixa azul em volta do botão                                         | Carregando só com roda; erro com nova tentativa                                            | E056, E057, E120, E145                                                                                           |
| /pendencias                       | se algo ficou sem enviar                                          | caixa azul do botão desativado                                       | Lista com itens não foi vista em imagem                                                    | E042, E130                                                                                                       |
| /perfil                           | trocar nome, telefone, foto e senha                               | boneco grande e solto                                                | Aviso de alterações não salvas existe                                                      | E052                                                                                                             |
| /configuracoes                    | ligar avisos e ver se as integrações funcionam                    | título "Nexus Hub" de 52,5 px                                        | Balão de dica cobre a área de baixo                                                        | E044, E052, E056                                                                                                 |
| /gerenciamento-usuarios           | Achar uma pessoa e mudar o papel dela                             | Identity Nexus em 52,5 px                                            | Carregando é um giro no meio; erro recarrega o site inteiro                                | E015, E058, E062, E066, E106, E140                                                                               |
| /seguranca                        | Saber se a conta está protegida e o que falta                     | Cyber Security em 52,5 px                                            | Falha de leitura não aparece; carregando não tem a forma da tela                           | E015, E019, E106, E140                                                                                           |
| /webhooks                         | Ver se os avisos automáticos estão funcionando                    | Event Gate em 52,5 px                                                | Erro cita tabela do banco                                                                  | E052, E058, E106, E140                                                                                           |
| /aprovacao-reset-senha            | Resolver os pedidos pendentes                                     | O título em maiúsculas                                               | Erro de leitura não é tratado                                                              | E015, E019, E066                                                                                                 |
| /auditoria                        | Descobrir quem fez o quê e quando                                 | Auditoria em 52,5 px                                                 | Erro de leitura igual a vazio                                                              | E106                                                                                                             |
| /lixeira                          | Achar e devolver um registro excluído                             | O seletor com contorno ciano                                         | Erro e carregando prontos                                                                  | E035, E042, E058, E062, E066, E148                                                                               |
| /admin/saude-banco                | Saber se o banco está bem                                         | Textos vermelhos de erro                                             | Mais de 30 erros em texto vermelho solto                                                   | E066, E106, E148                                                                                                 |
| /documentacao-api                 | Achar um endereço e copiar                                        | Os quatro números sem cartão                                         | Sem carregamento                                                                           | E052, E140                                                                                                       |
| /admin/telemetria                 | Ver o que está lento ou com erro                                  | Telemetria Nexus em 52,5 px                                          | Tabela com carregando; gráfico sem dado fica em branco                                     | E052, E058, E066, E106, E140                                                                                     |
| /admin/banco-externo              | Consultar uma tabela                                              | O subtítulo colado no título                                         | Bons: erro, vazio e carregando existem                                                     | E106                                                                                                             |
| /limite-requisicoes               | Ver quem está sendo bloqueado                                     | O título em inglês                                                   | Erro tratado; vazio não                                                                    | E119, E140                                                                                                       |
| /admin/adr                        | Ler uma decisão técnica                                           | A caixa Decisão com contorno branco                                  | Erro recarrega o site inteiro                                                              | só as gerais                                                                                                     |
| /admin/portao-qualidade           | Saber se o código está dentro do limite                           | Dois blocos vazios                                                   | Erro manda rodar comando                                                                   | E058, E106, E119, E140                                                                                           |
| /admin/barramento-eventos         | Ver evento parado e reenviar                                      | Os textos vermelhos                                                  | Erro é texto vermelho com 3 frases                                                         | E058, E106                                                                                                       |
| /admin/parametros-negocio         | Mudar um valor de regra                                           | Código do parâmetro em letra de máquina                              | Erro é texto simples                                                                       | E106                                                                                                             |
| /admin/organizacoes               | Criar organização e ver quem está em cada                         | O título                                                             | Erro é texto simples                                                                       | E058, E106                                                                                                       |
| /mapa                             | Achar uma tela perdida                                            | Os grupos                                                            | Busca sem resultado usa EmptyState                                                         | E015, E140                                                                                                       |
| /auth                             | onde digitar e-mail e senha                                       | o slogan de 63 px                                                    | Carregando: só um giro. Erro de campo: maiúsculas, sem ligação. Erro de acesso: só aviso   | E012, E122, E132                                                                                                 |
| /reset-password                   | se o link vale e onde pôr a senha nova                            | o ícone de 64 px                                                     | Carregando sem texto; link vencido sem saída útil; sucesso sem botão                       | E015                                                                                                             |
| /rastrear                         | o campo do código                                                 | o ícone da caixa e o título                                          | Carregando "Sincronizando..."; erro de servidor vira "não encontrado"                      | E015, E018, E074, E115                                                                                           |
| /rastrear/:trackingCode           | onde está a entrega e quando chega                                | os dois botões quase pretos                                          | Erro técnico "reading rest" mostrado ao cliente                                            | E018, E115                                                                                                       |
| página não encontrada             | para onde ir agora                                                | o ícone sobre o título                                               | Sem menu do sistema em volta                                                               | E015                                                                                                             |
| casca                             | em que tela está e como ir para outra                             | a faixa preta no topo e a pilha de avisos                            | Sem conexão cobre o cabeçalho e diz "0 operações"                                          | E001, E003, E004, E012, E013, E014, E020, E023, E048, E053, E126, E129                                           |

Etapas gerais, que mudam todas as telas: E001, E003, E004, E012, E013, E014, E020, E023, E033, E034, E036, E037, E039, E040, E041, E046, E047, E048, E049, E051, E053, E061, E064, E126, E129, E149.

### 5.4 Quanto dá para confiar nos achados

Foram levantados 405 achados. Uma segunda revisão, feita para derrubar cada um, abriu o código, repetiu as buscas e mediu de novo parte das telas:
61 ficaram como estavam, 334 tiveram texto, número ou solução corrigidos, 3 caíram e 7 eram defeito de regra ou dado e foram para "Fora de escopo".

## 6. Cobertura

### 6.1 Endereços

96 endereços no roteador (`src/lib/rotasComElemento.ts`): 78 com tela, todos auditados, e 18 endereços antigos que só redirecionam.

| Endereço                       | Tipo de tela | Arquivo                                          | Auditado | Visto na tela    |
| ------------------------------ | ------------ | ------------------------------------------------ | :------: | ---------------- |
| `/auth`                        | formulário   | `src/pages/Auth.tsx`                             |   sim    | 375, 1366 e 1920 |
| `/`                            | painel       | `src/pages/Index.tsx`                            |   sim    | 375, 1366 e 1920 |
| `/fretes-internos`             | lista        | `src/pages/FretesInternos.tsx`                   |   sim    | 375, 1366 e 1920 |
| `/fornecedores`                | lista        | `src/pages/Fornecedores.tsx`                     |   sim    | 375, 1366 e 1920 |
| `/clientes`                    | lista        | `src/pages/Clientes.tsx`                         |   sim    | 375, 1366 e 1920 |
| `/ocorrencias`                 | lista        | `src/pages/Ocorrencias.tsx`                      |   sim    | 375, 1366 e 1920 |
| `/ocorrencias/:id`             | detalhe      | `src/pages/Ocorrencias.tsx`                      |   sim    | 375, 1366 e 1920 |
| `/envios`                      | lista        | `src/pages/Envios.tsx`                           |   sim    | 375, 1366 e 1920 |
| `/envios/:id`                  | detalhe      | `src/pages/Envios.tsx`                           |   sim    | 375, 1366 e 1920 |
| `/coletas`                     | lista        | `src/pages/Coletas.tsx`                          |   sim    | 375, 1366 e 1920 |
| `/coletas/:id`                 | detalhe      | `src/components/coletas/PickupDetailsDialog.tsx` |   sim    | 375, 1366 e 1920 |
| `/transportadoras`             | lista        | `src/pages/Transportadoras.tsx`                  |   sim    | 375, 1366 e 1920 |
| `/despachos`                   | painel       | `src/pages/Despachos.tsx`                        |   sim    | 375, 1366 e 1920 |
| `/relatorios`                  | painel       | `src/pages/Relatorios.tsx`                       |   sim    | 375, 1366 e 1920 |
| `/conquistas`                  | vitrine      | `src/pages/Conquistas.tsx`                       |   sim    | 375, 1366 e 1920 |
| `/ranking`                     | painel       | `src/pages/Ranking.tsx`                          |   sim    | 375, 1366 e 1920 |
| `/configuracoes`               | configuração | `src/pages/Configuracoes.tsx`                    |   sim    | 375, 1366 e 1920 |
| `/perfil`                      | formulário   | `src/pages/Profile.tsx`                          |   sim    | 375, 1366 e 1920 |
| `/gestao-box`                  | painel       | `src/pages/GestaoBox.tsx`                        |   sim    | 375, 1366 e 1920 |
| `/sla-dashboard`               | painel       | `src/pages/SLADashboard.tsx`                     |   sim    | 375, 1366 e 1920 |
| `/calendario`                  | lista        | `src/pages/CalendarioLogistico.tsx`              |   sim    | 375, 1366 e 1920 |
| `/cotacao-frete`               | formulário   | `src/pages/CotacaoFrete.tsx`                     |   sim    | 375, 1366 e 1920 |
| `/custos`                      | painel       | `src/pages/CustosDashboard.tsx`                  |   sim    | 375, 1366 e 1920 |
| `/alertas-custo`               | configuração | `src/pages/AlertasCusto.tsx`                     |   sim    | 375, 1366 e 1920 |
| `/dossie-renegociacao`         | painel       | `src/pages/DossieRenegociacao.tsx`               |   sim    | 375, 1366 e 1920 |
| `/mapa-rotas`                  | mapa         | `src/pages/MapaRotas.tsx`                        |   sim    | 375, 1366 e 1920 |
| `/rastreamento-motorista`      | mapa         | `src/pages/RastreamentoMotorista.tsx`            |   sim    | 375, 1366 e 1920 |
| `/notificacoes`                | lista        | `src/pages/Notificacoes.tsx`                     |   sim    | 375, 1366 e 1920 |
| `/pendencias`                  | lista        | `src/pages/Pendencias.tsx`                       |   sim    | 375, 1366 e 1920 |
| `/analises`                    | painel       | `src/pages/Analytics.tsx`                        |   sim    | 375, 1366 e 1920 |
| `/loja`                        | vitrine      | `src/pages/LojaRecompensas.tsx`                  |   sim    | 375, 1366 e 1920 |
| `/conciliacao`                 | detalhe      | `src/pages/ConciliacaoFinanceira.tsx`            |   sim    | 375, 1366 e 1920 |
| `/faturas-transportadora`      | lista        | `src/pages/FaturasTransportadora.tsx`            |   sim    | 375, 1366 e 1920 |
| `/rotas-transportadoras`       | lista        | `src/pages/RotasTransportadoras.tsx`             |   sim    | 375, 1366 e 1920 |
| `/logistica-reversa`           | lista        | `src/pages/LogisticaReversa.tsx`                 |   sim    | 375, 1366 e 1920 |
| `/gestao-rodonaves`            | painel       | `src/pages/GestaoRodonaves.tsx`                  |   sim    | 375, 1366 e 1920 |
| `/melhor-envio`                | formulário   | `src/pages/GestaoMelhorEnvio.tsx`                |   sim    | 375, 1366 e 1920 |
| `/integracoes-transportadoras` | lista        | `src/pages/IntegracoesTransportadoras.tsx`       |   sim    | 375, 1366 e 1920 |
| `/matriz-capacidades`          | lista        | `src/pages/MatrizCapacidades.tsx`                |   sim    | 375, 1366 e 1920 |
| `/dashboard-executivo`         | painel       | `src/pages/DashboardExecutivo.tsx`               |   sim    | 375, 1366 e 1920 |
| `/inteligencia-frete`          | painel       | `src/pages/InteligenciaFrete.tsx`                |   sim    | 375, 1366 e 1920 |
| `/cotacao-multicanal`          | formulário   | `src/pages/CotacaoMultiCanal.tsx`                |   sim    | 375, 1366 e 1920 |
| `/dashboard-cotacoes`          | painel       | `src/pages/DashboardCotacoes.tsx`                |   sim    | 375, 1366 e 1920 |
| `/painel-otif`                 | painel       | `src/pages/PainelOTIF.tsx`                       |   sim    | 375, 1366 e 1920 |
| `/painel-sla`                  | lista        | `src/pages/PainelSLA.tsx`                        |   sim    | 375, 1366 e 1920 |
| `/kanban-entregas`             | painel       | `src/pages/KanbanEntregas.tsx`                   |   sim    | 375, 1366 e 1920 |
| `/relatorio-pdf`               | formulário   | `src/pages/RelatorioPDF.tsx`                     |   sim    | 375, 1366 e 1920 |
| `/conciliacao-automatica`      | formulário   | `src/pages/ConciliacaoAutomatica.tsx`            |   sim    | 375, 1366 e 1920 |
| `/importacao-massa`            | formulário   | `src/pages/ImportacaoMassa.tsx`                  |   sim    | 375, 1366 e 1920 |
| `/automacao-regras`            | configuração | `src/pages/AutomacaoRegras.tsx`                  |   sim    | 375, 1366 e 1920 |
| `/central-rastreamento`        | lista        | `src/pages/CentralRastreamento.tsx`              |   sim    | 375, 1366 e 1920 |
| `/rastreamento`                | lista        | `src/pages/CentralRastreamento.tsx`              |   sim    | 375, 1366 e 1920 |
| `/entregas`                    | lista        | `src/pages/CentralRastreamento.tsx`              |   sim    | 375, 1366 e 1920 |
| `/entregas/:id`                | detalhe      | `src/pages/RastreamentoRealTime.tsx`             |   sim    | 375, 1366 e 1920 |
| `/rastreamento/:id`            | detalhe      | `src/pages/RastreamentoRealTime.tsx`             |   sim    | 375, 1366 e 1920 |
| `/auditoria`                   | lista        | `src/pages/AuditTrail.tsx`                       |   sim    | 375, 1366 e 1920 |
| `/lixeira`                     | lista        | `src/pages/Lixeira.tsx`                          |   sim    | 375, 1366 e 1920 |
| `/mapa`                        | vitrine      | `src/pages/MapaSite.tsx`                         |   sim    | 375, 1366 e 1920 |
| `/documentacao-api`            | vitrine      | `src/pages/APIDocumentation.tsx`                 |   sim    | 375, 1366 e 1920 |
| `/gerenciamento-usuarios`      | lista        | `src/pages/GerenciamentoUsuarios.tsx`            |   sim    | 375, 1366 e 1920 |
| `/aprovacao-reset-senha`       | lista        | `src/pages/AprovacaoResetSenha.tsx`              |   sim    | 375, 1366 e 1920 |
| `/seguranca`                   | painel       | `src/pages/Seguranca.tsx`                        |   sim    | 375, 1366 e 1920 |
| `/limite-requisicoes`          | painel       | `src/pages/RateLimitDashboard.tsx`               |   sim    | 375, 1366 e 1920 |
| `/admin/telemetria`            | painel       | `src/pages/AdminTelemetria.tsx`                  |   sim    | 375, 1366 e 1920 |
| `/admin/banco-externo`         | formulário   | `src/pages/admin/BancoExterno.tsx`               |   sim    | 375, 1366 e 1920 |
| `/webhooks`                    | lista        | `src/pages/GestaoWebhooks.tsx`                   |   sim    | 375, 1366 e 1920 |
| `/admin/adr`                   | lista        | `src/pages/AdminADR.tsx`                         |   sim    | 375, 1366 e 1920 |
| `/admin/saude-banco`           | painel       | `src/pages/admin/DbHealth.tsx`                   |   sim    | 375, 1366 e 1920 |
| `/admin/portao-qualidade`      | painel       | `src/pages/admin/QualityGate.tsx`                |   sim    | 375, 1366 e 1920 |
| `/admin/barramento-eventos`    | painel       | `src/pages/admin/BarramentoEventos.tsx`          |   sim    | 375, 1366 e 1920 |
| `/admin/parametros-negocio`    | configuração | `src/pages/admin/ParametrosDeNegocio.tsx`        |   sim    | 375, 1366 e 1920 |
| `/admin/organizacoes`          | lista        | `src/pages/admin/Organizacoes.tsx`               |   sim    | 375, 1366 e 1920 |
| `/config-frete`                | configuração | `src/pages/ConfiguracoesFrete.tsx`               |   sim    | 375, 1366 e 1920 |
| `/exportacao`                  | formulário   | `src/pages/ExportacaoDados.tsx`                  |   sim    | 375, 1366 e 1920 |
| `/rastrear`                    | vitrine      | `src/pages/RastreamentoPublico.tsx`              |   sim    | 375, 1366 e 1920 |
| `/rastrear/:trackingCode`      | detalhe      | `src/pages/RastreamentoPublico.tsx`              |   sim    | 375, 1366 e 1920 |
| `/reset-password`              | formulário   | `src/pages/ResetPassword.tsx`                    |   sim    | 375, 1366 e 1920 |
| `*`                            | vitrine      | `src/pages/NotFound.tsx`                         |   sim    | 375, 1366 e 1920 |

Só redirecionam (sem tela própria): `/dashboard`, `/visao-geral`, `/home`, `/tracking`, `/rastreio`, `/cotacoes`, `/usuarios`, `/relatorios-pdf`, `/envio/:id`, `/coleta/:id`, `/ocorrencia/:id`, `/entrega/:id`, `/analytics`, `/audit-trail`, `/admin/db-health`, `/admin/quality-gate`, `/api-docs`, `/rate-limit`.

### 6.2 Componentes compartilhados

111 componentes em `src/components/ui`, `common` e `layout`; todos auditados.

| Componente                          | Arquivos que usam | O que foi visto                                                                | Estados                                                                                                         | Auditado |
| ----------------------------------- | ----------------: | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | :------: |
| `common/ActivityTimeline.tsx`       |                 1 | Mostra código da pessoa em vez do nome; 1 arquivo                              | Tem carregando e vazio; falta erro                                                                              |   sim    |
| `common/BotaoCopiarLink.tsx`        |                 2 | Altura pedida de 32 px não vale; aparece duas vezes na tela                    | Tem retorno de copiado                                                                                          |   sim    |
| `common/Breadcrumbs.tsx`            |                 2 | Moldura com sombra e item atual em destaque; 2 arquivos                        | Usa foco também no clique                                                                                       |   sim    |
| `common/BulkActions.tsx`            |                11 | Alturas pedidas de 32 px não valem; 11 telas                                   | Falta ocupado                                                                                                   |   sim    |
| `common/CSVImporter.tsx`            |                 2 | Texto de máquina e botão de arquivo preto no preto; 2 arquivos                 | Tem ocupado, erro e sucesso                                                                                     |   sim    |
| `common/CommentSection.tsx`         |                 1 | Enviar é só ícone; 1 arquivo                                                   | Excluir some sem mouse; falta erro                                                                              |   sim    |
| `common/ConfirmDialog.tsx`          |                12 | Campo de confirmação sem rótulo; 12 arquivos                                   | Tem ocupado e desligado; falta erro                                                                             |   sim    |
| `common/ConfirmProvider.tsx`        |                28 | Emoji no título crítico; 28 arquivos                                           | Tem ocupado e contagem; se falhar, não mostra erro                                                              |   sim    |
| `common/DataExporter.tsx`           |                 3 | Ícone de espera à mão; 3 arquivos                                              | Tem ocupado; falta retorno ao terminar                                                                          |   sim    |
| `common/DateRangePicker.tsx`        |                 6 | Limpar é um desenho dentro do botão; 6 arquivos                                | Falta foco no limpar e erro; tem desligado                                                                      |   sim    |
| `common/DeleteButton.tsx`           |                 0 | Nenhum importador fora de teste                                                | Sem uso                                                                                                         |   sim    |
| `common/DetailDialog.tsx`           |                 2 | Recuo próprio diferente do padrão; 2 telas                                     | Falta carregando e não encontrado                                                                               |   sim    |
| `common/DetailSheet.tsx`            |                 1 | Altura calculada à mão; 1 arquivo                                              | Falta carregando                                                                                                |   sim    |
| `common/DocumentUploadField.tsx`    |                 1 | Rótulo não ligado ao campo; 1 arquivo                                          | Tem ocupado; falta erro no campo                                                                                |   sim    |
| `common/DocumentoLinkRenovavel.tsx` |                 1 | Botão pequeno; 1 arquivo                                                       | Tem ocupado e erro                                                                                              |   sim    |
| `common/EmptyState.tsx`             |                46 | Moldura tracejada dupla e ícone de 64 px; 46 arquivos                          | 49 de 52 usos sem botão                                                                                         |   sim    |
| `common/EmptyStateGuide.tsx`        |                 5 | Segunda versão do vazio, com link; 5 arquivos                                  | Tem ação e link                                                                                                 |   sim    |
| `common/EmptyStatePresets.tsx`      |                 0 | Nenhum importador fora de teste                                                | Sem uso                                                                                                         |   sim    |
| `common/ErrorBoundary.tsx`          |                 3 | Três botões grandes e texto alarmante; 3 arquivos                              | Não se aplica                                                                                                   |   sim    |
| `common/ErrorState.tsx`             |                51 | Diz o tipo de falha; 51 arquivos                                               | Falta ocupado ao tentar de novo; texto sem acento na linha 130                                                  |   sim    |
| `common/ExcelImporter.tsx`          |                 1 | Rótulo escondido sem ligação ao campo; 1 arquivo                               | Tem ocupado e erro                                                                                              |   sim    |
| `common/ExportButton.tsx`           |                 0 | Nenhum importador fora de teste                                                | Sem uso                                                                                                         |   sim    |
| `common/FilterBar.tsx`              |                17 | Busca de 49 px, seletores de 44 px e texto de máquina; 17 telas                | Seletor sem nome acessível; limpar busca sem foco próprio; falta desligado e ocupado                            |   sim    |
| `common/FormErrorAlert.tsx`         |                 7 | Mostra o erro dentro da janela; 7 arquivos                                     | Completo: erro e repetindo                                                                                      |   sim    |
| `common/ImageUploader.tsx`          |                 1 | Ações só ao passar o mouse; 1 arquivo                                          | Falta erro e foco nas ações                                                                                     |   sim    |
| `common/InlineConfirm.tsx`          |                 2 | Clique em bloco, não em botão; 2 arquivos                                      | Falta teclado e foco                                                                                            |   sim    |
| `common/KeyboardShortcutsHelp.tsx`  |                 1 | Lista de atalhos; 1 arquivo                                                    | Não se aplica                                                                                                   |   sim    |
| `common/LazyConfetti.tsx`           |                 4 | Confete carregado sob demanda; 4 arquivos                                      | Não se aplica                                                                                                   |   sim    |
| `common/LoadingSpinner.tsx`         |                 0 | Nenhum importador fora de teste                                                | Sem uso                                                                                                         |   sim    |
| `common/MapaUtilizavel.tsx`         |                 2 | Só libera o toque; 2 arquivos                                                  | Não se aplica                                                                                                   |   sim    |
| `common/NavigationProgressBar.tsx`  |                 1 | Barra fina no topo; 1 uso global                                               | Não se aplica                                                                                                   |   sim    |
| `common/PageBackButton.tsx`         |                 2 | Maiúsculas; 2 arquivos                                                         | Tem desligado, foco e hover                                                                                     |   sim    |
| `common/PageHeader.tsx`             |                33 | Título de 31,5 px em maiúsculas e caixa em volta das ações; 33 telas           | Não se aplica                                                                                                   |   sim    |
| `common/PageTransition.tsx`         |                 4 | Entrada de 200 a 350 ms; 4 arquivos                                            | Respeita menos movimento                                                                                        |   sim    |
| `common/Pagination.tsx`             |                17 | Botões de 44 px; 17 telas                                                      | Tem desligado; falta ocupado                                                                                    |   sim    |
| `common/RealtimeBadge.tsx`          |                 1 | Maiúsculas; 1 arquivo                                                          | Três situações                                                                                                  |   sim    |
| `common/RealtimeStatus.tsx`         |                 1 | "Enterprise On" pulsando no topo; 1 arquivo                                    | Botão de verificação sem nome acessível além da dica                                                            |   sim    |
| `common/RedirecionarAntigo.tsx`     |                 1 | Só redireciona; 1 arquivo                                                      | Não se aplica                                                                                                   |   sim    |
| `common/ResponsiveTable.tsx`        |                70 | Maiúsculas no título e linha alta; 77 usos em 70 arquivos                      | Carregando e vazio existem, mas 70 e 67 usos não passam; falta erro                                             |   sim    |
| `common/RetomadaRascunho.tsx`       |                 4 | Diz quando parou e dá duas saídas; 4 arquivos                                  | Completo                                                                                                        |   sim    |
| `common/RotasDoRegistro.tsx`        |                 1 | Só define rotas; 1 arquivo                                                     | Não se aplica                                                                                                   |   sim    |
| `common/ScrollRestoration.tsx`      |                 1 | Leva o foco ao título; 1 uso global                                            | Não se aplica                                                                                                   |   sim    |
| `common/ScrollToTop.tsx`            |                 1 | 48 px com sombra e anel; 1 uso global                                          | Tem hover e foco                                                                                                |   sim    |
| `common/SearchInput.tsx`            |                 0 | Nenhum importador fora de teste                                                | Sem uso                                                                                                         |   sim    |
| `common/SortIcon.tsx`               |                10 | Ícones de 16 px; 10 telas                                                      | Não se aplica                                                                                                   |   sim    |
| `common/StatsCard.tsx`              |                 6 | Sem fundo nem borda; 26 usos em 6 telas                                        | Tem carregando; falta erro e versão clicável                                                                    |   sim    |
| `common/StatusBadge.tsx`            |                 0 | Nenhum importador, mas é a peça certa                                          | Sem uso                                                                                                         |   sim    |
| `common/StepProgress.tsx`           |                10 | Nomes das etapas empilhados fora do lugar; 10 usos                             | Nome acessível só diz a situação; pulsa sem parar                                                               |   sim    |
| `common/Timeline.tsx`               |                 3 | Data sem ano e nome técnico dos campos; 3 arquivos                             | Falta carregando                                                                                                |   sim    |
| `common/VirtualizedList.tsx`        |                 5 | Só rolagem; 5 arquivos                                                         | Depende de quem usa                                                                                             |   sim    |
| `common/WidgetErrorBoundary.tsx`    |                 2 | Texto de 80% de opacidade; 2 arquivos                                          | Tem repetir                                                                                                     |   sim    |
| `layout/AppSidebar.tsx`             |                 2 | auditado junto com a casca, em 375, 1366 e 1920                                | ver casca na seção 5.3                                                                                          |   sim    |
| `layout/CanalConfuso.tsx`           |                 1 | auditado junto com a casca, em 375, 1366 e 1920                                | ver casca na seção 5.3                                                                                          |   sim    |
| `layout/Header.tsx`                 |                 1 | auditado junto com a casca, em 375, 1366 e 1920                                | ver casca na seção 5.3                                                                                          |   sim    |
| `layout/MainLayout.tsx`             |                 1 | auditado junto com a casca, em 375, 1366 e 1920                                | ver casca na seção 5.3                                                                                          |   sim    |
| `layout/MenuLateralCelular.tsx`     |                 1 | auditado junto com a casca, em 375, 1366 e 1920                                | ver casca na seção 5.3                                                                                          |   sim    |
| `layout/MobileBottomNav.tsx`        |                 1 | auditado junto com a casca, em 375, 1366 e 1920                                | ver casca na seção 5.3                                                                                          |   sim    |
| `layout/MobileQuickActions.tsx`     |                 1 | auditado junto com a casca, em 375, 1366 e 1920                                | ver casca na seção 5.3                                                                                          |   sim    |
| `layout/PainelPreferencias.tsx`     |                 1 | auditado junto com a casca, em 375, 1366 e 1920                                | ver casca na seção 5.3                                                                                          |   sim    |
| `layout/SystemPulse.tsx`            |                 1 | auditado junto com a casca, em 375, 1366 e 1920                                | ver casca na seção 5.3                                                                                          |   sim    |
| `ui/MaskedInput.tsx`                |                 1 | Erro só pinta a borda; 1 arquivo                                               | Falta mensagem de erro, hover; herda o resto do campo                                                           |   sim    |
| `ui/accordion.tsx`                  |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/alert-dialog.tsx`               |                19 | Fundo mais escuro que o da janela; 19 arquivos                                 | Ação sem estado ocupado e sem versão destrutiva própria                                                         |   sim    |
| `ui/alert.tsx`                      |                15 | Só duas cores e título com 14 px de base; 15 arquivos                          | Faltam versões de atenção, sucesso e informação                                                                 |   sim    |
| `ui/animated-number.tsx`            |                 1 | Número sem idioma fixo; 1 arquivo                                              | Não se aplica                                                                                                   |   sim    |
| `ui/aspect-ratio.tsx`               |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/avatar.tsx`                     |                 2 | Muitos tamanhos para 2 usos                                                    | Sem estado de carregamento de foto                                                                              |   sim    |
| `ui/badge.tsx`                      |               218 | 26 versões; 218 arquivos                                                       | Botão remover sem nome e sem foco visível                                                                       |   sim    |
| `ui/breadcrumb.tsx`                 |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/button.tsx`                     |               288 | 10 versões, 7 tamanhos, degradê e aumento ao passar o mouse; 288 arquivos usam | Tem hover, foco, ativo, desligado e ocupado. Falta aviso de ocupado para leitor de tela; asChild ignora ocupado |   sim    |
| `ui/calendar.tsx`                   |                 2 | Dia mais alto que a célula; 2 arquivos                                         | Tem hover, foco, desligado e escolhido                                                                          |   sim    |
| `ui/card.tsx`                       |               181 | Recuo dobrado e reação ao mouse sem ser clicável; 181 arquivos                 | Versão clicável sem foco, teclado nem ativo                                                                     |   sim    |
| `ui/carousel.tsx`                   |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/chart.tsx`                      |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/checkbox.tsx`                   |                17 | 16 px com borda na cor principal; 17 arquivos                                  | Falta hover e erro                                                                                              |   sim    |
| `ui/collapsible.tsx`                |                 3 | Sem estilo próprio; 3 arquivos                                                 | Depende de quem usa                                                                                             |   sim    |
| `ui/command.tsx`                    |                 1 | Busca rápida; 1 arquivo                                                        | Item escolhido funciona; falta carregando                                                                       |   sim    |
| `ui/context-menu.tsx`               |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/dialog.tsx`                     |                59 | Rodapé deixa vão de 15 px com campo aparecendo; 59 arquivos                    | Fechar usa foco também no clique; sem estado carregando                                                         |   sim    |
| `ui/drawer.tsx`                     |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/dropdown-menu.tsx`              |                17 | Itens de cerca de 28 px; 17 arquivos                                           | Falta versão destrutiva e altura de toque                                                                       |   sim    |
| `ui/form.tsx`                       |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/hover-card.tsx`                 |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/input-otp.tsx`                  |                 1 | Cursor piscante não existe no tema; 1 arquivo                                  | Falta erro e ocupado                                                                                            |   sim    |
| `ui/input.tsx`                      |               120 | Três anéis de foco somados e borda quase invisível; 120 arquivos               | Falta hover; erro não ligado ao campo; ocupado inexistente. Foco e desligado existem                            |   sim    |
| `ui/label.tsx`                      |                89 | Sem marca de obrigatório; 89 arquivos                                          | Não se aplica                                                                                                   |   sim    |
| `ui/menubar.tsx`                    |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/micro-interactions.tsx`         |                 3 | 440 linhas de efeitos; 3 arquivos                                              | Não se aplica                                                                                                   |   sim    |
| `ui/navigation-menu.tsx`            |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/pagination.tsx`                 |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/popover.tsx`                    |                 8 | Sem limite de altura; 8 arquivos                                               | Não se aplica                                                                                                   |   sim    |
| `ui/progress.tsx`                   |                22 | Altura de 12 px e meio segundo; 22 arquivos                                    | Valor não chega ao leitor de tela; sem estado indefinido                                                        |   sim    |
| `ui/radio-group.tsx`                |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/resizable.tsx`                  |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/scroll-area.tsx`                |                19 | Barra de 10 px; 19 arquivos                                                    | Falta hover na barra                                                                                            |   sim    |
| `ui/select.tsx`                     |                60 | Canto diferente do campo, foco também no clique; 60 arquivos                   | Falta hover, erro e ocupado. Desligado existe                                                                   |   sim    |
| `ui/separator.tsx`                  |                 6 | Linha de 1 px; 6 arquivos                                                      | Não se aplica                                                                                                   |   sim    |
| `ui/sheet.tsx`                      |                 9 | Abre em meio segundo com fundo a 80%; 9 arquivos                               | Fechar usa foco também no clique                                                                                |   sim    |
| `ui/sidebar.tsx`                    |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/skeleton.tsx`                   |                42 | Duas famílias no projeto; 42 arquivos                                          | Sem aviso de ocupado                                                                                            |   sim    |
| `ui/skeletons.tsx`                  |                11 | Cópia do anterior; 11 arquivos                                                 | Sem aviso de ocupado                                                                                            |   sim    |
| `ui/slider.tsx`                     |                 6 | Bolinha de 20 px; 6 arquivos                                                   | Falta hover, ativo e valor escrito                                                                              |   sim    |
| `ui/sonner.tsx`                     |                 1 | Sem limite, posição ou botão de fechar; 1 uso global                           | Falta fechar e descrição padrão                                                                                 |   sim    |
| `ui/switch.tsx`                     |                25 | Desligada quase some no fundo; 25 arquivos                                     | Falta hover, ocupado e erro                                                                                     |   sim    |
| `ui/table.tsx`                      |                 4 | Linhas altas e cabeçalho solto; 4 usos diretos                                 | Ordenação sem foco, sem teclado e sem direção                                                                   |   sim    |
| `ui/tabs.tsx`                       |                44 | Troca com desfoque; 44 arquivos                                                | Tem hover, foco, ativo e desligado                                                                              |   sim    |
| `ui/textarea.tsx`                   |                26 | Canto e foco diferentes do campo; 26 arquivos                                  | Falta hover e erro. Foco e desligado existem                                                                    |   sim    |
| `ui/toast.tsx`                      |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/toggle-group.tsx`               |                 0 | Nenhum importador                                                              | Sem uso                                                                                                         |   sim    |
| `ui/toggle.tsx`                     |                 1 | Só é importado por toggle-group, que ninguém usa                               | Tem hover, foco, desligado e ligado                                                                             |   sim    |
| `ui/tooltip.tsx`                    |                13 | Fica dentro do pai e pode ser cortado; 13 arquivos                             | Não abre em toque                                                                                               |   sim    |

## 7. Fora de escopo

Defeitos de regra, dado ou decisão encontrados no caminho. Não viraram etapa. Nenhum foi corrigido.

- **Grave.** No início, sem período no endereço, a busca de coletas e entregas não para: 262 pedidos em 8 segundos no ambiente de teste, com os 4 indicadores em zero e o gráfico vazio. Com o período no endereço são 2 pedidos e os números aparecem. O período padrão nasce de novo a cada desenho da tela e entra na chave da consulta. É a mesma causa do carregamento sem fim de Custos e Dossiê, e a correção de tela está na etapa E024. Fica fora do escopo medir o custo disso no banco de produção. `src/pages/Index.tsx:121`
- O período escolhido no Dashboard SLA não chega às consultas: os números não mudam. `src/pages/SLADashboard.tsx:43`
- O filtro "Livres" da Gestão de Box esconde todos os boxes. `src/pages/GestaoBox.tsx:45`
- No Ranking, voltar o filtro para "Todos" esconde todo mundo. `src/pages/Ranking.tsx:153`
- O pódio do Ranking muda conforme a ordenação e a busca. `src/pages/Ranking.tsx:162`
- No rastreio público, a trilha da transportadora nunca carrega e mostra erro técnico ao cliente. `src/hooks/logistics/useRastreioPublicoEventos.ts:42`
- O tempo médio de entrega das Análises é o número fixo 24. `src/hooks/analytics/useAnalytics.tsx:180`

- Duas recomendações de IA do início são texto fixo no código (economia de 12% em Curitiba e variação de 45% no Nordeste) e aparecem mesmo com o banco vazio. `src/hooks/logistics/useLogisticsIntelligence.tsx:54`
- A métrica 'economia do mês' é calculada como 5% do total, sem base real. `src/components/dashboard/FavoriteMetricsBar.tsx:161`
- O OTIF muda de tela para tela com os mesmos dados (100% no Executivo, 50% no Painel OTIF): um conta entregue e finalizado do mês, o outro só entregue de todo o histórico. Precisa de uma regra única. `src/pages/PainelOTIF.tsx:121`
- As metas dos indicadores do início são fixas (100, 100, 100 e 10), inclusive 'objetivo' de 10 problemas. `src/pages/Index.tsx:197`
- 'Receita' nas Análises é custo médio de frete vezes entregas, ou seja, gasto com frete. `src/pages/Analytics.tsx:90`
- A exportação busca no máximo 5.000 registros e não avisa quando há mais. `src/pages/ExportacaoDados.tsx:116`
- O indicador 'OTIF' do Painel SLA mede itens abertos com folga de prazo, não entregas concluídas, e mostra 100% sem nenhum item. `src/pages/PainelSLA.tsx:248`
- A coleta conta como atrasada em qualquer status que não seja finalizada, mesmo depois de conferida ou já na expedição. `src/pages/Coletas.tsx:996`
- A busca de coletas não procura pelo nome do fornecedor. `src/pages/Coletas.tsx:373`
- Escanear em Coletas marca a coleta achada, mas não abre a ficha. `src/pages/Coletas.tsx:952`
- O botão de WhatsApp do bloco do fornecedor liga para a transportadora. `src/components/coletas/PickupDetailsDialog.tsx:526`
- A janela do despacho diz que enviar o comprovante muda o status para Entregue. O código da tela grava só o arquivo. Confirmar se o banco faz isso ou corrigir a frase. `src/components/shipping/ExpeditionDetailsDialog.tsx:568`
- O nome do cliente em Detalhes do Kanban fica em branco quando não há cliente. `src/pages/KanbanEntregas.tsx:196`
- A seleção em lote da Gestão de Box existe no código, mas nenhum box pode ser marcado na tela. `src/pages/GestaoBox.tsx:142`
- O total de 16 boxes está fixo no código. `src/hooks/logistics/useBoxManagement.tsx:37`
- A alocação pela câmera e pelo código escolhe sempre o primeiro box livre, sem perguntar. `src/pages/GestaoBox.tsx:190`
- O comentário da ocorrência é enviado sem o texto digitado: `addComment()` é chamado sem parâmetro. Conferir se grava. `src/pages/Ocorrencias.tsx:517`
- O status da devolução pode pular qualquer etapa pelo menu (de recebido para aprovado, por exemplo). Falta regra de quais passos são permitidos. `src/pages/LogisticaReversa.tsx:451`
- Alerta de batimento cardíaco do motorista aparece para quem abre o mapa e pode repetir a cada 5 segundos. Decidir se esse dado de saúde deve existir. `src/pages/MapaRotas.tsx:188`
- O número de protocolo de suporte é criado no navegador e não é gravado em lugar nenhum. `src/pages/RastreamentoRealTime.tsx:806`
- O histórico da entrega mostra o endereço de internet (IP) de quem mexeu. Decidir se deve aparecer. `src/pages/RastreamentoRealTime.tsx:670`
- 'Precision: 98.4%' é um número fixo que não vem de medição; decidir se haverá medida real. `src/components/freight/SmartCarrierSelector.tsx:158`
- No erro, 'Tentar novamente' recarrega a página inteira em vez de repetir só a consulta (também em Transportadoras e Rotas). `src/pages/CotacaoFrete.tsx:178`
- Na Automação os itens avisam que ainda não existem; decidir se a aba deve continuar publicada. `src/pages/ConfiguracoesFrete.tsx:1224`
- Campo Entrega pede o ID interno em vez do número da entrega. `src/components/rodonaves/RTEAdvancedQuotation.tsx:361`
- Na importação de rotas a planilha exige o identificador interno da transportadora. `src/components/transportadoras/BulkRouteImport.tsx:124`
- Novo Alerta descarta nome, tipo e origem ao gravar; decidir se o banco passa a guardar esses dados. `src/pages/AlertasCusto.tsx:191`
- Conciliação Automática casa por valor e pelas 5 primeiras letras da transportadora; com nome vazio casa com qualquer uma. `src/pages/ConciliacaoAutomatica.tsx:168`
- Conciliação Automática reprocessa todos os itens, inclusive os já conciliados à mão, e grava por cima. `src/pages/ConciliacaoAutomatica.tsx:148`
- A contestação muda a fatura para Contestada assim que abre o e-mail, mesmo que ninguém envie. `src/pages/FaturasTransportadora.tsx:615`
- Entregues conta só 'entregue' na tela e 'entregue' mais 'finalizado' no PDF; os números não batem. `src/pages/RelatorioPDF.tsx:495`
- Percentual atingido gravado não bate com atual e limite exibidos juntos; pode ser só dado de teste, conferir com dado real. `src/components/alertas/NotificacoesCustoPanel.tsx:80`
- Editar regra em branco pode já ter sobrescrito regras em produção. Vale conferir regras sem descrição na base. `src/components/automation/RuleEditor.tsx:141`
- Regra de negócio é apagada de vez, enquanto a política do projeto é exclusão lógica. `src/hooks/logistics/useBusinessRules.tsx:270`
- SMS e Slack não têm coluna de preferência. Ter esses canais depende de decisão do dono. `src/pages/Configuracoes.tsx:400`
- Seis preferências gravadas (SLA, ocorrências, coletas, entregas, custos e conquistas) não aparecem na aba Notificações. `src/pages/Configuracoes.tsx:166`
- Provável defeito real: 23 chamadas guardam supabase.rpc numa variável ou o convertem sem manter o objeto. A biblioteca usa this.rest dentro de rpc. No ambiente de teste os cartões falham por isso. Conferir em produção antes de mexer no visual desta tela. `src/features/db-observability/hooks/useGlobalHealthScore.ts:28`
- Copiar em endereço público copia só o caminho; em endereço com autenticação copia a URL completa. `src/pages/APIDocumentation.tsx:336`
- Em Reset de Senha o erro de leitura não é lido: a lista falha e aparece como vazia. `src/pages/AprovacaoResetSenha.tsx:82`
- Os dois passos Solicitação e Decisão não são passos: o segundo só acende depois de já ter enviado. `src/pages/AprovacaoResetSenha.tsx:265`
- Filtro de método da Documentação da API só tem a opção POST, então não filtra nada. `src/pages/APIDocumentation.tsx:274`
- Exportar registros e Limpar telemetria buscam ou apagam direto na tela, sem limite explicado: a exportação para em 5.000 linhas sem avisar. `src/pages/AuditTrail.tsx:34`
- Login e nova senha aceitam 6 caracteres e o cadastro exige 8 com símbolo. Definir uma regra só. `src/pages/auth/authUtils.ts:50`
- Previsão em data pura passa por new Date e pode aparecer um dia antes no fuso do Brasil. Conferir o tipo do campo. `src/pages/RastreamentoPublico.tsx:474`
- O leitor de código no celular só mostra "Código lido" e não abre o registro. `src/components/layout/MobileQuickActions.tsx:187`
- O mesmo atraso é avisado por dois sistemas, SmartAlerts e SLA. `src/hooks/logistics/useSLANotifications.tsx:154`
- O botão de escudo do cabeçalho aparece para todos os papéis. Rever quem precisa dele. `src/components/common/RealtimeStatus.tsx:95`
- formatLatency devolve o texto fixo "ms" sem o número. Correção: `${Math.round(ms)} ms`. `src/components/layout/SystemPulse.tsx:28`
- A regra do lint que proíbe montar HTML com dado (segurança) não vale para src: o bloco seguinte define a mesma regra e a substitui. `eslint.config.js:136`
- A preferência de fonte para dislexia existe no código, sem fonte carregada e sem opção visível na tela de preferências. `src/features/preferences/hooks/useUserPreferences.ts:195`
- A linha do tempo mostra os 8 primeiros caracteres do código da pessoa; mostrar o nome exige buscar outro dado. `src/components/common/ActivityTimeline.tsx:115`
- tailwind-merge 3 é feito para Tailwind 4 e o projeto usa Tailwind 3.4; em teste, a classe de degradê some quando há uma cor de fundo depois. Trocar a versão é decisão de dependência. `src/lib/utils.ts:5`

## 8. Não verificado

- Telas com login no endereço de produção: não havia credencial de teste. O que foi visto é o mesmo código com banco simulado.
- Frequência real de uso de cada tela: a telemetria de navegação ainda não tem uma semana completa.
- As medidas de "depois" nos aceites são metas; nenhuma mudança foi aplicada.
- Se o ciclo de consultas do início acontece em produção com a mesma intensidade: a causa está no código publicado, mas a medição foi local.
- Retorno do anel de foco ao navegar por clique no menu: só a carga direta foi vista.
- Aparelho de toque real, leitor de tela real e impressão em papel.

- Janela lateral do mapa ('Dossiê de Missão') e painel de desempenho do mapa.
- Modo de edição do início em uso (arrastar, adicionar e remover blocos).
- 'OTIF (meta NaN%)' e campos vazios na janela 'Metas de SLA': nos tipos do banco as colunas são obrigatórias, então pode ser só do dado de teste.
- Se os status do banco real batem com os contados nos indicadores do início (no teste deram zero).
- Mapa carregado com fundo real.
- Gestão de Box com boxes ocupados: a simulação devolveu 0 ocupados, então cores e janela do box ocupado foram lidas só no código.
- Tela de erro de Coletas, Envios, Despachos, Kanban, Fretes Internos e Gestão de Box: lida no código, não vista em imagem.
- Se algum gatilho do banco muda a entrega para Entregue ao gravar o comprovante.
- Fluxo real da câmera de leitura.
- /coletas/:id e /envios/:id em 1366 extremo.
- Mapas com ruas e pontos reais: o ambiente de auditoria não carrega mapa.
- Rastreamento de Motorista com posição ao vivo: o serviço responde 503 na auditoria.
- Cartão de análise preditiva com resultado: serviço indisponível, só o estado sem dado foi visto.
- Ficha de ocorrência inexistente: a captura devolve sempre um registro; o achado vem do código.
- Status reais na Central: os dados falsos usam valores fora da lista oficial; o achado de rótulo vem do código.
- Retorno de salvar, resolver e excluir com gravação real.
- Telas com o leitor de tela ligado e em aparelho físico.
- Lista de Transportadoras realmente vazia: a captura vazia ainda trouxe 5 registros.
- Resultado de uma cotação com preços em /cotacao-frete: os dados falsos não casam com o estado buscado, então a lista foi lida só no código.
- Janelas de exclusão de transportadora e de tabela: lidas só no código.
- Dados reais das abas Carrinho, Etiquetas, Transportadoras, Conta e Lojas do Melhor Envio: a função responde 503 na auditoria.
- Textos e valores verdadeiros de Integrações e Matriz: a tela de sucesso foi vista com resposta simulada, só para medir o desenho.
- Arquivos PDF, CSV e Excel gerados não foram abertos; achados sobre eles vêm da leitura do código.
- Conciliação Automática nos modos vazio e extremo não foi aberta em imagem.
- Importação de planilha de CT-es e tela de prévia.
- Modal de contestação da fatura e modal de edição de alerta.
- Modal de detalhe aberto ao clicar nos gráficos de Relatórios.
- Formulário de Novo Agendamento em Relatórios.
- Estados de erro das telas financeiras e de relatório não foram forçados em imagem.
- Leitor de tela real: só foram medidos nomes e rótulos no código da página.
- Lista de Pendências com itens na fila.
- Pergunta de exclusão de fornecedor e de cliente em imagem.
- Janela de sincronização com a Rodonaves.
- Etapa de processamento e resultado da importação com arquivo real.
- Ranking vazio em imagem, o modo vazio trouxe 7 pessoas.
- Abas Personalização, Automações e Segurança de Configurações em imagem.
- Modo extremo de /perfil e /configuracoes, sem captura.
- Janelas abertas (editar papel, novo webhook, aprovar e rejeitar, nova decisão): analisadas só no código.
- Botão Excluir em Decisões, dupla confirmação da Telemetria e erro silencioso de Segurança: vistos no código, sem captura.
- Barramento de Eventos com dados: a leitura falha no ambiente, tabelas não vistas.
- Usuários sem organização: bloco não apareceu nas capturas.
- /mapa em modo extremo: a captura pegou o carregamento.
- Lixeira totalmente vazia: o ambiente sempre devolve 5 registros.
- Se o defeito do supabase.rpc ocorre em produção.
- Tema claro e tablet.
- Apresentação inicial: não abriu nas capturas; ficou como proposta.
- Convites de instalar e de permitir avisos: não abriram nas capturas; ficaram como proposta.
- Estado de falha do servidor em /rastrear: lido no código, não capturado.
- Latência do SystemPulse: lida no código.
- Se a barra de carregamento do topo fica presa após trocar de tela.
- Busca da capa e tela inicial em modo extremo: medidas, imagem da tela inicial extrema não aberta.
- Calendário de período aberto, painel lateral e barra de seleção em lote não foram capturados em imagem.
- Estados de hover, ativo e ocupado foram lidos no código, não vistos em imagem.
- Comportamento em aparelho de toque real (medido só com emulação de 375 px).

Etapas do plano com a marca NÃO VERIFICADO VISUALMENTE (13): E037, E041, E065, E071, E107, E109, E111, E115, E130, E145, E148, E149, E150.
