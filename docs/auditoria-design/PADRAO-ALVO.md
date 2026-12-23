# PADRÃO-ALVO — Loggi Flow V2

> Fase 3 da auditoria de design. Decidido a partir do que já predomina no código (menor mudança para chegar à
> consistência). As contagens vêm de análise sintática de `src/` (919 arquivos `.ts`/`.tsx`, sem testes) no commit
> `e537834`. As etapas do `PLANO-150.md` citam os nomes desta página.

## 1. Regra comum (reaproveitável em outros sistemas)

### 1.1 Tela aprovada

Nenhum dos três defeitos (espaço vazio, quebra, elemento fora de proporção) em 375, 1366 e 1920 px, com conteúdo
normal, vazio e extremo (nome de 80 caracteres, valor de 9 dígitos, lista com 0, 1 e centenas de itens).

### 1.2 Trabalho × vitrine

- **Vitrine**: `/auth`, `/reset-password`, `/rastrear`, `/rastrear/:trackingCode`, página não encontrada.
- **Trabalho**: todas as outras. Nelas nada passa de 28 px.

### 1.3 Texto — 8 papéis

A base do documento volta a 16 px × `--font-scale` (hoje 13/14 px, `src/index.css:398-412`). Com isso as classes que o
código já usa em 3.070 dos 3.626 tamanhos (`text-xs`, `text-sm`, `text-base`) passam a valer 12, 14 e 16 px sem tocar em
tela nenhuma.

| Papel            | Classe                                 | Tamanho/linha                 | Peso                  | Tracking | Onde                                                    |
| ---------------- | -------------------------------------- | ----------------------------- | --------------------- | -------- | ------------------------------------------------------- |
| Apoio            | `text-xs`                              | 12/16                         | 400 ou 500            | 0        | rótulo, legenda, badge, cabeçalho de tabela             |
| Corpo            | `text-sm`                              | 14/20                         | 400 (600 em destaque) | 0        | todo texto de trabalho, célula, botão, campo no desktop |
| Leitura          | `text-base`                            | 16/24                         | 400                   | 0        | vitrine; campo no celular                               |
| Título de cartão | `text-titulo-cartao`                   | 16/24                         | 600                   | 0        | `CardTitle`, `DialogTitle`                              |
| Título de seção  | `text-titulo-secao`                    | 18/24                         | 600                   | 0        | `h2` de página                                          |
| Título de página | `text-titulo-pagina`                   | 24/32                         | 700                   | -0,01em  | um `h1` por tela, via `PageHeader`                      |
| Número           | `text-numero`                          | 28/32                         | 700, `tabular-nums`   | 0        | valor de cartão de indicador                            |
| Vitrine          | `text-vitrine-celular sm:text-vitrine` | 32/36 no celular, 40/44 acima | 700                   | -0,02em  | só nas telas de vitrine                                 |

- Tamanho fixo: título e número não crescem com a largura da tela (sem `sm:text-5xl md:text-6xl`). Única exceção: valor em
  dinheiro no indicador, que cai para 18 px abaixo de 640 px para não cortar (`valorLongo` do `StatsCard`).
- `text-xs`, `text-sm` e `text-base` já existem; os cinco papéis com nome são novos, mais o tamanho de celular da vitrine. Entram em `fontSize` do `tailwind.config.ts` **e** no `extendTailwindMerge` de `src/lib/utils.ts`; sem o
  segundo passo o `cn()` confunde `text-titulo-pagina` com cor e apaga um dos dois.
- Caixa normal: sigla (OTIF, SLA, CNPJ) se escreve em maiúsculas no próprio texto; a classe `uppercase` sai. Sem itálico na interface.
- `tracking-*` só nos valores da tabela. Linha de leitura entre 50 e 75 caracteres (`max-w-prose`).
- Coluna numérica: `text-right tabular-nums`.

### 1.4 Espaço — grade de 4 px

Escala: 4, 8, 12, 16, 24, 32, 48, 64 (`1, 2, 3, 4, 6, 8, 12, 16`).

| Uso                           | Valor                                                                                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Padding de página             | 16 no celular, 24 a partir de `md`                                                                                                                                        |
| Entre seções da página        | 24 (`space-y-6`)                                                                                                                                                          |
| Padding de cartão             | 16 em tela densa, 24 em formulário e modal; indicador 16 dos lados e 12 em cima e embaixo, para caber em 80 px                                                            |
| Entre cartões                 | 16 (`gap-4`)                                                                                                                                                              |
| Entre campos / rótulo e campo | 16 / 4                                                                                                                                                                    |
| Entre ícone e texto           | 8 (`gap-2`)                                                                                                                                                               |
| Largura máxima do conteúdo    | 1600 px centralizado (já em `src/components/layout/MainLayout.tsx:103`); nenhuma tela define outra, salvo formulário único (`max-w-3xl`, alinhado à esquerda do conteúdo) |

### 1.5 Forma

| Papel                                         | Token                                                        | Valor                       |
| --------------------------------------------- | ------------------------------------------------------------ | --------------------------- |
| Raio de controle (botão, campo, item de menu) | `rounded-lg`                                                 | 8 px; caixa de seleção 4 px |
| Raio de cartão e painel                       | `rounded-xl`                                                 | 12 px                       |
| Raio de modal e folha                         | `rounded-2xl`                                                | 16 px                       |
| Pílula, avatar                                | `rounded-full`                                               | —                           |
| Sombra de cartão / flutuante / modal          | `shadow-sm` / `shadow-md` / `shadow-lg`                      | sem brilho colorido         |
| Borda                                         | `border` 1 px em `border-border`; controle em `border-input` | sem `border-2`              |

Camadas nomeadas (`zIndex` no `tailwind.config.ts`): `z-fixo` 10 (cabeçalho de tabela), `z-cabecalho` 20, `z-menu` 30,
`z-flutuante` 40, `z-modal` 50, `z-aviso` 60. Menu lateral e painel flutuante fixo usam 30 e 40; lista suspensa, dica e seletor
usam `z-modal`, porque também abrem de dentro de uma janela.

### 1.6 Controles

| Item                              | Valor                                                                                                                              |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Alturas de botão, campo e seletor | 32 (`sm`), 36 (padrão), 40 (`lg`); as três iguais na mesma linha                                                                   |
| Toque (`pointer: coarse`)         | 44 px (regra que já existe em `src/index.css:455`), estendida a campo e seletor, com texto de 16 px                                |
| Hierarquia                        | `default` (primário, um por tela), `outline` (secundário), `ghost` (terciário), `destructive`; `link` só como link dentro de texto |
| Variantes que saem                | `premium`, `success`, `warning`, `glow`, `secondary` (vira `outline`); tamanho `xl`                                                |
| Ícone                             | 16 junto de texto, 20 em menu e título de cartão, 24 solto, 40 em estado vazio                                                     |
| Largura de modal                  | `size` do `DialogContent`: `sm` 384, padrão 512, `lg` 672, `xl` 896                                                                |
| Menu lateral / cabeçalho          | 240 (recolhido 64) / 56 px de altura                                                                                               |
| Foco                              | sempre visível, anel único de `src/index.css:264`; o título que recebe foco na troca de rota não desenha anel                      |

### 1.7 Tabela, indicador e filtro

- Tabela: `ResponsiveTable` (já em 70 arquivos). Linha de 40 px, cabeçalho de 36 px fixo na rolagem, célula em corpo,
  texto longo trunca com dica, ações à direita, `Pagination` única.
- Indicador: `StatsCard`, até 80 px de altura, rótulo em apoio acima do número, no máximo 6 por fileira.
- Filtro: `FilterBar` em uma linha só no desktop (busca + seletores + limpar), 36 px de altura.
- Em 1366×768 o primeiro dado útil aparece sem rolar e a tabela mostra ao menos 8 linhas.

### 1.8 Formulário e retorno

- Rótulo sempre visível e ligado ao campo; obrigatório com `*`; erro abaixo do campo dizendo como corrigir.
- Toda busca tem carregando (esqueleto com a forma do conteúdo), vazio (`EmptyState` com o que fazer) e erro
  (`ErrorState` com tentar de novo). Toda ação confirma sucesso ou falha. Exclusão confirma citando o item.
- No máximo 3 avisos na tela ao mesmo tempo; avisos do mesmo tipo viram um só com a contagem.

### 1.9 Movimento

150 ms em controle, 200 ms em flutuante, 250 ms em modal; curva `ease-smooth` (já em `tailwind.config.ts`). Repetição
infinita só em indicador de carregamento. Respeita `prefers-reduced-motion`.

### 1.10 Textos

- Português do Brasil, só a primeira letra maiúscula (nome de tela e de situação seguem o menu e o mapa único), verbo no botão, sem sublinhado e sem termo técnico.
- Data `dd/mm/aaaa`, data e hora `dd/mm/aaaa HH:mm`, moeda `R$ 1.234,56`, número com separador pt-BR, tudo pelos
  formatadores únicos de `src/lib`.

| Conceito               | Termo único            | Sai                                                   |
| ---------------------- | ---------------------- | ----------------------------------------------------- |
| Entrega expedida       | Envio                  | Expedição, Entrega de elite, Despacho (como sinônimo) |
| Retirada no fornecedor | Coleta                 | Pickup, Fluxo de entrada Nexus                        |
| Acompanhar envio       | Rastreamento           | Tracking, Telemetria viva, Tactical_Grid              |
| Empresa que transporta | Transportadora         | Carrier, Fleet, Malha                                 |
| Cadastros              | Clientes, Fornecedores | Base Clientes/Customer Nexus, Supply Matrix           |
| Buscar de novo         | Atualizar              | Sync, Sincronizar, Re-sync                            |
| Limpar filtros         | Limpar filtros         | Resetar filtros                                       |

## 2. Próprio deste sistema (cor e identidade)

As cores da marca não mudam: azul `199 89% 48%`, fundo `222 47% 4%`, logotipo e fonte Outfit no logotipo.

### 2.1 Fontes

- Plus Jakarta Sans é a única família de interface, com 400, 500, 600 e 700.
- Outfit fica no logotipo e no título de vitrine, com 700.
- `font-mono` só em código, chave e endereço técnico.
- `font-black` (889 usos) vira 700 em título e número, 600 no resto.

### 2.2 Cor — tokens semânticos

| Token                         | Escuro                                                           | Claro                                   | Motivo                                                          |
| ----------------------------- | ---------------------------------------------------------------- | --------------------------------------- | --------------------------------------------------------------- |
| `--primary`                   | `199 89% 48%`                                                    | `221 83% 53%`                           | não muda; nenhum código grava `#hex` nele                       |
| `--primary-foreground`        | `222 47% 4%` (hoje branco)                                       | branco                                  | 2,85:1 → 7,02:1                                                 |
| `--success-foreground`        | `222 47% 4%`                                                     | branco, com `--success: 160 84% 27%`    | 2,53:1 → 7,72:1 / 5,03:1                                        |
| `--destructive-foreground`    | `222 47% 4%`                                                     | branco, com `--destructive: 0 72% 45%`  | 3,61:1 → 5,29:1 / 5,81:1                                        |
| `--info-foreground`           | `222 47% 4%`                                                     | branco, com `--info: 199 89% 32%`       | 2,74:1 → 7,02:1 / 5,78:1                                        |
| `--warning` (claro)           | `45 93% 47%`                                                     | `38 92% 30%` com texto branco           | 1,98:1 → 5,40:1                                                 |
| `--input` (borda de controle) | `217 20% 42%`                                                    | `217 20% 50%`                           | 1,10:1 → 3,30:1                                                 |
| `--sidebar-*`                 | como está, com `--sidebar-primary` e `--sidebar-ring` = primária | `210 40% 98%` de fundo e textos escuros | menu usa laranja fora da marca e fica escuro no tema claro      |
| `--accent` (realce de item)   | `217 33% 17%` com texto `210 40% 98%`                            | não muda                                | ciano vivo deixava o texto secundário em 1,57:1; passa a 5,77:1 |

O escuro sobre cor cheia já é a regra de `--warning-foreground`; ela passa a valer para as quatro cores acima.

Gráfico: `chart-1` é laranja, fora da marca. Série única usa `chart-2`, o azul do sistema; as demais seguem `chart-3` a `chart-5`.
Exceções à regra de cor: etiqueta impressa, mapa, QR code, área de impressão e o fundo `bg-black/60` atrás das janelas.

Estado nunca só por cor: sempre com ícone ou texto. Texto apagado usa `text-muted-foreground` inteiro, sem `/40`, `/60`.

## 3. Migração — valor atual → token

| Valor atual                                                                                |                               Usos | Token                                              |
| ------------------------------------------------------------------------------------------ | ---------------------------------: | -------------------------------------------------- |
| `text-2xl` em título de página, `text-3xl` a `text-7xl` em `h1`                            | 349 (`text-2xl` ou maior no total) | `text-titulo-pagina`                               |
| `text-2xl` a `text-5xl` em valor de indicador                                              |                     incluído acima | `text-numero`                                      |
| `text-lg`, `text-xl` em título                                                             |                                206 | `text-titulo-secao` ou `text-titulo-cartao`        |
| `font-black`                                                                               |                                889 | 700 (título, número) ou 600                        |
| `tracking-widest`, `-tighter`, `-wider`, `-[0.1em]` a `-[0.6em]`                           |                                924 | nenhum                                             |
| `uppercase` / `italic`                                                                     |                        1.015 / 239 | nenhum                                             |
| `amber`, `yellow`, `orange`                                                                |                                  — | `warning`                                          |
| `emerald`, `green`                                                                         |                                  — | `success`                                          |
| `red`, `rose`                                                                              |                                  — | `destructive`                                      |
| `cyan`, `sky`, `blue`                                                                      |                                  — | `info`                                             |
| `purple`, `indigo`, `violet`                                                               |                                  — | `chart-5`                                          |
| `slate`, `gray`, `zinc`                                                                    |                                  — | `foreground`, `muted-foreground`, `border`         |
| total de paleta crua                                                                       |                                654 |                                                    |
| `text-white`, `text-white/NN`                                                              |                     1.222 no total | `text-foreground`, `text-muted-foreground`         |
| `border-white/5`, `/10`, `/20`                                                             |                         (incluído) | `border-border`                                    |
| `bg-white/5`, `/10`                                                                        |                         (incluído) | `bg-muted/50`                                      |
| `bg-black`, `/40`, `/80`, `/95`                                                            |                         (incluído) | `bg-card`, `bg-popover`                            |
| `rounded-3xl`, `rounded-[1rem]` a `rounded-[5rem]`                                         |                         240 aprox. | `rounded-xl` (cartão) ou `rounded-2xl` (modal)     |
| `rounded-md`, `rounded-sm`, `rounded`                                                      |                                173 | `rounded-lg`                                       |
| `shadow-2xl`, `shadow-xl`, `shadow-[...]`, `shadow-primary/NN`, `drop-shadow-*`            |              143 valores distintos | `shadow-sm`, `shadow-md`, `shadow-lg`              |
| `border-2`, `border-4`                                                                     |                                150 | `border`                                           |
| `z-[60]`, `z-[100]`, `z-[9999]`                                                            |                                 11 | `z-flutuante`, `z-modal`, `z-aviso`                |
| `duration-500`, `-700`, `-1000`                                                            |                                169 | `duration-150`, `-200`, `-250`                     |
| `h-12`, `h-14`, `h-16`, `h-20` em botão ou campo                                           |                                113 | altura do `size`                                   |
| `card-base`, `stat-card`, `card-interactive`, `card-raised`, `card-flat`, `card-prominent` |                                126 | hoje sem CSS; definidas uma vez como cartão padrão |
| `h-4.5 w-4.5`                                                                              |                                 10 | `h-4 w-4`                                          |
