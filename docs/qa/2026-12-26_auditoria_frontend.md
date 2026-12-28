# Auditoria front-end — Loggi Flow V2

Data da medicao: 2026-12-26. Base: `main` em `7f125ce` + branch `claude/feat-contratos-zod-261225-2130`.

## Como este relatorio foi feito

Oito auditores independentes (um por dimensao) leram o codigo e rodaram os gates do repo.
Cada achado passou depois por um **refutador** que abriu o arquivo na linha citada e tentou
provar que o achado estava errado, com instrucao de refutar na duvida.

- Achados levantados: **78**
- Confirmados na refutacao: **62**
- Descartados (nao existem hoje, ja tratados em outro ponto, ou so estilo): **16**

| Severidade | Confirmados |
| --- | --- |
| critico | 1 |
| alto | 14 |
| medio | 20 |
| baixo | 27 |

## Indice por impacto

1. **[critico]** Texto `id="cli-uf"` renderizado cru dentro do campo UF no cadastro de clientes (e label orfao) — `src/pages/ClientesForm.tsx:108`
2. **[alto]** Comentário de código vira texto na tela em 5 telas (lido pelo leitor de tela) — `src/components/coletas/PickupConference.tsx:216`
3. **[alto]** Cartão do Kanban de entregas é inalcançável pelo teclado (falta o spread ACIONAVEL) — `src/pages/KanbanEntregas.tsx:106-118`
4. **[alto]** Status do pedido na página pública de rastreio com contraste de 1,85:1 (tema claro sem --success/--warning) — `src/index.css:103-106 e 120-144`
5. **[alto]** Envios: previsão de entrega vira meia-noite UTC — entrega fica "atrasada" 3h antes e a data exibida é a do dia anterior — `src/pages/Envios.tsx:1331-1337 (input date), :583 (insert), :1066-1070 (render) + src/hooks/logistics/useSLAAlerts.tsx:75-78`
6. **[alto]** Coleta: data prevista exibida um dia antes da que foi salva (ficha, PDF e calendário) — `src/components/coletas/PickupDialog.tsx:275 (grava) e :196 (relê) + src/components/coletas/PickupDetailsDialog.tsx:603 e :317 + src/hooks/logistics/useLogisticsCalendar.tsx:90 + src/pages/Coletas.tsx:998`
7. **[alto]** Gestão de Box: duas entregas vão para o mesmo box quando o bipe é rápido (sem trava de concorrência) — `src/pages/GestaoBox.tsx:184-205 e :265-274 + src/hooks/logistics/useBoxManagement.tsx:146-150, :264-271`
8. **[alto]** Cotação de frete é apagada de verdade (DELETE), com um clique e sem confirmação, numa tabela que tem deleted_at — `src/services/api/logisticsService.ts:131-138 e src/components/freight/CotacoesFreteManager.tsx:102-112`
9. **[alto]** Sentry cai dentro do chunk vendor-react (pre-carregado) e so em producao: +53 kB gzip bloqueando a primeira tela, e o gate de peso nunca ve isso — `vite.config.ts:15 (regra de chunk) + src/main.tsx:3 (import estatico) + .github/workflows/ci-nexus.yml:156-160 (build do gate sem a variavel)`
10. **[alto]** Assistente de IA abre em painel de 400px fixos, sem teto abaixo do breakpoint sm — 40px ficam fora da tela em 360px — `src/components/layout/AppSidebar.tsx:468 e src/components/layout/MobileQuickActions.tsx:196`
11. **[alto]** Popovers de notificacao com 380px/420px fixos estouram a tela do celular — `src/components/notifications/UserNotificationCenter.tsx:284 e src/components/notifications/NotificationCenter.tsx:167`
12. **[alto]** Assistente de onboarding: telas de boas-vindas e de conclusao nao rolam — os botoes ficam abaixo da viewport no celular — `src/components/onboarding/OnboardingWizard.tsx:180, 189 e 372`
13. **[alto]** Webhook da transportadora e apagado em um toque, sem confirmacao e sem volta — `src/components/transportadoras/FreightWebhooks.tsx:205`
14. **[alto]** Botao "Cancelar" e X do dialogo furam a guarda de rascunho: formulario preenchido some sem aviso — `src/pages/Clientes.tsx:1025 e 1062 (tambem Fornecedores.tsx:824,867 e Transportadoras.tsx:661,1056)`
15. **[alto]** Centro de notificações navega para URL arbitrária do banco, e qualquer usuário logado pode plantar notificação na caixa do admin — `src/components/notifications/UserNotificationCenter.tsx:159`
16. **[medio]** Botões só com ícone sem nome acessível — inclusive ações destrutivas em tabela — `src/components/security/IPAccessControl.tsx:79`
17. **[medio]** Erro de validação do login/cadastro não é anunciado nem associado ao campo — `src/pages/auth/AuthFormPanel.tsx:196-210 (e 258-266, 315-323, 340-348, 385-393)`
18. **[medio]** Saúde dos serviços e status do realtime só por cor, com explicação presa a hover do mouse — `src/components/layout/SystemPulse.tsx:84-112`
19. **[medio]** Texto de 12px a 3,38:1 nos rótulos dos cartões de indicadores — `src/pages/Envios.tsx:883`
20. **[medio]** Campos de cotação rápida e do assistente sem rótulo acessível — `src/components/freight/QuickQuoteWidget.tsx:63-80`
21. **[medio]** Frete interno: hora digitada é gravada como UTC e aparece 3h mais cedo na lista — `src/pages/FretesInternosForm.tsx:43-48 (input) + src/pages/FretesInternos.tsx:271 (insert), :303 (update), :588 (render)`
22. **[medio]** Pulso Operacional inventa um evento "Sincronização com transportadoras concluída" a cada 30s — `src/components/analytics/OperationalPulse.tsx:64-69 e :80-88`
23. **[medio]** Fatura de transportadora é excluída logicamente mas não existe na Lixeira — só volta por SQL — `src/pages/FaturasTransportadora.tsx:357-372 e src/hooks/data/useDeletedRecords.ts:14-21`
24. **[medio]** Duas feature flags com interruptor no painel de Configurações que nenhum código lê — incluindo 'Bloqueio geográfico por IP' — `src/components/automation/FeatureFlagsManager.tsx:213 (monta toggle para toda linha de feature_flags)`
25. **[medio]** Regra max-lines existe mas é 100% silenciada: todos os 71 arquivos acima de 400 linhas têm `/* eslint-disable max-lines */` — `eslint.config.js:81 + src/pages/CotacaoMultiCanal.tsx:1 (e mais 70 arquivos)`
26. **[medio]** Tipos do banco escritos à mão em vez dos gerados: 8591 linhas de `types.ts`, só 2 arquivos usam `Tables<>`, 125 `as unknown as` para contornar — `src/components/security/GeoBlockingPanel.tsx:48 vs src/hooks/security/useGeoBlocking.ts:9`
27. **[medio]** Convenção de mensagem de erro parada no meio: 117 call sites ainda concatenam `error.message` cru, 35 usam `descreverFalha`, e nada no CI cobra — `src/lib/mensagensErro.ts:1-8 vs src/pages/Clientes.tsx:497`
28. **[medio]** Consulta "lista de transportadoras para escolher" copiada em 3+ telas, com o filtro `homologada` aplicado em umas e não em outras — `src/pages/Envios.tsx:518-522, src/components/coletas/PickupDialog.tsx:227-230, src/pages/ConfiguracoesFrete.tsx:222-228, src/hooks/logistics/useFreightQuotation.tsx:85-89`
29. **[medio]** CotacaoMultiCanal.tsx: 2109 linhas, 25 `useState` e a orquestração multicanal inteira (incluindo casamento provedor→transportadora) dentro do componente de página — `src/pages/CotacaoMultiCanal.tsx:205-1276`
30. **[medio]** O orcamento de peso do repo nao cobre dois chunks que o index.html pre-carrega (vendor-supabase e vendor-router) — `.size-limit.json:11-21 (bucket "preload imediato")`
31. **[medio]** O shell do app logado (menu, header, barra inferior, leitor de QR) esta no chunk de entrada e e baixado por quem so abre a tela de login ou um rastreio publico — `src/components/common/RotasDoRegistro.tsx:2 e :46`
32. **[medio]** Menu lateral do celular nao fecha ao navegar — `src/components/layout/MenuLateralCelular.tsx:22 e src/components/layout/AppSidebar.tsx:291-297`
33. **[medio]** Alvo de toque de ~22px para fechar o painel de rota no mapa — `src/pages/MapaRotas.tsx:410-415`
34. **[medio]** SW em autoUpdate recarrega a tela do operador sem pedir, e o banner "Atualizar" criado para isso e inerte — `vite.config.ts:81 (registerType: "autoUpdate") + src/components/pwa/UpdatePrompt.tsx:21-29,59-69 + dist/sw.js:1`
35. **[medio]** Link publico de rastreio chega ao cliente com preview de ERP interno e og:url/canonical apontando para a home — `index.html:21,28-31 + vercel.json:4-9 + src/pages/RastreamentoPublico.tsx:200-216`
36. **[baixo]** Não existe teste axe no repo, e o eslint desliga a regra de rótulo apontando para esse teste inexistente — `eslint.config.js:106-116`
37. **[baixo]** Auditoria de frete exibe "Infinity%" quando o valor da tabela é zero — `src/components/freight/FreightAudit.tsx:88-96 e :193`
38. **[baixo]** Card "Últimas Alterações" não distingue "sem alterações" de "falhou ao carregar" — `src/components/freight/FreightAudit.tsx:46-58 e :206-219`
39. **[baixo]** Agendamento mensal: o campo "Dia do Mês" não pode ser apagado e some como dia 1 sem avisar — `src/components/reports/ScheduledReportForm.tsx:150-160`
40. **[baixo]** Despachos é a única lista cujo filtro não está na URL: some ao recarregar ou ao voltar — `src/pages/Despachos.tsx:232`
41. **[baixo]** Fuso horário: provider montado no app, nenhum consumidor e nenhuma tela para escolher — `src/components/LazyProviders.tsx:23 e src/hooks/common/useTimezone.tsx:82,92`
42. **[baixo]** 24 hooks e componentes exportados que nenhum arquivo de produção importa (código morto) — `src/hooks/common/useTimezone.tsx:92, src/components/security/PermissionGate.tsx:117, src/hooks/common/useOnlineStatus.tsx:60 e 206, src/hooks/data/useRealtime.tsx:319, src/hooks/logistics/useLogisticsCalendar.tsx:179, src/hooks/notifications/useNotifications.tsx:146, src/hooks/common/useDebounce.ts:14, src/hooks/common/useKeyboardShortcuts.ts:196 e 298, src/hooks/common/useMediaQuery.ts:48 (+usePrefersDarkMode, usePrefersReducedMotion no mesmo arquivo), src/components/pwa/InstallPrompt.tsx:152, src/components/pwa/OfflineBanner.tsx:67, src/components/common/ErrorBoundary.tsx:209 e 233, src/components/common/StatsCard.tsx:79, src/components/common/StepProgress.tsx:269, src/components/common/Timeline.tsx:123, src/components/common/PageTransition.tsx:129, src/components/onboarding/OnboardingTooltip.tsx:158 e 184, src/components/accessibility/LiveRegion.tsx:62, src/components/accessibility/ReducedMotion.tsx:80, src/components/notifications/BrowserNotificationPrompt.tsx:109`
43. **[baixo]** src/integrations/supabase/types.ts está atrás do banco: coletas.singu_fornecedor_id existe em produção e não no tipo — `src/integrations/supabase/types.ts (bloco Tables.coletas.Row)`
44. **[baixo]** inventario/estado/rotas.json — a fonte de consulta de rotas/hooks/edges dos agentes — está desatualizado desde 2026 — `inventario/estado/rotas.json (último commit 6b52e4e, o mesmo de src/lib/rotasComElemento.ts)`
45. **[baixo]** vi.mock aponta para módulo que não existe — o mock é inerte e o teste carrega o componente real — `src/components/layout/MainLayout.onboarding.test.tsx:62-64`
46. **[baixo]** `STATUS_TONE` + `StatusIcon` copiados em 3 painéis SLO irmãos, com rótulo divergente para o mesmo status na mesma tela — `src/components/rodonaves/RTEGatewaySLOPanel.tsx:22, src/components/rodonaves/RTESLOHistoryPanel.tsx:10, src/components/rodonaves/RTESLOReportPanel.tsx:22-32`
47. **[baixo]** 179 `.limit(N)` com número mágico em 12 valores distintos, sem constante central — embora `queryConfig.ts` exista exatamente para esse tipo de ajuste — `src/lib/queryConfig.ts:9-32 vs src/pages/Clientes.tsx:259, src/pages/Envios.tsx:522`
48. **[baixo]** Duas dependências de produção instaladas e sem nenhum import; `@testing-library/dom` declarado em `dependencies` — `package.json:66, package.json:90, package.json:98`
49. **[baixo]** Duas APIs de aviso convivem: sonner direto em 187 arquivos e o shim `useToast` em 17, mantido só por compatibilidade — `src/hooks/ui/use-toast.ts:1-58`
50. **[baixo]** tailwind-merge (107 kB) e sonner (68 kB) moram no chunk de entrada: todo deploy obriga todo usuario a baixar os dois de novo — `vite.config.ts:22 (entrada vendor-clsx) / src/lib/utils.ts:2 / src/App.tsx:2`
51. **[baixo]** Painel inicial faz duas consultas em fila que poderiam ser paralelas — `src/hooks/analytics/useDashboardMetrics.tsx:76-91`
52. **[baixo]** A tela de auditoria revalida a cada volta de aba, contrariando a estrategia global, e puxa ate 500 linhas — `src/hooks/security/useAuditLogs.tsx:66 e :78`
53. **[baixo]** Nome do cliente cortado em 100px sem tooltip no relatorio de fretes abusivos — `src/pages/InteligenciaFrete.tsx:651`
54. **[baixo]** Cabecalho da Gestao de Box nao quebra no celular: busca de 240px fixos empurra "Smart Allocate" para fora — `src/pages/GestaoBox.tsx:263-290`
55. **[baixo]** Erro cru do Supabase, em ingles, como mensagem de erro no cadastro de conta — `src/pages/Auth.tsx:168-175`
56. **[baixo]** Coordenada do motorista truncada em 150px: a longitude some no celular — `src/pages/RastreamentoMotorista.tsx:235`
57. **[baixo]** CSP confia em script de *.supabase.co inteiro, não só no projeto oficial — `vercel.json:40 (e index.html:6)`
58. **[baixo]** public/offline.html e código morto: o navigateFallback é index.html e nenhuma rota do SW aponta para ele — `vite.config.ts:88-94 + public/offline.html:1 + dist/sw.js:1`
59. **[baixo]** Ícone das notificações push aponta para SVG que não está no precache (e o Chrome Android não o renderiza) — `public/push-sw.js:23-24`
60. **[baixo]** manifest.json fora do precache: PWA instalado perde os metadados de instalação quando a rede falha — `vite.config.ts:82-87 + public/manifest.json:1`
61. **[baixo]** Sem <noscript> no body: splash fica eterna se o JS não executar, e é a página pública que mais sofre — `index.html:57-100 + src/main.tsx:92-100`
62. **[baixo]** Atalhos do manifest declaram 96x96 para um arquivo de 192x192 — `public/manifest.json:42-48, 55-61, 67-73`

---

## Achados confirmados

### 1. Texto `id="cli-uf"` renderizado cru dentro do campo UF no cadastro de clientes (e label orfao)

- **Severidade:** critico
- **Dimensao:** Responsividade e UX
- **Onde:** src/pages/ClientesForm.tsx:108

**Evidencia**

Codigo: `<SelectTrigger> id="cli-uf"` (o atributo foi escrito DEPOIS do `>`). Compilado com o esbuild do repo, vira: `React.createElement(SelectTrigger, null, ' id="cli-uf"', React.createElement(SelectValue, null))` — ou seja, uma string literal como primeiro filho do gatilho. O `<Label htmlFor="cli-uf">UF</Label>` (linha 103) aponta para um id que nao existe em elemento nenhum. `npx eslint src/pages/ClientesForm.tsx` passa sem nenhum aviso, entao o gate de lint nao vê isso. Rota viva: `{ path: "/clientes", tipo: "privada", alvo: "Clientes" }` (src/lib/rotasComElemento.ts:120), formulario montado em src/pages/Clientes.tsx:1023 e 1060.

**Impacto no uso real**

Quem cadastra ou edita cliente (comercial/operacao, em /clientes) vê o texto `id="cli-uf"` impresso dentro do seletor de UF, ao lado do estado escolhido — codigo tecnico cru na cara do usuario, nos dois dialogos (Novo e Editar). Alem disso, tocar/clicar no rotulo "UF" nao abre o seletor (o label nao esta ligado a nada) e leitor de tela anuncia o campo sem nome.

**Correcao**

Mover o atributo para dentro da tag:
```tsx
<SelectTrigger id="cli-uf">
  <SelectValue />
</SelectTrigger>
```

**Conferido por refutacao:** src/pages/ClientesForm.tsx:103-108 e literalmente `<Label htmlFor="cli-uf">UF</Label>` seguido de `<SelectTrigger> id="cli-uf"` com `<SelectValue />` na linha seguinte. O atributo esta fora da tag, virou filho de texto do gatilho; nenhum elemento no arquivo tem `id="cli-uf"` (o vizinho `cli-cidade` esta correto: `<Input value={...} id="cli-cidade" />`, linha 98). Confirma o texto cru no seletor e o label apontando para id inexistente.

### 2. Comentário de código vira texto na tela em 5 telas (lido pelo leitor de tela)

- **Severidade:** alto
- **Dimensao:** Acessibilidade
- **Onde:** src/components/coletas/PickupConference.tsx:216; src/components/predictions/DelayPredictionPanel.tsx:221; src/pages/RastreamentoRealTime.tsx:727; src/pages/Envios.tsx:1017; src/pages/Clientes.tsx:805

**Evidencia**

Os comentários estão na posição de *filho* JSX (a linha anterior fecha a tag de abertura com `>`), não dentro de expressão `{}`. Em PickupConference.tsx:214-217: `className="flex flex-col gap-4"` / `>` / `// ACIONAVEL traz role=button e tabIndex=0 (etapa 154)` / `<div`. Comprovado: `cat t.jsx | npx esbuild --loader=jsx --jsx=transform` devolve `React.createElement("div", { className: "x" }, "// ACIONAVEL traz role=button e tabIndex=0 (etapa 154)", ...)` — o comentário é um nó de texto. Em Clientes.tsx:805 o mesmo acontece com `/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */`, que além de aparecer na tela não suprime regra nenhuma.

**Impacto no uso real**

Quem usa leitor de tela ouve `// ACIONAVEL traz role=button e tabIndex=0 (etapa 154)` antes do conteúdo real em: conferência de coleta (PickupConference), painel de previsão de atraso, rastreamento em tempo real, lista de envios e lista de clientes. Em Clientes a string do eslint aparece acima do nome de cada cliente. Também é lixo visível para qualquer usuário — vazamento de comentário interno na UI de produção.

**Correcao**

Envolver em chaves nos 5 pontos. Ex. src/components/coletas/PickupConference.tsx:216:
- `            // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)`
+ `            {/* ACIONAVEL traz role=button e tabIndex=0 (etapa 154) */}`
Em src/pages/Clientes.tsx:805, como a diretiva eslint precisa ser comentário de verdade, mover a linha para dentro da expressão pai ou simplesmente removê-la (o `<p>` já recebe `{...ACIONAVEL}` + `onKeyDown`, então a regra não dispara).

**Conferido por refutacao:** Os 5 pontos existem e estão em posição de filho JSX. PickupConference.tsx:214-217 fecha os atributos com `className="flex flex-col gap-4"` / `>` e a linha seguinte é `            // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)` antes de `<div`. Mesmo padrão em DelayPredictionPanel.tsx:221 (depois do `>` do div de borda), RastreamentoRealTime.tsx:727 (depois do `</p>` do rótulo, dentro do `<div className="space-y-3">`), Envios.tsx:1017 (dentro de `<div className="flex flex-wrap items-center gap-3 mb-1.5">`) e Clientes.tsx:805 com `/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */` dentro de `<div className="flex-1 min-w-0">`. Em JSX, texto nessa posição vira nó de texto — os comentários são renderizados. A diretiva eslint em Clientes de fato não suprime nada (e o `<p>` já recebe `{...ACIONAVEL}` + `onKeyDown`, visto nas linhas 806-812).

### 3. Cartão do Kanban de entregas é inalcançável pelo teclado (falta o spread ACIONAVEL)

- **Severidade:** alto
- **Dimensao:** Acessibilidade
- **Onde:** src/pages/KanbanEntregas.tsx:106-118

**Evidencia**

O comentário promete o spread, mas ele não existe:
```
// ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
<div
  ref={setNodeRef}
  className={cn("p-3 rounded-xl ... cursor-pointer", ...)}
  onClick={() => navigate(`/entregas/${entrega.id}`)}
  aria-label={`Abrir entrega ${entrega.numero_entrega}`}
  onKeyDown={onKeyDownAcionavel(() => navigate(`/entregas/${entrega.id}`))}
>
```
`grep -n "ACIONAVEL\|tabIndex\|role=" src/pages/KanbanEntregas.tsx` devolve só linha 56 `import { FOCO_ACIONAVEL }`, linha 106 (comentário) e linha 129 (uso em outro botão): `ACIONAVEL` nunca é importado nem espalhado. Varredura do repo: é o único clicável não-interativo sem role/tabIndex entre os 15 encontrados — todos os outros têm `{...ACIONAVEL}`, `propsDa` ou `propsLinha`.

**Impacto no uso real**

Na tela /kanban-entregas o cartão não entra na ordem de Tab, então o `onKeyDown` nunca dispara: quem navega por teclado não consegue abrir nenhuma entrega pelo quadro (só pelo botão de arrastar, que serve para outra coisa). Sem `role`, o `aria-label` em `<div>` genérico também não é exposto de forma confiável — o leitor de tela lê o conteúdo cru do cartão e não anuncia que é acionável.

**Correcao**

src/pages/KanbanEntregas.tsx:56 → `import { ACIONAVEL, FOCO_ACIONAVEL, onKeyDownAcionavel } from "@/lib/cardAcionavel";` e no `<div>` da linha 107 acrescentar o spread e o anel de foco:
```
  className={cn("p-3 rounded-xl ... cursor-pointer", FOCO_ACIONAVEL, ...)}
  {...ACIONAVEL}
  onClick={...}
```

**Conferido por refutacao:** KanbanEntregas.tsx:105-118 confere: o comentário `// ACIONAVEL traz role=button e tabIndex=0 (etapa 154)` está na linha 105 e o `<div ref={setNodeRef}` abaixo tem apenas `className`, `onClick`, `aria-label={`Abrir entrega ${entrega.numero_entrega}`}` e `onKeyDown={onKeyDownAcionavel(...)}` — nenhum `tabIndex`, nenhum `role`, nenhum `{...ACIONAVEL}`. Os imports das linhas 56 e 66 trazem só `FOCO_ACIONAVEL` e `onKeyDownAcionavel`; `ACIONAVEL` não é importado. Sem tabIndex o div não entra na ordem de Tab, então o onKeyDown registrado nunca recebe tecla (o único foco do cartão é o botão de arrastar da linha 121-134, que faz `e.stopPropagation()` no click).

### 4. Status do pedido na página pública de rastreio com contraste de 1,85:1 (tema claro sem --success/--warning)

- **Severidade:** alto
- **Dimensao:** Acessibilidade
- **Onde:** src/index.css:103-106 e 120-144; src/pages/RastreamentoPublico.tsx:289, 110-136, 368-377

**Evidencia**

`src/pages/RastreamentoPublico.tsx:289` força o tema claro: `<div className="light min-h-screen bg-background text-foreground...">`. O bloco `.light` (src/index.css:120-144) redefine --background, --card, --muted-foreground, --nav-foreground, mas **não** redefine `--success: 160 84% 39%` nem `--warning: 45 93% 47%` (só existem em `:root`, linhas 103-106, calibrados para fundo escuro). O badge do status usa essas cores sobre `--card: 0 0% 100%`:
```
<Badge variant="outline" className={cn("mb-2 px-3 py-1 font-bold rounded-full border-none",
  statusInfo.color.replace("text-","bg-") + "/10", statusInfo.color)}>{statusInfo.label}</Badge>
```
com `color: "text-warning"` em `em_transito` e `saiu_entrega` e `text-success` em `entregue`/`finalizado`. Contraste WCAG calculado: text-warning sobre bg-warning/10 em card branco = **1,85:1**; text-success = **2,36:1**; text-destructive = 3,32:1. Mínimo exigido: 4,5:1.

**Impacto no uso real**

O destinatário final (link público, normalmente no celular, muitas vezes sob sol) não consegue ler justamente o rótulo que foi buscar — "Em Trânsito", "Saiu para Entrega", "Entregue". O ícone ao lado usa a mesma cor, então não há sinal de reforço. Quem tem baixa visão ou daltonismo fica sem a informação principal da página. É a tela mais exposta do produto, sem login.

**Correcao**

Adicionar os tokens no bloco `.light` de src/index.css (linha ~143, junto de --nav-foreground):
```
    --success: 160 84% 26%;
    --warning: 38 95% 28%;
```
(26%/28% de luminosidade dão ≥4,5:1 sobre branco mantendo o matiz). Nada muda no tema escuro, que continua lendo os valores de `:root`.

**Conferido por refutacao:** RastreamentoPublico.tsx:289 força `className="light min-h-screen bg-background text-foreground..."`. O bloco `.light` em src/index.css:121-144 redefine --background, --card (`0 0% 100%`), --muted-foreground e --nav-foreground, e termina no --nav-foreground sem tocar em --success nem --warning, que ficam só em `:root` (linhas 103 e 105: `--success: 160 84% 39%`, `--warning: 45 93% 47%`). O badge das linhas 368-377 aplica `statusInfo.color.replace("text-","bg-") + "/10"` junto de `statusInfo.color`, e o mapa de status (linhas 108-136) usa `text-warning` em `em_transito` e `saiu_entrega` e `text-success` em `entregue`/`finalizado`. Recalculei o contraste de hsl(45 93% 47%) sobre o fundo branco com 10% da mesma cor: 1,72:1 (o auditor diz 1,85 — mesma ordem de grandeza, ambos muito abaixo de 4,5:1). O ícone da linha 366 usa a mesma cor, então não há reforço.

### 5. Envios: previsão de entrega vira meia-noite UTC — entrega fica "atrasada" 3h antes e a data exibida é a do dia anterior

- **Severidade:** alto
- **Dimensao:** Bugs de UI
- **Onde:** src/pages/Envios.tsx:1331-1337 (input date), :583 (insert), :1066-1070 (render) + src/hooks/logistics/useSLAAlerts.tsx:75-78

**Evidencia**

Input: `<Input id="envios-previsao" type="date" value={form.previsao_entrega} ...>` devolve "2026-12-25". Gravação: `previsao_entrega: d.previsao_entrega || null` em `entregas.previsao_entrega TIMESTAMP WITH TIME ZONE` (migrations/20251215123841…sql:109). Medido no banco: `'2026-12-25'::timestamptz` → `2026-12-25T00:00:00+00:00` (sessão em UTC). Render da lista: `format(new Date(e.previsao_entrega), "dd MMM")`; executado com `TZ=America/Sao_Paulo` → `24/12/2026`. SLA: `const previsao = parseISO(e.previsao_entrega); const atrasado = isPast(previsao); const horasRestantes = differenceInHours(previsao, now);`.

**Impacto no uso real**

O operador marca a previsão para 25/12 e o card do envio mostra "24 dez". Pior: a entrega passa a contar como atrasada (risco "crítico" no painel de SLA e na trigger `previsao_entrega < NOW()`) a partir das 21h do dia 24 — alarme de atraso num envio que ainda está no prazo, e o horas-restantes sai 3h menor em todos os cálculos de risco.

**Correcao**

Gravar o fim do dia local em vez do texto cru, na linha 583: `previsao_entrega: d.previsao_entrega ? new Date(`${d.previsao_entrega}T23:59:59`).toISOString() : null` (prazo é limite do dia; se a intenção for início do dia, usar `T00:00:00`, que já corrige o deslocamento).

**Conferido por refutacao:** Confirmado inteiro. Envios.tsx:1331-1337 é `type="date"` gravando o texto cru; :583 grava `previsao_entrega: d.previsao_entrega || null` em `entregas.previsao_entrega`, que o catálogo confirma como `timestamp with time zone`; sessão do banco em UTC, então "2026-12-25" vira `2026-12-25T00:00:00+00:00`. Render :1066-1070 usa `format(new Date(...), "dd MMM")` (tem guarda `isValid`, que não ajuda aqui) e `TZ=America/Sao_Paulo` devolve 24/12/2026. useSLAAlerts.tsx:75-78 confirmado (`parseISO`, `isPast`, `differenceInHours`), e o banco tem de fato lógica de atraso: `pg_get_functiondef ... ilike '%previsao_entrega <%'` devolve `rebuild_sla_alerts` e `notify_entrega_atrasada`. Ou seja, o alarme de atraso dispara às 21h do dia anterior e o horas-restantes sai 3h menor, como descrito.

### 6. Coleta: data prevista exibida um dia antes da que foi salva (ficha, PDF e calendário)

- **Severidade:** alto
- **Dimensao:** Bugs de UI
- **Onde:** src/components/coletas/PickupDialog.tsx:275 (grava) e :196 (relê) + src/components/coletas/PickupDetailsDialog.tsx:603 e :317 + src/hooks/logistics/useLogisticsCalendar.tsx:90 + src/pages/Coletas.tsx:998

**Evidencia**

Grava o texto do `<input type="date">`: `data_prevista_coleta: values.data_prevista_coleta || null` (coluna TIMESTAMPTZ, migrations/20251215123841…sql:54) → `2026-12-25T00:00:00+00:00`. O form relê por UTC (`new Date(pickup.data_prevista_coleta).toISOString().split("T")[0]`) e mostra 25/12, mas a ficha mostra por hora local (`format(new Date(pickup.data_prevista_coleta), "dd MMM yyyy", { locale: ptBR })`) e o calendário usa `date: new Date(coleta.data_prevista_coleta)`. Executado com `TZ=America/Sao_Paulo`: toISOString → `2026-12-25`, toLocaleDateString → `24/12/2026`, getDate → `24`.

**Impacto no uso real**

A mesma coleta aparece com duas datas: 25/12 ao editar, 24/12 na ficha de detalhe, no PDF enviado ao fornecedor/transportadora e no Calendário Logístico. Coleta agendada no dia errado. Além disso `new Date(c.data_prevista_coleta) < new Date()` (Coletas.tsx:998) pinta o cartão como atrasado a partir das 21h do dia anterior ao previsto.

**Correcao**

Mesma normalização na gravação (PickupDialog.tsx:275): `data_prevista_coleta: values.data_prevista_coleta ? new Date(`${values.data_prevista_coleta}T00:00:00`).toISOString() : null`, e trocar a releitura da linha 196 por `format(new Date(pickup.data_prevista_coleta), "yyyy-MM-dd")` para o form e a ficha falarem do mesmo dia local.

**Conferido por refutacao:** Todos os cinco pontos conferem. PickupDialog.tsx:275 grava `data_prevista_coleta: values.data_prevista_coleta || null` (coluna confirmada TIMESTAMPTZ no catálogo) e :194-196 relê por UTC (`new Date(...).toISOString().split("T")[0]`); PickupDetailsDialog.tsx:317 (PDF, `format(..., "dd/MM/yyyy")`) e :602-605 (ficha, `format(..., "dd MMM yyyy")`) leem por hora local; useLogisticsCalendar.tsx:90 é `date: new Date(coleta.data_prevista_coleta)`; Coletas.tsx:996-998 é `c.data_prevista_coleta && new Date(c.data_prevista_coleta) < new Date()` para marcar atrasado. Executado com TZ=America/Sao_Paulo sobre `2026-12-25T00:00:00+00:00`: `toLocaleDateString` = 24/12/2026 e `getDate()` = 24. Duas datas para a mesma coleta, confirmado.

### 7. Gestão de Box: duas entregas vão para o mesmo box quando o bipe é rápido (sem trava de concorrência)

- **Severidade:** alto
- **Dimensao:** Bugs de UI
- **Onde:** src/pages/GestaoBox.tsx:184-205 e :265-274 + src/hooks/logistics/useBoxManagement.tsx:146-150, :264-271

**Evidencia**

`alocarCodigo` escolhe o box a partir do estado já renderizado: `const freeBox = boxes.find((b) => !b.isOccupied); if (freeBox) { await allocateToBox(freeBox.number, delivery.id, delivery.version); setScanValue(""); }`. O `<form onSubmit={handleScan}>` e seu `<Input ref={scanInputRef} ...>` (linhas 265-273) não têm `disabled` nenhum, e o hook só expõe `{ boxes, pendingDeliveries, isLoading, allocateToBox, ... }` — `allocateMutation.isPending` não sai do hook. A escrita é `update({ box_alocado: boxId }).eq("id", deliveryId).eq("version", version)`, sem nenhuma checagem de box ocupado; confirmado no catálogo do banco pelo MCP que `entregas` não tem índice único em `box_alocado` (22 índices listados, nenhum sobre essa coluna).

**Impacto no uso real**

Leitor de código de barras bipa duas etiquetas em sequência (<1s): as duas leituras veem o mesmo `boxes` desatualizado, pegam o mesmo box livre e as duas entregas ficam com `box_alocado = "07"`. O painel só mostra uma delas (`deliveries.find(d => d.box_alocado === boxId)`), a outra some do grid e da lista de pendentes — o volume fica perdido no galpão. E ao liberar o box, `removeFromBox` dá update por `.eq("box_alocado", boxId)` e esvazia as duas de uma vez.

**Correcao**

Expor o pending no hook (`return { ..., alocando: allocateMutation.isPending }`) e barrar a segunda leitura na página: no início de `alocarCodigo`, `if (alocando) return;`, e `disabled={alocando}` no `<Input>` do formulário de bipe.

**Conferido por refutacao:** Confirmado e um pouco pior do que o relatado. GestaoBox.tsx:184-200 escolhe `boxes.find((b) => !b.isOccupied)` do estado já renderizado; o `<form onSubmit={handleScan}>` e o `<Input ref={scanInputRef}>` (:265-273) não têm `disabled`; useBoxManagement.tsx:265-271 devolve `{ boxes, pendingDeliveries, isLoading, allocateToBox, removeFromBox, toggleCrossDocking }` — `allocateMutation.isPending` realmente não é exposto; a escrita (:145-150) é `update({ box_alocado: boxId }).eq("id", deliveryId).eq("version", version)` sem checar ocupação. Consultei `pg_indexes` para `entregas` filtrando por `box_alocado`: zero linhas, nenhum índice (muito menos único) sobre a coluna. O painel lê `deliveries.find((d) => d.box_alocado === boxId)` (useBoxManagement.tsx:113), então a segunda entrega some mesmo. Agravante não citado: `removeMutation` (:212-221) faz `.select(...).eq("box_alocado", boxId).single()`, que com duas linhas lança erro, e o update seguinte limpa as duas sem registrar histórico.

### 8. Cotação de frete é apagada de verdade (DELETE), com um clique e sem confirmação, numa tabela que tem deleted_at

- **Severidade:** alto
- **Dimensao:** Integracao e rotas
- **Onde:** src/services/api/logisticsService.ts:131-138 e src/components/freight/CotacoesFreteManager.tsx:102-112

**Evidencia**

logisticsService.ts:133 → `() => supabase.from("cotacoes_frete").delete({ count: "exact" }).eq("id", id),`. CotacoesFreteManager.tsx:107 → `onClick={() => deleteCotacao.mutate(c.id)}` (botão ghost com Trash2, sem AlertDialog e sem useConfirm/confirmDelete — o arquivo não importa nada de confirmação: imports em :1-13). A tabela TEM exclusão lógica (medido no banco oficial jvfhclubfpxrtrrazrgr em 2026-12-26: `cotacoes_frete` está entre as 9 tabelas de public com coluna `deleted_at`), e `cotacoes_frete` NÃO está em TABELAS_LIXEIRA (src/hooks/data/useDeletedRecords.ts:14-21). Montado em rota do menu: src/pages/CotacaoFrete.tsx:323 `<CotacoesFreteManager />` em /cotacao-frete.

**Impacto no uso real**

Quem usa /cotacao-frete perde a cotação para sempre num clique errado: não há 'tem certeza?', não há desfazer e não há Lixeira. Junto vai o histórico de preço daquela entrega (valor, prazo, protocolo, resposta da transportadora) que alimenta conciliação e apuração de frete final. É o único DELETE físico do front numa tabela com deleted_at — contraria docs/SOFT_DELETE_POLICY.md.

**Correcao**

Em logisticsService.ts trocar por exclusão lógica e, em fetchCotacoes (linha 40), passar a filtrar:
```ts
async deleteCotacao(id: string): Promise<void> {
  const { count } = await BaseService.call(
    () => supabase.from("cotacoes_frete")
      .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
      .eq("id", id).is("deleted_at", null),
    { category: "cotacoes_frete", message: "Excluir cotacao" },
  );
  assertGravou(count, "Excluir a cotação");
}
```
e no fetchCotacoes acrescentar `.is("deleted_at", null)` depois do `.select(...)`. No botão, usar o ConfirmProvider já montado no App.tsx:136:
```tsx
const { confirmDelete } = useConfirm();
...
onClick={async () => { if (await confirmDelete("esta cotação de frete")) deleteCotacao.mutate(c.id); }}
```

**Conferido por refutacao:** Tudo que ele cita existe. src/services/api/logisticsService.ts:131-138 é literalmente `() => supabase.from("cotacoes_frete").delete({ count: "exact" }).eq("id", id)`; src/components/freight/CotacoesFreteManager.tsx:102-112 é um Button ghost com Trash2 e `onClick={() => deleteCotacao.mutate(c.id)}`, e os imports em :1-13 não trazem AlertDialog nem useConfirm. Medi no banco oficial jvfhclubfpxrtrrazrgr: 9 tabelas de public têm `deleted_at` e `cotacoes_frete` é uma delas; TABELAS_LIXEIRA (src/hooks/data/useDeletedRecords.ts:14-21) tem só 6 e não a inclui. Confirmei também a exclusividade: `grep ".delete(" src/` só devolve dois DELETE físicos no front (freight_webhooks e este), e só este cai numa tabela com deleted_at. Reforço que o auditor não viu: a migration 20261215160000_prazo_despacho_e_frete_apurado.sql:417 cria gatilho `after insert or update of selecionada, valor, deleted_at on public.cotacoes_frete` — o banco espera exclusão lógica, e o DELETE físico pula esse gatilho. O que corrijo é a severidade: a policy de DELETE é `has_role(auth.uid(), 'admin'::app_role)` (medido em pg_policies), então só admin consegue apagar, uma linha por clique, sem cascata nem perda em massa — é alto, não crítico.

### 9. Sentry cai dentro do chunk vendor-react (pre-carregado) e so em producao: +53 kB gzip bloqueando a primeira tela, e o gate de peso nunca ve isso

- **Severidade:** alto
- **Dimensao:** Performance
- **Onde:** vite.config.ts:15 (regra de chunk) + src/main.tsx:3 (import estatico) + .github/workflows/ci-nexus.yml:156-160 (build do gate sem a variavel)

**Evidencia**

vite.config.ts:15 -> `["vendor-react", ["react-dom", "/react/"]]`. O caminho `node_modules/@sentry/react/...` contem a agulha `/react/`, entao o SDK inteiro vai para `vendor-react`, que o index.html pre-carrega (`<link rel=modulepreload href="/assets/vendor-react-*.js">`). Medido nesta sessao, mesmo commit, dois builds: sem DSN `vendor-react` = 178.296 bytes / 58.461 gzip; com `VITE_SENTRY_DSN` setado (a config real de producao) = 330.700 bytes / 111.331 gzip. Na API do Vercel a variavel `VITE_SENTRY_DSN` (id lLHquU5GsVEu0F4S) existe com `target: ["production"]` e em nenhum outro ambiente. O step `Build (para medir bundle)` (ci-nexus.yml:156) roda `npm run build` sem bloco `env:`, logo a CI sempre mede o build sem Sentry. Resultado: o bucket "preload imediato" do .size-limit.json, cujo limite e 124 kB, mede 117,7 kB na CI e 170,8 kB no build com DSN — 46,8 kB acima do proprio teto. Somando tudo que o index.html pre-carrega no build com DSN: 361.684 bytes de JS gzip + 30,4 kB de CSS antes de pintar a tela de login.

**Impacto no uso real**

Todo mundo que abre loggi.gift.app.br — inclusive quem so vai digitar a senha ou abrir um link publico de rastreio — baixa e executa ~53 kB gzip (152 kB crus) a mais de JavaScript antes da primeira tela aparecer, em celular 4G isso e meio segundo a mais de tela branca. E o teto de peso que o dono criou justamente para impedir isso esta cego: ele aprova 117,7 kB enquanto producao serve 170,8 kB no mesmo bucket.

**Correcao**

Dois passos pequenos. (1) Tirar o Sentry de dentro do vendor-react, inserindo a entrada ANTES da linha 15 de vite.config.ts (a primeira agulha que casa vence): `["vendor-sentry", ["@sentry"]],`. (2) Fazer a CI medir o build de producao, em .github/workflows/ci-nexus.yml:156: `- name: Build (para medir bundle)\n  run: npm run build\n  env:\n    VITE_SENTRY_DSN: ${{ vars.VITE_SENTRY_DSN }}` (basta um DSN de formato valido, nao precisa ser o real). So com (1)+(2) o chunk para de inflar o vendor-react e o gate passa a reprovar quando o peso real sobe. NAO VERIFICADO/decisao do dono: para de fato tirar os 53 kB do caminho critico seria preciso trocar o `import * as Sentry from "@sentry/react"` (main.tsx:3) por `void import("@sentry/react").then((S) => S.init({...}))` — isso custa a transacao de pageload, ou seja, os Web Vitals que a etapa descrita em main.tsx:19-24 foi atras de habilitar.

**Conferido por refutacao:** Reproduzi os dois builds no HEAD 24a479c (mesmo hash de chunk que o auditor cita, index-nqgEl13U.js). vite.config.ts:15 e exatamente ["vendor-react", ["react-dom", "/react/"]] e nenhuma entrada anterior (linha 13 vite/preload-helper, linha 14 react-router) casa com node_modules/@sentry/react/. Medido: sem DSN vendor-react = 178.296 B / 58.461 gzip; com VITE_SENTRY_DSN = 330.700 B / 111.331 gzip (delta 52,9 kB gzip). O bucket "preload imediato" (.size-limit.json:11-21, limite 124 kB) soma 117,9 kB sem DSN e 170,8 kB com DSN. .github/workflows/ci-nexus.yml:156-157 e so `name:` + `run: npm run build`, sem `env:`, e grep VITE_SENTRY em .github/ nao devolve nada: a CI mede sempre o build sem Sentry. Na API do Vercel a variavel VITE_SENTRY_DSN (id lLHquU5GsVEu0F4S) existe so com target ["production"], criada em 25/12/2026 15:30 UTC, e o ultimo deploy de producao READY e de 26/12/2026 00:47 UTC (commit 394b503d, main) — ou seja, producao foi construida COM o DSN; a observacao do AGENTS.md sobre congelamento desde 07/12 nao vale mais. Ressalva a correcao proposta: @sentry/react continua sendo import estatico de main.tsx:3, entao o chunk vendor-sentry criado pelo passo (1) tambem entra no index.html como modulepreload e, como nao esta listado no bucket, o gate segue cego mesmo depois de (1)+(2) — a entrada dist/assets/vendor-sentry-*.js precisa ir junto no .size-limit.json.

### 10. Assistente de IA abre em painel de 400px fixos, sem teto abaixo do breakpoint sm — 40px ficam fora da tela em 360px

- **Severidade:** alto
- **Dimensao:** Responsividade e UX
- **Onde:** src/components/layout/AppSidebar.tsx:468 e src/components/layout/MobileQuickActions.tsx:196

**Evidencia**

Ambos: `<SheetContent side="right" className="w-[400px] sm:w-[540px] p-0">`. A base (src/components/ui/sheet.tsx:41) traz `w-[85vw] sm:w-3/4 sm:max-w-sm`, mas o `cn()` usa tailwind-merge; rodando o tailwind-merge do proprio repo o resultado e: `inset-y-0 right-0 h-full border-l sm:max-w-sm w-[400px] sm:w-[540px] p-0` — o `w-[85vw]` some e nao sobra nenhum `max-w` valido abaixo de 640px. MobileQuickActions e componente exclusivo de celular (montado em src/components/layout/MainLayout.tsx:133).

**Impacto no uso real**

No celular de 360px (iPhone SE, Galaxy A-series) o painel do Assistente de Logistica fica 400px de largura ancorado a direita: os ~40px da esquerda, onde ficam icone, avatar e inicio de cada mensagem do chat, ficam fora da viewport e nao ha rolagem lateral (o Sheet e `fixed`). Atinge justamente o atalho que so existe no celular.

**Correcao**

Trocar a largura fixa por um teto: `className="w-[85vw] max-w-[400px] sm:max-w-[540px] p-0"` nos dois arquivos (o `sm:max-w-sm` da base tambem precisa ser sobrescrito, por isso o `sm:max-w-[540px]`).

**Conferido por refutacao:** As duas linhas existem como citadas (AppSidebar.tsx:468 e MobileQuickActions.tsx:196, ambas `w-[400px] sm:w-[540px] p-0`). Rodei o tailwind-merge 3.7.1 do proprio repo com a base de sheet.tsx: resultado `... inset-y-0 right-0 h-full border-l sm:max-w-sm w-[400px] sm:w-[540px] p-0` — o `w-[85vw]` some mesmo e nao sobra `max-w` abaixo de 640px. MobileQuickActions so existe no celular e o AppSidebar tambem e montado no celular dentro do MenuLateralCelular, entao os dois gatilhos sao alcancaveis em 360px.

### 11. Popovers de notificacao com 380px/420px fixos estouram a tela do celular

- **Severidade:** alto
- **Dimensao:** Responsividade e UX
- **Onde:** src/components/notifications/UserNotificationCenter.tsx:284 e src/components/notifications/NotificationCenter.tsx:167

**Evidencia**

`<PopoverContent className="w-[420px] p-0 ..." align="end" sideOffset={12}>` (UserNotificationCenter) e `className="w-[380px] p-0 ..."` (NotificationCenter). A base nao poe teto: src/components/ui/popover.tsx:20 so traz `w-72` (que o tailwind-merge descarta). Os dois sao renderizados sem qualquer guarda de breakpoint em src/components/layout/Header.tsx:186-187 (dentro de um `<Suspense>` que nao tem `hidden md:block`, ao contrario do `SLANotificationSettings` da linha 184, que tem).

**Impacto no uso real**

Em 360px, o painel "Minhas Notificacoes" tem 420px: o Radix reposiciona mas nao redimensiona, entao ~60px ficam cortados fora da tela, sem rolagem horizontal. O operador perde o inicio de cada linha de notificacao (icone de severidade e comeco do titulo) e o botao de acao da notificacao, se ele cair na borda. Mesma coisa, 20px, no painel de Alertas Operacionais.

**Correcao**

Limitar pela viewport nos dois: `className="w-[calc(100vw-2rem)] max-w-[420px] p-0 ..."` (e `max-w-[380px]` no NotificationCenter).

**Conferido por refutacao:** UserNotificationCenter.tsx:284 `w-[420px] p-0 ...` e NotificationCenter.tsx:167 `w-[380px] p-0 ...`; popover.tsx:20 so tem `w-72`, e o twMerge do repo devolve `z-50 bg-popover w-[420px] p-0 ...` (w-72 descartado, sem max-w). Em Header.tsx os dois ficam dentro do `<Suspense>` sem guarda de breakpoint — so o `SLANotificationSettings` esta num `<div className="hidden sm:block">`. Radix reposiciona mas nao redimensiona, logo o corte em 360px procede.

### 12. Assistente de onboarding: telas de boas-vindas e de conclusao nao rolam — os botoes ficam abaixo da viewport no celular

- **Severidade:** alto
- **Dimensao:** Responsividade e UX
- **Onde:** src/components/onboarding/OnboardingWizard.tsx:180, 189 e 372

**Evidencia**

O container e `<DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden p-0 rounded-3xl ...">` (linha 180) e a base do dialog forca tela cheia no celular: `max-sm:h-[100dvh] max-sm:w-screen max-sm:max-w-none` (src/components/ui/dialog.tsx:47). As views `welcome` (linha 189, `className="relative p-12 overflow-hidden ..."`) e `complete` (linha 372, `className="relative p-12 text-center overflow-hidden ..."`) tambem sao `overflow-hidden`. So a view `steps` tem rolagem: `className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-background"` (linha 327). Conteudo da `welcome`: p-12 (96px vertical) + icone `w-32 h-32` + `space-y-8` + `h2 text-4xl` + paragrafo `text-xl` + `grid grid-cols-3 gap-6 ... py-4` de cartoes + `flex flex-col sm:flex-row gap-4` com dois botoes `h-12` — soma bem acima de 640px de altura util. Montado para todo usuario novo em src/components/layout/MainLayout.tsx:139.

**Impacto no uso real**

Primeiro contato de qualquer usuario novo no celular: o assistente abre em tela cheia, nao rola, e os botoes "Fazer depois" e "Começar" (que ficam no fim do bloco) nao sao alcancaveis. Resta so o X do canto, ou seja, o onboarding fica inutilizavel no celular e o usuario nao consegue nem dispensa-lo pelo caminho previsto. Mesmo efeito na tela de conclusao (linha 372), onde o usuario nao chega ao botao de fechar e ao resumo de XP.

**Correcao**

Dar rolagem interna as duas views, como ja existe na `steps` — trocar `overflow-hidden` por rolagem e reduzir o respiro no celular:
```tsx
// linha 189 e 372
className="relative p-6 sm:p-12 overflow-y-auto max-h-[100dvh] bg-gradient-to-br ..."
```

**Conferido por refutacao:** OnboardingWizard.tsx:180 `max-w-3xl max-h-[90vh] overflow-hidden p-0 ...`, view `welcome` (189) e `complete` (372) ambas com `p-12 overflow-hidden`, e so a view `steps` (327) tem `flex-1 overflow-y-auto p-8`. Checado o ponto que poderia salvar: passei a base do dialogContentVariants pelo twMerge do repo e o `overflow-y-auto` da base e REMOVIDO pelo `overflow-hidden` do wizard, ficando `... max-sm:h-[100dvh] ... max-h-[90vh] overflow-hidden p-0` — tela cheia no celular, sem eixo de rolagem. Montado em MainLayout.tsx:139 para todo usuario novo.

### 13. Webhook da transportadora e apagado em um toque, sem confirmacao e sem volta

- **Severidade:** alto
- **Dimensao:** Responsividade e UX
- **Onde:** src/components/transportadoras/FreightWebhooks.tsx:205

**Evidencia**

`<Button type="button" variant="ghost" size="icon" aria-label="Remover webhook" onClick={() => remover.mutate(w.id)} disabled={remover.isPending}>` — chamada direta da mutation, sem AlertDialog e sem `useConfirm`. A mutation e DELETE fisico, nao soft delete: linhas 138-146, `supabase.from("freight_webhooks").delete({ count: "exact" }).eq("id", id)`. O `onSuccess` (147-150) so invalida a query — nem toast de confirmacao, nem desfazer. O proprio arquivo documenta que o segredo nao volta: "`secret_key` nunca é lida de volta" (comentario, linhas 24-26). O repo tem a infraestrutura pronta e usada em casos iguais: src/components/security/IPAccessControl.tsx:221-228 e src/components/security/GeoBlockingPanel.tsx:330-338 abrem AlertDialog com "Esta ação não pode ser desfeita".

**Impacto no uso real**

Um toque errado no icone de lixeira (ele fica colado no Switch de ativar/desativar, mesma linha, `gap-3`) apaga em definitivo o endpoint que a transportadora chama. Como o `secret_key` nunca e lido de volta, nao da para recadastrar igual: quem apagou precisa pedir o segredo de volta a transportadora e a integracao fica muda ate la. E o unico delete destrutivo da tela de transportadoras sem confirmacao.

**Correcao**

Usar o mesmo padrao de confirmacao ja presente no repo (src/components/common/ConfirmProvider.tsx):
```tsx
const { confirm } = useConfirm();
// ...
onClick={() => confirm({
  title: "Remover webhook?",
  description: "O endpoint e o segredo sao apagados em definitivo. A transportadora para de receber os eventos.",
  confirmText: "Remover", type: "danger",
  onConfirm: () => remover.mutate(w.id),
})}
```

**Conferido por refutacao:** FreightWebhooks.tsx:205 e `onClick={() => remover.mutate(w.id)}` direto, sem AlertDialog e sem `useConfirm`; a mutation (138-146) e `.delete({ count: "exact" }).eq("id", id)` — delete fisico, e o `onSuccess` so invalida a query. O comentario de cabecalho (24-25) confirma que `secret_key` nunca e lida de volta, entao nao da para recadastrar identico. O botao fica mesmo colado ao Switch no `flex items-center gap-3` da mesma linha.

### 14. Botao "Cancelar" e X do dialogo furam a guarda de rascunho: formulario preenchido some sem aviso

- **Severidade:** alto
- **Dimensao:** Responsividade e UX
- **Onde:** src/pages/Clientes.tsx:1025 e 1062 (tambem Fornecedores.tsx:824,867 e Transportadoras.tsx:661,1056)

**Evidencia**

`useDirtyDialogGuard` so devolve tres handlers: `onEscapeKeyDown`, `onInteractOutside`, `onPointerDownOutside` (src/hooks/common/useDirtyDialogGuard.ts, final do arquivo) — o proprio comentario limita o escopo: "Esc e clique no fundo so fecham depois de confirmar". Os botoes visiveis chamam o fechamento direto: `<Button variant="outline" onClick={() => setDlgCreateFechar()}>Cancelar</Button>` (Clientes.tsx:1025) e `onClick={() => setDlgEditFechar()}` (1062). O X tambem escapa: e um `<DialogPrimitive.Close>` (src/components/ui/dialog.tsx:188), que dispara `onOpenChange(false)` e nao passa por nenhum dos tres handlers. O formulario e longo — razao social, nome fantasia, CNPJ, endereco, cidade, UF, CEP, contato (nome, email, telefone), horario e restricoes (src/pages/ClientesForm.tsx, 206 linhas) — e nao ha rascunho persistido (`useRascunhoFluxo` nao e importado em Clientes.tsx, Fornecedores.tsx nem Transportadoras.tsx).

**Impacto no uso real**

O usuario digita o cadastro inteiro de um cliente/fornecedor/transportadora, toca no X (que no celular e tela cheia fica no canto superior direito, caminho natural para fechar) ou erra o "Cancelar" ao lado do "Cadastrar" — e perde tudo na hora, sem pergunta. A protecao que existe para o caminho acidental (Esc, clique no fundo) nao cobre os dois botoes que o usuario de fato usa. Seis dialogos nessa condicao.

**Correcao**

Reaproveitar a confirmacao ja montada, expondo um fechamento guardado pelo hook e usando-o no botao e no onOpenChange:
```ts
// useDirtyDialogGuard.ts — alem dos handlers atuais
return { onEscapeKeyDown, onInteractOutside, onPointerDownOutside: onInteractOutside,
  fecharComGuarda: () => (isDirty ? confirmarDescarte() : fechar()) };
```
```tsx
// Clientes.tsx:1025
<Button variant="outline" onClick={guardNovo.fecharComGuarda}>Cancelar</Button>
```

**Conferido por refutacao:** useDirtyDialogGuard.ts retorna exatamente `{ onEscapeKeyDown, onInteractOutside, onPointerDownOutside }` — nada de fechamento guardado. Em Clientes.tsx o guard e espalhado so no DialogContent (1007 e 1045), enquanto 1025 e 1062 chamam `setDlgCreateFechar()` / `setDlgEditFechar()` direto, e o `onOpenChange` (1002/1040) tambem fecha direto — e o X de dialog.tsx:188 e um `DialogPrimitive.Close`, que passa pelo `onOpenChange`, nao pelos tres handlers. Mesmo padrao conferido em Fornecedores.tsx:824 e 867 e Transportadoras.tsx:661 e 1056. Seis dialogos, sem rascunho persistido.

### 15. Centro de notificações navega para URL arbitrária do banco, e qualquer usuário logado pode plantar notificação na caixa do admin

- **Severidade:** alto
- **Dimensao:** Seguranca do cliente
- **Onde:** src/components/notifications/UserNotificationCenter.tsx:159

**Evidencia**

```tsx
onClick={() => {
  if (!notification.read) markAsRead(notification.id);
  if (notification.action_url) {
    window.location.href = notification.action_url;   // :159 — sem checar esquema nem origem
  }
}}
```
O valor vem direto de `notifications.action_url` (`src/hooks/notifications/useNotifications.tsx:18,34`). Medido no banco oficial (`pg_policies`, 2026-12-26): a tabela tem DUAS policies PERMISSIVE de INSERT, e permissivas são somadas com OR — `{"policyname":"Strict insert notifications","permissive":"PERMISSIVE","with_check":"(auth.uid() IS NOT NULL)"}` ao lado de `{"policyname":"Users can create their own notifications","with_check":"(auth.uid() = user_id)"}`. Ou seja, o `user_id` do destinatário NÃO é verificado: qualquer sessão autenticada grava notificação para qualquer pessoa, com `action_url` à sua escolha.

**Impacto no uso real**

Qualquer conta logada (motorista, conferente, estagiário) escreve na caixa de notificação do dono/admin uma linha com cara de alerta do sistema ("Entrega 12345 travada") apontando para um site externo. Um clique tira o admin do app e o põe numa cópia da tela de login do Loggi Flow — captura de senha e tomada de conta administrativa. O CSP atual (`script-src` sem `'unsafe-inline'`) impede que o mesmo buraco vire execução de script, então o estrago é phishing/redirecionamento, não XSS; `form-action 'self'` não ajuda porque a navegação sai do domínio.

**Correcao**

Aceitar só caminho interno no ponto de uso (diff mínimo, 1 arquivo):
```tsx
// src/components/notifications/UserNotificationCenter.tsx:159
if (notification.action_url?.startsWith("/") && !notification.action_url.startsWith("//")) {
  window.location.href = notification.action_url;
}
```
(Os produtores internos já gravam caminho relativo — ex.: `useSmartAlerts`, `useSLANotifications`.) Em seguida, em PR separada de banco: `DROP POLICY "Strict insert notifications" ON public.notifications;`, que é a policy que anula o `auth.uid() = user_id`.

**Conferido por refutacao:** Li as duas metades. Front: src/components/notifications/UserNotificationCenter.tsx:157-160 é exatamente o citado — `if (notification.action_url) { window.location.href = notification.action_url; }`, sem checar esquema nem origem; o valor vem de `notifications.action_url` (src/hooks/notifications/useNotifications.tsx:18 e o select em :34) e o componente é montado no Header (src/components/layout/Header.tsx), ou seja, em toda página logada. Banco (medido agora via MCP oficial, pg_policies): as duas policies PERMISSIVE de INSERT existem de fato — `Strict insert notifications` com with_check `(auth.uid() IS NOT NULL)` e `Users can create their own notifications` com `(auth.uid() = user_id)`; permissivas somam com OR, então o user_id do destinatário não é verificado. `has_table_privilege('authenticated','public.notifications','INSERT')` = true, e o único trigger da tabela é `audit_log_trigger` (AFTER, só auditoria) — nada reforça o user_id. Os produtores internos gravam caminho relativo (useSLAAlerts.tsx:119 `action_url: "/envios"`), então a guarda de caminho interno proposta não quebra nada. Não achei nenhum tratamento em outro ponto do fluxo.

### 16. Botões só com ícone sem nome acessível — inclusive ações destrutivas em tabela

- **Severidade:** medio
- **Dimensao:** Acessibilidade
- **Onde:** src/components/security/IPAccessControl.tsx:79; src/components/security/GeoBlockingPanel.tsx:100; src/components/security/DeviceManagement.tsx:173; src/components/security/PasskeyManager.tsx:177 e 190; src/components/melhorenvio/MEWebhookPanel.tsx:224; src/components/notifications/NotificationCenter.tsx:197 e 285 (+22 outros)

**Evidencia**

Varredura de `<Button>`/`<button>` cujo corpo só tem componente de ícone, sem aria-label, title ou texto (`sr-only` incluído na checagem): 30 ocorrências. Exemplos verificados:
- IPAccessControl.tsx:79 `<Button variant="ghost" size="icon" onClick={() => excluir(rule.id)} className="text-destructive..."><Trash2 className="h-4 w-4" /></Button>` dentro da coluna `header: "Ações"`.
- GeoBlockingPanel.tsx:100 idem (`excluir(rule.id)`).
- DeviceManagement.tsx:173 `<Button ... disabled={isRevoking}><LogOut className="h-4 w-4" /></Button>` (revogar sessão do dispositivo).
- PasskeyManager.tsx:190 `<Trash2>` para remover passkey; :177 `<Edit2>`.
- MEWebhookPanel.tsx:224 `<Trash2>` para `setDeleteId(webhook.id)`.
- NotificationCenter.tsx:285 `<Trash2>` para `clearAlert(alert.id)`.
`npx eslint` nesses arquivos sai limpo: o preset recommended do jsx-a11y não cobre nome de botão, então nada disso aparece no orçamento de avisos.

**Impacto no uso real**

Em Segurança → Controle de IP e Bloqueio geográfico, cada linha da tabela expõe um botão anunciado apenas como "botão", sem dizer o que faz nem de qual regra é: quem usa leitor de tela não consegue excluir uma regra com segurança — e pode excluir a errada, porque a ação é imediata (`excluir(rule.id)`, sem confirmação). Mesmo problema para revogar dispositivo, remover passkey e apagar webhook do Melhor Envio.

**Correcao**

Acrescentar nome que identifique a linha. Ex. src/components/security/IPAccessControl.tsx:79:
```
<Button variant="ghost" size="icon" onClick={() => excluir(rule.id)}
  aria-label={`Excluir regra de IP ${rule.ip_pattern}`}
  className="text-destructive hover:text-destructive">
```
Mesmo padrão em GeoBlockingPanel.tsx:100 (`Excluir regra ${rule.pais}`), DeviceManagement.tsx:173 (`Revogar acesso de ${device.device_name}`), PasskeyManager.tsx:177/190, MEWebhookPanel.tsx:224, NotificationCenter.tsx:197 (`Fechar notificações`) e :285 (`Descartar alerta`). Para fechar a porta de vez, subir `jsx-a11y/control-has-associated-label` em eslint.config.js (não está no recommended).

**Conferido por refutacao:** A falta de nome acessível é real nos pontos citados: IPAccessControl.tsx:79 (`<Button variant="ghost" size="icon" onClick={() => excluir(rule.id)}>` com só `<Trash2 className="h-4 w-4" />`), GeoBlockingPanel.tsx:99-107, DeviceManagement.tsx:171-180 (`<LogOut>`), PasskeyManager.tsx:177 (`<Edit2>`) e :190-192 (`<Trash2>`), MEWebhookPanel.tsx:223-230, NotificationCenter.tsx:197 (`<X>`) e :285-292 — nenhum tem aria-label, title nem sr-only. MAS o impacto descrito está errado: nenhuma dessas exclusões é imediata. IPAccessControl.tsx:198-200 passa `(id) => setDeleteRuleId(id)` para `COLUNAS`, e a exclusão de fato só ocorre no AlertDialog das linhas 221-229 ("Tem certeza que deseja remover esta regra de IP?"); GeoBlockingPanel.tsx:314-316 passa `(id) => setDeleteConfirmId(id)` com AlertDialog na linha 330; DeviceManagement:171 e PasskeyManager:190 estão dentro de `<AlertDialogTrigger asChild>`; MEWebhookPanel chama `setDeleteId`. Logo não há risco de "excluir a errada" sem confirmação. Resta a falha de nome acessível (WCAG 4.1.2), que é média, não alta. Também não validei as "30 ocorrências" (`size="icon"` aparece 109 vezes em src, muitas com aria-label).

### 17. Erro de validação do login/cadastro não é anunciado nem associado ao campo

- **Severidade:** medio
- **Dimensao:** Acessibilidade
- **Onde:** src/pages/auth/AuthFormPanel.tsx:196-210 (e 258-266, 315-323, 340-348, 385-393)

**Evidencia**

```
<Input id="login-email" type="email" placeholder="seu@email.com"
  value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)}
  className="pl-12 h-14 rounded-2xl ..." />
...
{errors.login_email && (
  <p className="text-xs font-black uppercase text-destructive tracking-widest mt-1 ml-1">
    {errors.login_email}
  </p>
)}
```
O `<p>` não tem `id`, o `<Input>` não tem `aria-invalid` nem `aria-describedby`, e não há `role="alert"`/`aria-live` nessa mensagem (o `<Alert role="alert">` das linhas 162-184 só cobre o bloqueio de IP). O repo já tem o encanamento certo em src/components/ui/form.tsx:108-120 (`aria-describedby={formDescriptionId + formMessageId}`, `aria-invalid={!!error}`), mas AuthFormPanel não usa FormField. Mesmo padrão em src/pages/ResetPassword.tsx:176,194; src/pages/auth/AuthForgotPassword.tsx:87; src/components/security/IPAccessRuleDialog.tsx:52,77.

**Impacto no uso real**

Quem usa leitor de tela envia o formulário de login com e-mail ou senha inválidos e não recebe retorno nenhum: o foco continua no botão, nada é anunciado e o campo não é marcado como inválido. Na prática a pessoa fica presa na porta de entrada do sistema sem saber o que corrigir. Vale também para redefinir senha e recuperar senha.

**Correcao**

Em src/pages/auth/AuthFormPanel.tsx, para cada campo (padrão abaixo no e-mail de login):
```
<Input id="login-email" type="email"
  aria-invalid={!!errors.login_email}
  aria-describedby={errors.login_email ? "login-email-erro" : undefined}
  ... />
...
{errors.login_email && (
  <p id="login-email-erro" role="alert"
     className="text-xs font-black uppercase text-destructive tracking-widest mt-1 ml-1">
    {errors.login_email}
  </p>
)}
```

**Conferido por refutacao:** Confirmado em parte: `grep -n "aria-invalid|role=\"alert\"|aria-live|aria-describedby" src/pages/auth/AuthFormPanel.tsx` não devolve nenhuma linha, e o `<p>` do erro (linhas 206-210 para o e-mail, 263-267 para a senha) não tem `id`. Mas o trecho citado como evidência omite a linha 187-192: existe `<Label htmlFor="login-email">Protocolo_Email</Label>`, então o campo TEM nome acessível — o que falta é só a associação do erro (aria-invalid/aria-describedby). E o texto do erro é renderizado logo após o campo, alcançável pelo leitor de tela; "não recebe retorno nenhum" e "fica presa na porta de entrada" exageram. Também: o bloco de bloqueio de IP das linhas 162-183 usa `<Alert variant="destructive">` sem `role="alert"` explícito (vem do componente), não como o achado descreve. Falha real de WCAG 1.3.1/4.1.3, severidade média.

### 18. Saúde dos serviços e status do realtime só por cor, com explicação presa a hover do mouse

- **Severidade:** medio
- **Dimensao:** Acessibilidade
- **Onde:** src/components/layout/SystemPulse.tsx:84-112; src/components/common/RealtimeStatus.tsx:75-92

**Evidencia**

SystemPulse: `<TooltipTrigger asChild>` envolve um `<div className="flex items-center gap-1.5 cursor-help group">` — o Radix só repassa props, não torna `<div>` focável, então o tooltip é inalcançável por Tab. Dentro dele o único sinal é o ponto colorido (`s.status === "offline" && "bg-destructive..."`, `"indeterminado" && "bg-muted-foreground/40"`, `"online" && "bg-success..."`) mais `<Icon className="w-3.5 h-3.5 text-muted-foreground..." />` sem rótulo. Nome do serviço e status só existem no `<TooltipContent>`. RealtimeStatus:75 tem o mesmo `TooltipTrigger asChild` sobre `<div ... cursor-help>` e o texto do status está em `<span className={cn("hidden xl:inline", info.color)}>` — abaixo de 1280px some, sobrando só ícone e cor.

**Impacto no uso real**

Os 4 indicadores de saúde no cabeçalho (banco, storage, autenticação, motor de IA) são verde/cinza/vermelho sem texto: daltônico não distingue online de offline, e quem usa teclado ou leitor de tela não tem como abrir o tooltip que diria o nome do serviço, o status e a latência. No RealtimeStatus, em telas menores que xl (a maioria dos notebooks e todos os celulares), o estado da conexão em tempo real também fica só na cor.

**Correcao**

Dar nome acessível ao gatilho e torná-lo focável. Em src/components/layout/SystemPulse.tsx:85:
```
<div className="flex items-center gap-1.5 cursor-help group"
     tabIndex={0} role="img"
     aria-label={`${s.name}: ${s.status}, latência ${s.latency}`}>
```
E em src/components/common/RealtimeStatus.tsx:75 acrescentar `tabIndex={0}` e `aria-label={`${info.text}${latency ? ` • ${latency}ms` : ""} — ${info.desc}`}` no `<div>` do TooltipTrigger (mantendo o `<span>` visível como está).

**Conferido por refutacao:** SystemPulse.tsx:85-99: `<TooltipTrigger asChild>` envolve `<div className="flex items-center gap-1.5 cursor-help group">` sem tabIndex, role ou aria-label; dentro só o ponto colorido (bg-destructive / bg-muted-foreground/40 / bg-success, linhas 88-96) e `<Icon className="w-3.5 h-3.5 text-muted-foreground..." />` sem rótulo. Nome do serviço, status e latência só existem no `<TooltipContent>` (linhas 101-110). RealtimeStatus.tsx:75-87: mesmo `TooltipTrigger asChild` sobre `<div ... cursor-help>` sem tabIndex/aria-label, e o texto está em `<span className={cn("hidden xl:inline", info.color)}>` (linha 86), que some abaixo de 1280px deixando só ícone e cor. Falha de WCAG 1.4.1 + 2.1.1.

### 19. Texto de 12px a 3,38:1 nos rótulos dos cartões de indicadores

- **Severidade:** medio
- **Dimensao:** Acessibilidade
- **Onde:** src/pages/Envios.tsx:883; src/pages/Coletas.tsx:891, 904, 917, 930 (25 ocorrências de text-muted-foreground/50 ou /60 combinadas com text-xs/text-sm)

**Evidencia**

`<p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">Total Geral</p>` dentro de cartão `bg-gradient-to-br from-card to-card/90`. Com `--muted-foreground: 215 20% 65%` e `--card: 222 47% 7%` (src/index.css:61,80), a composição alpha 0.6 dá **3,38:1**; `/50` dá 2,68:1 e `/30` dá 1,66:1. Mínimo 4,5:1 (o texto é 12px, não se qualifica como texto grande). Contagem: `rg -n 'text-muted-foreground/(50|60)' -g '*.tsx' src | rg 'text-(xs|sm)'` → 25 linhas. Para referência, `text-muted-foreground` puro dá 7,78:1 e `text-white/50` dá 5,32:1 — ambos passam; o problema é só o alpha em cima do token já claro.

**Impacto no uso real**

Os rótulos que dizem o que cada número significa nos painéis de Envios e Coletas ("Total Geral", "Em Trânsito", etc.) ficam quase invisíveis para quem tem baixa visão ou está em tela com brilho reduzido — o usuário vê o número grande e não sabe de que ele é.

**Correcao**

Trocar o alpha pelo token cheio nessas 25 linhas (o cinza puro já é discreto o bastante). Ex. src/pages/Envios.tsx:883 e src/pages/Coletas.tsx:891:
- `className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest"`
+ `className="text-xs font-black text-muted-foreground uppercase tracking-widest"`
Os usos de `/30` sobre ícone decorativo grande (ex. Clientes.tsx:965) podem ficar.

**Conferido por refutacao:** Envios.tsx:883 e Coletas.tsx:891/904/917/930 têm exatamente `<p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">` dentro de cartão `bg-gradient-to-br from-card to-card/90`. Com `--muted-foreground: 215 20% 65%` (src/index.css:80) e `--card: 222 47% 7%` (linha 61), recalculei a composição com alpha 0,6: 3,39:1 — bate com o 3,38 relatado e fica abaixo dos 4,5:1 exigidos para texto de 12px. `rg -n 'text-muted-foreground/(50|60)' -g '*.tsx' src | rg -c 'text-(xs|sm)'` devolve 25, como o achado diz.

### 20. Campos de cotação rápida e do assistente sem rótulo acessível

- **Severidade:** medio
- **Dimensao:** Acessibilidade
- **Onde:** src/components/freight/QuickQuoteWidget.tsx:63-80; src/components/ai/AIAssistant.tsx:394-399

**Evidencia**

QuickQuoteWidget: `<Select value={uf} onValueChange={setUf}><SelectTrigger className="w-20 h-9"><SelectValue placeholder="UF" /></SelectTrigger>` e logo abaixo `<Input className="w-24 h-9" type="number" value={peso} onChange={...} placeholder="kg" />` — nenhum `<Label htmlFor>`, nenhum `aria-label`, nenhum `id`. O único texto do bloco é `<span className="font-semibold text-sm">Cotação Rápida</span>`, que não está associado a campo algum. AIAssistant.tsx:394 `<Input value={input} ... placeholder="Comando de voz ou texto..." />` idem. A regra que pegaria isso está desligada: eslint.config.js:113 remove `jsx-a11y/label-has-associated-control` do preset.

**Impacto no uso real**

Quem usa leitor de tela chega no widget de cotação e ouve "caixa de combinação" e "caixa de edição, número" sem saber que uma é a UF de destino e a outra o peso em kg — placeholder não é nome acessível e some assim que se digita. O mesmo no campo do assistente de IA.

**Correcao**

src/components/freight/QuickQuoteWidget.tsx:64 e 75:
```
<SelectTrigger className="w-20 h-9" aria-label="UF de destino">
...
<Input className="w-24 h-9" type="number" aria-label="Peso em kg" value={peso} ... />
```
e src/components/ai/AIAssistant.tsx:394 → `aria-label="Mensagem para o assistente"`.

**Conferido por refutacao:** QuickQuoteWidget.tsx:63-80 confere: `<SelectTrigger className="w-20 h-9"><SelectValue placeholder="UF" /></SelectTrigger>` e `<Input className="w-24 h-9" type="number" ... placeholder="kg" />` sem Label, aria-label ou id; o único texto é o `<span>Cotação Rápida</span>` da linha 60, não associado (o Button vizinho, linha 84, já tem `aria-label="Cotar"`). AIAssistant.tsx:394-399: `<Input value={input} ... placeholder="Comando de voz ou texto..." />` sem rótulo. Ressalva na evidência do auditor: `jsx-a11y/label-has-associated-control` (desligada em eslint.config.js:113) avalia `<label>` sem controle, não input sem label — ela não pegaria esses casos de qualquer modo. O defeito em si (WCAG 4.1.2) é real.

### 21. Frete interno: hora digitada é gravada como UTC e aparece 3h mais cedo na lista

- **Severidade:** medio
- **Dimensao:** Bugs de UI
- **Onde:** src/pages/FretesInternosForm.tsx:43-48 (input) + src/pages/FretesInternos.tsx:271 (insert), :303 (update), :588 (render)

**Evidencia**

Form: `<Input type="datetime-local" value={form.previsao_entrega} onChange={(e) => setForm({ ...form, previsao_entrega: e.target.value })} />` — o valor do input é texto sem fuso ("2026-12-25T14:30"). Gravação: `previsao_entrega: data.previsao_entrega || null` direto na coluna `fretes_internos.previsao_entrega TIMESTAMPTZ` (supabase/migrations/20251220115808_create_fretes_internos.sql:19). Medido no banco oficial pelo MCP: `select current_setting('TimeZone'), '2026-12-25T14:30'::timestamptz` → `UTC`, `2026-12-25T14:30:00+00:00`. Render: `format(new Date(f.previsao_entrega), "dd/MM HH:mm", { locale: ptBR })`. Executado: `TZ=America/Sao_Paulo node -e "new Date('2026-12-25T14:30:00+00:00').toLocaleString('pt-BR')"` → `25/12/2026, 11:30:00`.

**Impacto no uso real**

Quem agenda o frete interno digita 14:30 e o card do frete mostra 11:30 — 3 horas a menos, sempre. O motorista/conferente lê a previsão errada na tela e o XP/pendência de prazo é avaliado contra um horário que ninguém pediu.

**Correcao**

Normalizar na gravação, nos dois mutations (linhas 271 e 303): `previsao_entrega: data.previsao_entrega ? new Date(data.previsao_entrega).toISOString() : null` — `new Date("2026-12-25T14:30")` é interpretado no fuso do navegador e o `toISOString()` manda o instante correto.

**Conferido por refutacao:** Mecanismo confirmado linha a linha: FretesInternosForm.tsx:42-48 é `type="datetime-local"` com `value={form.previsao_entrega}` e onChange gravando `e.target.value` cru; FretesInternos.tsx:271 (insert) e :303 (update) gravam `previsao_entrega: data.previsao_entrega || null`; coluna confirmada no catálogo do banco oficial como `timestamp with time zone`; `select current_setting('TimeZone'), '2026-12-25T14:30'::timestamptz` devolveu `UTC` e `2026-12-25T14:30:00+00:00` (sem override de timezone no role `authenticator`). Render em :588-592 usa `format(new Date(...), "dd/MM HH:mm")` e `TZ=America/Sao_Paulo node` devolveu `25/12/2026, 11:30:00`. Nenhuma normalização no caminho (validations.ts:198/217 só tem `z.string().optional()`). Baixei a severidade de alto para medio por um motivo: `grep -rn fretes_internos ... | grep previsao` não devolve nenhum outro consumidor — a parte do impacto sobre "XP/pendência de prazo avaliado contra horário errado" é infundada, não existe nenhuma lógica de prazo ou XP lendo `fretes_internos.previsao_entrega`. O defeito real é o instante gravado/exibido errado em 3h na tela.

### 22. Pulso Operacional inventa um evento "Sincronização com transportadoras concluída" a cada 30s

- **Severidade:** medio
- **Dimensao:** Bugs de UI
- **Onde:** src/components/analytics/OperationalPulse.tsx:64-69 e :80-88

**Evidencia**

`montarEventos` sempre empilha `{ id: "system-sync", type: "system", title: "Sincronização com transportadoras concluída", timestamp: agora, status: "success" }` e a lista é ordenada por `b.timestamp.getTime() - a.timestamp.getTime()`, com `agora` renovado por `setInterval(() => setAgora(new Date()), 30000)` (linha 114) — o evento falso fica permanentemente no topo. Nas duas queries o erro é descartado: `const { data } = await supabase.from("entregas")...; return data || [];` (o mesmo em `ocorrencias`), sem `isError`/`ErrorState` no componente.

**Impacto no uso real**

O painel afirma, a cada 30 segundos, que houve uma sincronização com as transportadoras que nunca aconteceu. Se as duas consultas falharem (RLS, rede), o pulso fica só com esse evento verde e o dono conclui que a operação está rodando normalmente quando a tela não leu nada do banco.

**Correcao**

Remover o push fixo (linhas 64-69) e devolver o erro: `const { data, error } = await ...; if (error) throw error;`, mostrando `ErrorState` quando `isError`.

**Conferido por refutacao:** Confirmado. OperationalPulse.tsx:64-70 empilha incondicionalmente `{ id: "system-sync", title: "Sincronização com transportadoras concluída", timestamp: agora, status: "success" }`; :72-74 ordena por timestamp desc e corta em 8, então o evento fica no topo; :111-114 tem `setInterval(() => setAgora(new Date()), 30000)`. As duas queries (:80-93 e :95-107) descartam o erro com `const { data } = await ...; return data || [];` e o componente não desestrutura `isError` nem renderiza `ErrorState`. O evento é literalmente inventado — não existe nenhuma sincronização por trás dele.

### 23. Fatura de transportadora é excluída logicamente mas não existe na Lixeira — só volta por SQL

- **Severidade:** medio
- **Dimensao:** Integracao e rotas
- **Onde:** src/pages/FaturasTransportadora.tsx:357-372 e src/hooks/data/useDeletedRecords.ts:14-21

**Evidencia**

FaturasTransportadora.tsx:359-362 → `.from("faturas_transportadora").update({ deleted_at: new Date().toISOString() }, { count: "exact" }).eq("id", id)`. useDeletedRecords.ts:14-21 → `export const TABELAS_LIXEIRA = ["clientes","coletas","entregas","fornecedores","fretes_internos","transportadoras"] as const;`. O banco tem 9 tabelas com `deleted_at` (medido 2026-12-26): as 6 acima mais `cotacoes_frete`, `envios_transportadora` e `faturas_transportadora`. src/pages/Lixeira.tsx:38-51 instancia useSoftDelete só para as 6.

**Impacto no uso real**

Fatura apagada por engano (valor, vencimento, linha digitável, boleto e o vínculo com conciliação) some da tela de /faturas-transportadora e o próprio dono não tem como restaurar: a Lixeira — que a tela anuncia como 'Registros excluídos das tabelas com exclusão lógica' (Lixeira.tsx:174) — nem lista essa tabela. Os `itens_fatura` ficam pendurados numa fatura invisível, então o fechamento financeiro do mês fica errado sem aviso.

**Correcao**

Em src/hooks/data/useDeletedRecords.ts incluir a tabela na lista e no mapa de configuração, e em src/pages/Lixeira.tsx registrar o restaurador:
```ts
// useDeletedRecords.ts:14
export const TABELAS_LIXEIRA = ["clientes","coletas","cotacoes_frete","entregas","faturas_transportadora","fornecedores","fretes_internos","transportadoras"] as const;
// CONFIG_LIXEIRA: acrescentar
faturas_transportadora: {
  label: "Faturas de transportadora",
  colunas: "id, deleted_at, numero, serie, valor_total, vencimento",
  descrever: (l) => [texto(l.numero), texto(l.serie)].filter(Boolean).join("/"),
},
```
```ts
// Lixeira.tsx, junto dos outros
const faturas = useSoftDelete("faturas_transportadora", [["faturas-transportadora"], ["lixeira"]]);
```
(e o mesmo para `cotacoes_frete` depois do achado 1).

**Conferido por refutacao:** Verificado linha a linha: src/pages/FaturasTransportadora.tsx:357-372 faz `update({ deleted_at: ... }, { count: "exact" }).eq("id", id)` e src/hooks/data/useDeletedRecords.ts:14-21 lista só clientes, coletas, entregas, fornecedores, fretes_internos e transportadoras — o próprio comentário do arquivo (:10-11) ainda afirma que 'as 6 tabelas abaixo são as únicas com deleted_at (medido em 2026-12-06)', o que o banco desmente hoje (9 tabelas). src/pages/Lixeira.tsx:38-51 instancia useSoftDelete só para as 6 e o texto em :174 promete 'Registros excluídos das tabelas com exclusão lógica'. Ele subdimensionou um ponto: `envios_transportadora` tem o mesmo buraco (deleted_at no banco, fora da Lixeira). Corrijo a severidade para médio: a escrita em faturas_transportadora é admin-only (policy ALL `has_role(..., 'admin')`), o dado não se perde (só o deleted_at é setado) e a restauração sai por um UPDATE pelo MCP do Supabase — é gap de UI, não perda de dado.

### 24. Duas feature flags com interruptor no painel de Configurações que nenhum código lê — incluindo 'Bloqueio geográfico por IP'

- **Severidade:** medio
- **Dimensao:** Integracao e rotas
- **Onde:** src/components/automation/FeatureFlagsManager.tsx:213 (monta toggle para toda linha de feature_flags)

**Evidencia**

FeatureFlagsManager.tsx:213 `{flags.map((flag) => {` desenha um Switch por linha vinda de `useFeatureFlagsAdmin()`, que faz `.from("feature_flags").select("*")` sem filtro (src/hooks/security/useFeatureFlags.tsx:68). No banco oficial há 64 flags (medido 2026-12-26). Duas delas não aparecem em lugar nenhum do repositório: `grep -rn "geo_blocking_enabled" --include=*.ts --include=*.tsx --include=*.mjs --include=*.sql .` → 0 linhas; idem `bitrix_sync_enabled` → 0 linhas. A flag `geo_blocking_enabled` está no banco com `is_enabled=false`, description 'Bloqueio geográfico por IP (default: off)'. O bloqueio geográfico real NÃO consulta essa flag: ele lê `geo_blocking_settings`/`geo_access_rules` em supabase/functions/validate-login/index.ts (e supabase/functions/_shared/geoBloqueio.ts), que é quem grava `geo_blocked_attempts` (validate-login/index.ts:248).

**Impacto no uso real**

O dono abre Configurações, vê 'Bloqueio geográfico por IP' desligado e conclui que não há bloqueio — mas o bloqueio de login por país continua valendo pelo que estiver em `geo_blocking_settings`. E se ele ligar a flag achando que está ativando a proteção, nada acontece. O mesmo vale para 'Sync Bitrix24'. Interruptor que mente é pior que interruptor ausente.

**Correcao**

Esconder do painel a flag que ninguém consome, até que exista consumidor — filtro de uma linha no hook de administração, com a lista explícita:
```ts
// src/hooks/security/useFeatureFlags.tsx, em useFeatureFlagsAdmin
const SEM_CONSUMIDOR = new Set(["geo_blocking_enabled", "bitrix_sync_enabled"]);
// ...depois do select:
return (data ?? []).filter((f) => !SEM_CONSUMIDOR.has(f.key));
```
A alternativa (decisão do dono, porque mexe em dado de produção) é apagar as duas linhas de `feature_flags` por migration.

**Conferido por refutacao:** Confere no essencial. FeatureFlagsManager.tsx:213 (`{flags.map((flag) => {`) desenha um Switch por linha e está montado em src/pages/Configuracoes.tsx:391; no banco oficial há 64 flags, e as duas chaves existem com exatamente as descrições citadas (`geo_blocking_enabled`, is_enabled=false, 'Bloqueio geográfico por IP (default: off)'; `bitrix_sync_enabled`, false, 'Sync Bitrix24 (ativar após configurar webhook_url em bitrix_sync_config)'). grep por essas duas chaves em src/, supabase/ e scripts/ devolve zero — só aparecem em docs/audit (auditorias antigas). E o bloqueio real não lê a flag: supabase/functions/validate-login/index.ts e supabase/functions/_shared/geoBloqueio.ts leem `geo_blocking_settings`/`geo_access_rules` (o front mexe nessas em src/hooks/security/useGeoBlocking.ts:129). Uma imprecisão de citação, sem efeito na conclusão: o hook do painel não é o da linha 68 (`select("*")`, que é o useFeatureFlags público) e sim useFeatureFlagsAdmin em useFeatureFlags.tsx:94-108, que faz `.select("id, key, is_enabled, description, metadata, updated_at").order("key")` — igualmente sem filtro, então o Switch aparece mesmo. Médio mantido: é interruptor que mente sobre controle de segurança.

### 25. Regra max-lines existe mas é 100% silenciada: todos os 71 arquivos acima de 400 linhas têm `/* eslint-disable max-lines */`

- **Severidade:** medio
- **Dimensao:** Manutenibilidade
- **Onde:** eslint.config.js:81 + src/pages/CotacaoMultiCanal.tsx:1 (e mais 70 arquivos)

**Evidencia**

eslint.config.js:81 → `"max-lines": ["warn", 400],`
.warning-budget.json → `"lintWarnings": 0`
Medido: `find src -name '*.ts*' | grep -v test | xargs wc -l | awk '$1>400'` = 71 arquivos; `grep -rln 'eslint-disable max-lines' src` = 73 (66 blanket + variantes).
Os 10 maiores (fora do types.ts gerado), TODOS com o disable na linha 1-4:
2109 CotacaoMultiCanal.tsx · 1532 Envios.tsx · 1488 ConfiguracoesFrete.tsx · 1408 FaturasTransportadora.tsx · 1378 Ocorrencias.tsx · 1224 Coletas.tsx · 1214 Clientes.tsx · 1156 LogisticsMapWidget.tsx · 1073 Transportadoras.tsx · 1058 DashboardExecutivo.tsx
`npx eslint src/pages/Envios.tsx` → saída vazia (1532 linhas, zero aviso).

**Impacto no uso real**

O teto de 0 avisos do `.warning-budget.json` torna o disable o único caminho barato: quem toca um arquivo grande silencia em vez de dividir, e o gate nunca reprova. Na prática o repo tem 71 arquivos sem limite de tamanho e um gate que reporta verde. Quem paga é o próximo agente/dev: abrir CotacaoMultiCanal.tsx para mudar 3 linhas custa ler 2109; e o arquivo cresce de graça.

**Correcao**

Transformar o disable em exceção rastreada, não em default. Em `eslint.config.js`, manter a regra como `warn` mas adicionar baseline por arquivo (mesmo padrão já usado em `scripts/ci/typecheck-baseline.json` e `secdef-baseline.json`):
```js
// eslint.config.js — bloco de overrides
{
  files: ["src/**/*.{ts,tsx}"],
  rules: { "max-lines": ["warn", { max: 400, skipBlankLines: true, skipComments: true }] },
},
```
e criar `scripts/ci/max-lines-baseline.json` com os 71 arquivos + contagem atual, checado por um script que reprova quando um arquivo da lista CRESCE ou quando um arquivo novo entra. Depois remover os `/* eslint-disable max-lines */` dos 66 arquivos (o baseline passa a ser a fonte). Fix mínimo imediato, sem script novo: proibir o disable em arquivo novo via `scripts/ci/check-root-files.mjs`-like e trocar o blanket pelo disable com justificativa, que 3 arquivos já usam corretamente (ex.: `src/hooks/common/useKeyboardShortcuts.test.tsx` → `/* eslint-disable max-lines -- cada caso do teclado precisa do proprio render */`).

**Conferido por refutacao:** Medi tudo: eslint.config.js:81 = `"max-lines": ["warn", 400],`; .warning-budget.json = lintWarnings 0; `find src -name '*.ts*' | grep -v test | xargs wc -l | awk '$1>400'` = 71 arquivos; 73 arquivos com `eslint-disable max-lines`. Varri os 71 um a um: o ÚNICO sem o disable nas 6 primeiras linhas é src/integrations/supabase/types.ts (8591, gerado). CotacaoMultiCanal.tsx linha 1 e Envios.tsx linha 4 têm o blanket, confirmado. Severidade baixada de alto para medio: não há impacto funcional nem no gate (que reporta verde de verdade, porque os avisos estão suprimidos, não escondidos), e AGENTS.md já trata o teto do budget como decisão do dono. É dívida de legibilidade, não defeito.

### 26. Tipos do banco escritos à mão em vez dos gerados: 8591 linhas de `types.ts`, só 2 arquivos usam `Tables<>`, 125 `as unknown as` para contornar

- **Severidade:** medio
- **Dimensao:** Manutenibilidade
- **Onde:** src/components/security/GeoBlockingPanel.tsx:48 vs src/hooks/security/useGeoBlocking.ts:9

**Evidencia**

Caso provado, mesmo feature, mesma tabela:
`src/hooks/security/useGeoBlocking.ts:9` → `export type GeoAccessRule = Tables<"geo_access_rules">;`
`src/components/security/GeoBlockingPanel.tsx:22-27` importa `useGeoAccessRules` desse mesmo hook, e na linha 48 redeclara:
```ts
interface GeoAccessRule { id: string; country_code: string; country_name: string; is_active: boolean; created_at: string; }
```
O gerado (`types.ts`, geo_access_rules.Row) tem 6 colunas — a cópia local esquece `created_by: string | null`. Ninguém importa o tipo exportado pelo hook (`grep -rn GeoAccessRule src` fora do painel → só o próprio hook).
Segundo caso, divergência já no tipo: `src/hooks/notifications/useNotifications.tsx:11-22` declara `metadata: Record<string, unknown>` (não-nulo) e `type: "info"|"success"|…` (união literal), enquanto `types.ts:4508` dá `metadata: Json | null` e `type: Database["public"]["Enums"]["notification_type"]`. O consumidor já não confia: `src/components/notifications/UserNotificationCenter.tsx:61` faz `n.metadata as Record<string, unknown> | undefined`.
Números: `grep -rn 'Tables<' src | grep -v types.ts` = 4 linhas em 2 arquivos; `grep -rn 'as unknown as' src | grep -v test` = 125.

**Impacto no uso real**

O `types.ts` é regerado do banco ao vivo, então ele acompanha migration. As ~30 interfaces à mão não: quando uma coluna muda de nullable, troca de tipo ou o enum ganha valor, o `tsc` continua verde porque o `as unknown as` apaga a checagem, e o erro só aparece em produção (ex.: `metadata.algo` em linha cujo `metadata` veio `null`). É a classe de bug mais cara aqui — o typecheck existe e está sendo desligado exatamente onde o contrato muda sozinho.

**Correcao**

Começar pelo caso de duplicação exata, que é uma linha. Em `src/components/security/GeoBlockingPanel.tsx`, apagar as linhas 48-54 e importar do hook que a tela já usa:
```ts
import {
  useGeoAccessRules, useGeoBlockedAttempts, useGeoBlockingMutations, useGeoBlockingSettings,
  type GeoAccessRule,
} from "@/hooks/security/useGeoBlocking";
```
Em `src/hooks/notifications/useNotifications.tsx:11`, trocar a interface pelo gerado e deixar o compilador apontar os pontos que assumem não-nulo:
```ts
import type { Tables } from "@/integrations/supabase/types";
export type Notification = Tables<"notifications">;
```
e na query (linha 39) trocar `return data as Notification[]` por `return data ?? []` (o client já devolve o Row tipado, o cast some). Repetir por tabela, uma por PR — não em lote.

**Conferido por refutacao:** Conferido linha a linha: src/hooks/security/useGeoBlocking.ts:9 exporta `GeoAccessRule = Tables<"geo_access_rules">`, GeoBlockingPanel.tsx:22-27 importa desse hook e redeclara a interface local de 5 campos em 48-54; `grep -rn GeoAccessRule src` fora do painel só devolve o próprio hook, então o tipo exportado é mesmo ignorado. useNotifications.tsx:11-22 declara `metadata: Record<string, unknown>` não-nulo e `type` como união literal, e 39 faz `return data as Notification[]`; UserNotificationCenter.tsx:61 re-casta `n.metadata as Record<string, unknown> | undefined`. Números batem: `Tables<` = 4 linhas em 2 arquivos, `as unknown as` = 125, types.ts = 8591. Severidade baixada de alto: nenhum bug real demonstrado — a interface local do painel é estruturalmente compatível com o Row (só ignora created_by), o typecheck está verde e não há caso de falha em produção citado. É risco futuro, não defeito presente.

### 27. Convenção de mensagem de erro parada no meio: 117 call sites ainda concatenam `error.message` cru, 35 usam `descreverFalha`, e nada no CI cobra

- **Severidade:** medio
- **Dimensao:** Manutenibilidade
- **Onde:** src/lib/mensagensErro.ts:1-8 vs src/pages/Clientes.tsx:497

**Evidencia**

`src/lib/mensagensErro.ts:5-6` declara o objetivo: "O padrao da tela era `toast.error(\"Erro: \" + error.message)` — o usuario lia um texto tecnico do banco e nao sabia se devia tentar de novo, esperar ou chamar o suporte."
Medido: `grep -rn 'toast.error(.*\.message|+ e\.message|+ error\.message' src | grep -v test` = 117; `grep -rln descreverFalha src | grep -v test` = 35.
Exemplo vivo: `src/pages/Clientes.tsx:497` → `onError: (e) => toast.error("Erro ao remover: " + e.message),`
O próprio `mensagensErro.ts:38` lista o que vaza: `/violates|constraint|duplicate key|relation "|column "|row-level security|pgrst\d+|…/`.
Nenhum script de CI cobre: `grep -rln 'descreverFalha|mensagensErro' scripts/` → vazio, apesar de existirem 20+ validadores em `scripts/ci/`.

**Impacto no uso real**

Em 117 pontos o operador (não-dev) lê `duplicate key value violates unique constraint "clientes_cnpj_key"` em vez de "Já existe um cliente com esse CNPJ". Pior do ponto de vista de manutenção: sem gate, cada tela nova copia o padrão do vizinho, e o vizinho na maioria dos casos é o errado (117 contra 35). A biblioteca está pronta e a migração vai regredir sozinha.

**Correcao**

Travar o padrão com lint, que é mais barato que migrar 117 sites de uma vez. Em `eslint.config.js`, regra `no-restricted-syntax` que pega só a forma concatenada:
```js
"no-restricted-syntax": ["warn", {
  selector: "CallExpression[callee.object.name='toast'] BinaryExpression[operator='+'] > MemberExpression[property.name='message']",
  message: "Use descreverFalha(error) de @/lib/mensagensErro em vez de concatenar error.message.",
}],
```
Como o teto de avisos é 0, isso quebraria a CI de imediato — então entrar junto com baseline dos 117 arquivos (mesmo mecanismo do achado 1) ou migrar primeiro as 4 telas de cadastro (8 call sites: Clientes.tsx:497,530; Fornecedores.tsx:413,448; e os `onError` de FretesInternos), que é onde o dono mais vê.

**Conferido por refutacao:** Reproduzi as três medições: a concatenação (`toast.error(...message` / `+ e.message` / `+ error.message`) = 117 fora de teste; arquivos com `descreverFalha` = 35; `grep -rln 'descreverFalha|mensagensErro' scripts/` = vazio, apesar dos 20+ validadores em scripts/ci/. Clientes.tsx:497 é literalmente `onError: (e) => toast.error("Erro ao remover: " + e.message),` e FretesInternos repete em 284, 320, 338, 360. O propósito declarado em mensagensErro.ts:5-6 e o regex TEXTO_TECNICO (linha 38, que inclui `duplicate key|constraint|row-level security`) confirmam que o texto cru do banco chega ao operador nesses pontos. Severidade medio está correta: é UX degradada em 117 lugares, sem perda de dado.

### 28. Consulta "lista de transportadoras para escolher" copiada em 3+ telas, com o filtro `homologada` aplicado em umas e não em outras

- **Severidade:** medio
- **Dimensao:** Manutenibilidade
- **Onde:** src/pages/Envios.tsx:518-522, src/components/coletas/PickupDialog.tsx:227-230, src/pages/ConfiguracoesFrete.tsx:222-228, src/hooks/logistics/useFreightQuotation.tsx:85-89

**Evidencia**

Mesmo bloco, três arquivos:
`src/pages/Envios.tsx:518` → `.from("transportadoras").select("id, nome_fantasia").is("deleted_at", null).order("nome_fantasia").limit(200)`
`src/components/coletas/PickupDialog.tsx:227` → `.from("transportadoras").select("id, nome_fantasia").is("deleted_at", null).limit(200)` (sem `order`)
`src/pages/ConfiguracoesFrete.tsx:222` → mesmas cláusulas, colunas extras.
Mas a regra de negócio "só transportadora homologada pode ser usada" só aparece em alguns:
`src/hooks/logistics/useFreightQuotation.tsx:85-89` → `… .is("deleted_at", null).eq("homologada", true).order("nome_fantasia")`
`src/hooks/logistics/useCostAlerts.tsx:74-78` → idem.
Dos 19 arquivos que consultam `transportadoras`, 8 não mencionam `homologada` em lugar nenhum (PickupDialog, useCarrierRankings, useSLAMetrics, Envios, ConfiguracoesFrete, ExportacaoDados, FaturasTransportadora, useGlobalSearch).
Não existe hook compartilhado: `ls src/hooks/logistics/ | grep -i transport` → só `useSaudeTransportadoras.ts` e `useTransportadoraRotas.tsx`.

**Impacto no uso real**

Transportadora não homologada aparece no seletor de despacho de Envios e no diálogo de coleta, mas não na cotação de frete nem no alerta de custo. O operador escolhe uma transportadora na tela de Envios que o motor de cotação considera inválida — e a regra de "quem pode ser usada" não tem um dono no código, então nem dá para responder qual comportamento é o certo sem perguntar ao dono.

**Correcao**

Um hook só, com a regra explícita no parâmetro (deixa a divergência visível em vez de implícita). `src/hooks/logistics/useTransportadorasSelecionaveis.ts`:
```ts
export function useTransportadorasSelecionaveis(opts?: { somenteHomologadas?: boolean }) {
  const somenteHomologadas = opts?.somenteHomologadas ?? true;
  return useQuery({
    queryKey: ["transportadoras", "selecao", somenteHomologadas],
    staleTime: QUERY_STALE_TIME.STATIC,
    queryFn: async () => {
      let q = supabase.from("transportadoras")
        .select("id, nome_fantasia").is("deleted_at", null);
      if (somenteHomologadas) q = q.eq("homologada", true);
      const { data, error } = await q.order("nome_fantasia").limit(QUERY_ROW_LIMIT.SELECAO);
      if (error) throw error;
      return data ?? [];
    },
  });
}
```
Trocar nos três pontos de escolha (Envios.tsx:515-524, PickupDialog.tsx:225-231, ConfiguracoesFrete.tsx — este com `somenteHomologadas: false`, já que configurar precisa listar todas). **Chamar o dono antes de ligar o filtro em Envios**: é mudança de comportamento de negócio, não refactor.

**Conferido por refutacao:** Todas as linhas citadas existem como descrito: Envios.tsx:515-524 (chave ["transportadoras-select"], select id/nome_fantasia, deleted_at null, order, limit 200), PickupDialog.tsx:227-230 (mesmo select, sem order), ConfiguracoesFrete.tsx:222-228 (colunas extras, limit 200), useFreightQuotation.tsx:85-89 com `.eq("homologada", true)`. Não existe hook compartilhado. A divergência do filtro é real — e maior do que o relatado: dos 19 arquivos que consultam `transportadoras`, 10 não mencionam `homologada` (os 8 listados mais RTEUnidadesPanel e RTEPrazoRealPanel). Ressalva: a parte "regra de negócio" segue NÃO VERIFICADA — `grep homologada docs/agentes/regras-dominio.md` não devolve nada e Envios.tsx não cita o campo, então não há fonte que prove que não-homologada é inválida no despacho; o próprio achado admite isso e manda chamar o dono, o que está certo. Confirmo como duplicação + divergência; não como bug provado.

### 29. CotacaoMultiCanal.tsx: 2109 linhas, 25 `useState` e a orquestração multicanal inteira (incluindo casamento provedor→transportadora) dentro do componente de página

- **Severidade:** medio
- **Dimensao:** Manutenibilidade
- **Onde:** src/pages/CotacaoMultiCanal.tsx:205-1276

**Evidencia**

Um componente (`export default function CotacaoMultiCanal()` na linha 205) com 25 `useState` e, no corpo, a orquestração por canal: `registrarCotacaoExterna` (441), três `cotar*` (485, 531, 625, 655, 684), disparo/cancelamento/retry do blast (714, 753, 925, 968, 1043, 1050, 1116) e os handlers de ticket (1143, 1153, 1182, 1206, 1240).
Regra de negócio no meio: linhas 442-447 casam o nome do provedor com a transportadora cadastrada por substring —
```ts
const alvo = disponiveis.find((c) =>
  [c.transportadora?.nome_fantasia, c.transportadora?.razao_social].some(
    (n) => n && n.toLowerCase().includes(dados.nome.toLowerCase()),
  ),
);
```
E um validador de e-mail declarado dentro do componente (recriado a cada render), duplicando a regra que `src/lib/validations.ts:140` já expressa em zod:
`src/pages/CotacaoMultiCanal.tsx:897` → `const emailValido = (email: string): boolean => { if (!email || /[\s<>]/.test(email)) return false; … }`
A extração já começou (`src/pages/cotacao-multicanal/` tem CotacaoSearchForm, CotacaoCarrierList, CotacaoResultsTable) mas parou na camada de apresentação — a lógica ficou.

**Impacto no uso real**

A regra que decide em qual transportadora a cotação da API é gravada (casamento por substring do nome) só pode ser testada subindo a página inteira: os 5 testes existentes (`CotacaoMultiCanal.cotacaoApi.test.tsx` e irmãos) renderizam o componente com mocks. Um nome de fantasia que seja prefixo de outro grava a cotação na transportadora errada, e para cobrir esse caso é preciso montar toda a tela. Mexer em qualquer canal obriga a ler as 2109 linhas.

**Correcao**

Tirar primeiro a regra que tem consequência em dado gravado, que é a menor e a mais cara. Novo `src/lib/cotacao/casarProvedor.ts`:
```ts
import type { TransportadoraComCanal } from "@/pages/cotacao-multicanal/types";

/** Casa o nome do provedor com a transportadora cadastrada. Exige correspondência única. */
export function casarProvedor(
  disponiveis: TransportadoraComCanal[],
  nomeProvedor: string,
): TransportadoraComCanal | undefined {
  const alvo = nomeProvedor.trim().toLowerCase();
  if (!alvo) return undefined;
  const candidatos = disponiveis.filter((c) =>
    [c.transportadora?.nome_fantasia, c.transportadora?.razao_social]
      .some((n) => n?.toLowerCase().includes(alvo)),
  );
  return candidatos.length === 1 ? candidatos[0] : undefined;
}
```
e em `CotacaoMultiCanal.tsx:442` trocar o `disponiveis.find(...)` pela chamada (o `if (!alvo)` logo abaixo já cobre o caso ambíguo com o aviso certo). No mesmo PR, apagar `emailValido` (linhas 895-903) e usar o schema que já existe em `src/lib/validations.ts`. As funções de blast saem depois, em PR próprio.

**Conferido por refutacao:** Medido: 2109 linhas, `export default function CotacaoMultiCanal()` na linha 205, 25 ocorrências de useState. O casamento por substring está em 442-446 exatamente como citado (`disponiveis.find(... n.toLowerCase().includes(dados.nome.toLowerCase()))`), com o aviso de "nenhuma transportadora corresponde" só no caso de zero match — ou seja, com dois cadastros em que um nome é substring do outro, o `find` grava na primeira transportadora da lista, sem aviso: é consequência em dado gravado, não estilo. `emailValido` existe em 897-903 dentro do componente. Ressalva menor: validations.ts:140 tem `email: z.string().email(...)` como campo de um schema de transportadora, não um validador de e-mail exportado e reutilizável — reaproveitá-lo exige extrair antes.

### 30. O orcamento de peso do repo nao cobre dois chunks que o index.html pre-carrega (vendor-supabase e vendor-router)

- **Severidade:** medio
- **Dimensao:** Performance
- **Onde:** .size-limit.json:11-21 (bucket "preload imediato")

**Evidencia**

O bucket lista apenas `vendor-react-*`, `vendor-preload-*`, `vendor-ui-*`, `vendor-clsx-*` e `vendor-query-*`. Mas o `dist/index.html` gerado pelo build desta sessao traz 7 `modulepreload`, incluindo `href="/assets/vendor-supabase-D2XTKULH.js"` (60.110 bytes gzip) e `href="/assets/vendor-router-dA_hS_Dd.js"` (13.835 bytes gzip). Ou seja: 73,9 kB gzip que o navegador baixa antes da primeira tela e que nenhum dos tres buckets mede. O nome do bucket ("preload imediato") promete exatamente o que ele nao cobre.

**Impacto no uso real**

Uma dependencia nova que caia no vendor-supabase ou no vendor-router — ou um bump do supabase-js — pode engordar o primeiro paint sem que nenhum check da CI reclame. O dono acha que tem um teto de peso e tem um teto parcial, que ignora 38% do JS pre-carregado.

**Correcao**

Acrescentar os dois caminhos ao mesmo bucket em .size-limit.json e subir o limite para o valor medido hoje, para o gate continuar verde e passar a vigiar o conjunto certo: `"path": ["dist/assets/vendor-react-*.js", "dist/assets/vendor-preload-*.js", "dist/assets/vendor-ui-*.js", "dist/assets/vendor-clsx-*.js", "dist/assets/vendor-query-*.js", "dist/assets/vendor-supabase-*.js", "dist/assets/vendor-router-*.js"], "limit": "196 kB"` (medido sem DSN: 191,5 kB).

**Conferido por refutacao:** .size-limit.json:11-21 lista so vendor-react/preload/ui/clsx/query. O dist/index.html que acabei de gerar traz 7 modulepreload, entre eles vendor-supabase-D2XTKULH.js e vendor-router-*.js, que medi em 60.110 e 13.834 bytes gzip = 73,9 kB fora de qualquer bucket, contra 117,9 kB medidos pelo bucket. O nome do bucket realmente promete o conjunto inteiro do preload.

### 31. O shell do app logado (menu, header, barra inferior, leitor de QR) esta no chunk de entrada e e baixado por quem so abre a tela de login ou um rastreio publico

- **Severidade:** medio
- **Dimensao:** Performance
- **Onde:** src/components/common/RotasDoRegistro.tsx:2 e :46

**Evidencia**

RotasDoRegistro.tsx:2 -> `import { MainLayout } from "@/components/layout/MainLayout";` (estatico), usado em :46 `{ element: <MainLayout />, children: doShell }`. Como o import e estatico, o shell inteiro entra no chunk de entrada. No dump por modulo do build instrumentado, dentro do chunk de entrada (`index-nqgEl13U.js`, 351.939 bytes de codigo): AppSidebar.tsx 24.328, MobileBottomNav.tsx 15.833, Header.tsx 11.930, QRScannerModal.tsx 10.444, useOnboarding.tsx 9.187, MobileQuickActions.tsx 8.164, useQRScanner.tsx 6.952, LevelUpModal.tsx 6.936, useGamification.ts 6.190, menuSections.ts 5.868, MainLayout.tsx 5.175, CanalConfuso.tsx 3.210, OfflineBanner.tsx 2.014 = 116.231 bytes minificados. Nada disso e usado pelas rotas publicas: src/lib/rotasComElemento.ts:116 `{ path: "/auth", tipo: "publica" }`, :230 e :234 `/rastrear` e `/rastrear/:trackingCode`, :238 `/reset-password` — e RotasDoRegistro so poe `privada`/`admin` sob o MainLayout (:41-45).

**Impacto no uso real**

O cliente que recebe um link de rastreio (/rastrear/:codigo) e o funcionario que abre a tela de login baixam e fazem o parse do menu lateral completo, da navegacao de celular, do modal de leitura de QR code e do modal de subir de nivel da gamificacao — codigo que eles nao podem nem ver. E a tela de login e a primeira que todo usuario abre no dia.

**Correcao**

Carregar o shell sob demanda; ja existe um `<Suspense fallback={<PageLoader />}>` acima (src/App.tsx:145), entao nao precisa de boundary nova. Em src/components/common/RotasDoRegistro.tsx, trocar a linha 2 por `const MainLayout = lazy(() => import("@/components/layout/MainLayout").then((m) => ({ default: m.MainLayout })));` (e acrescentar `lazy` ao import de "react"). A linha 46 nao muda.

**Conferido por refutacao:** RotasDoRegistro.tsx:2 e import estatico de MainLayout e :46 o usa como element da rota pai; :41-42 so empurra `privada`/`admin` para doShell, e rotasComElemento.ts:116, :230, :234-240 confirmam /auth, /rastrear, /rastrear/:trackingCode e /reset-password como publicas. O index.html tem um unico <script type=module src=/assets/index-*.js>, e grepei o chunk de entrada do build: contem "Recolher menu", "Modulos do sistema" e "Assistente IA" (literais de AppSidebar.tsx:154, :233, :450) — o shell esta mesmo no entry e e baixado em rota publica. Nao reproduzi o dump por modulo, entao os 116.231 B por componente ficam como numero do auditor (o tamanho total do entry bate: 370.212 B). Baixei a severidade de alto para medio porque o ganho real e nos acessos publicos (/rastrear, /auth); para quem loga, o lazy so adianta o download do shell para depois da autenticacao, com uma ida a rede a mais antes do primeiro painel.

### 32. Menu lateral do celular nao fecha ao navegar

- **Severidade:** medio
- **Dimensao:** Responsividade e UX
- **Onde:** src/components/layout/MenuLateralCelular.tsx:22 e src/components/layout/AppSidebar.tsx:291-297

**Evidencia**

`<Sheet open={aberto} onOpenChange={onAbrirChange}>` recebe o estado de src/components/layout/MainLayout.tsx:70 (`const [menuCelularAberto, setMenuCelularAberto] = useState(false)`), aberto pelo gesto de borda (`useGestoBordaEsquerda(() => setMenuCelularAberto(true))`, linha 71). Os itens dentro sao `<NavLink to={item.url} ... onClick={() => registrarEventoNavegacao(...)}` (AppSidebar.tsx:291-297): o onClick so grava telemetria, nao fecha nada. Nao ha nenhum `useEffect` em `location.pathname` nem chamada a `onAbrirChange(false)` em MenuLateralCelular.tsx (arquivo inteiro, 35 linhas) nem em MainLayout.tsx. Contraste: o painel "Mais" da barra inferior faz certo — `onClick={() => { setIsMoreOpen(false); registrarMenu(item); }}` (src/components/layout/MobileBottomNav.tsx:359).

**Impacto no uso real**

No celular, quem desliza da borda esquerda, abre o menu e toca num modulo continua olhando para o menu com o fundo escurecido: a tela ja trocou atras, mas o usuario nao vê, acha que o toque nao pegou e toca de novo (as vezes em outro item). Tem que fechar na mao, tocando fora. Vale para os 58 itens do menu.

**Correcao**

Fechar junto com a navegacao, no proprio Sheet:
```tsx
import { useLocation } from "react-router-dom";
// ...
const { pathname } = useLocation();
useEffect(() => { if (aberto) onAbrirChange?.(false); }, [pathname]);
```

**Conferido por refutacao:** MenuLateralCelular.tsx tem 35 linhas e nenhuma chamada a `onAbrirChange(false)` nem `useEffect`. O `useLocation` do AppSidebar (linha 73) so serve para abrir a secao da rota (`useEffect(..., [location.pathname])`, linha 99) — nao fecha nada; o `onClick` do NavLink (291-297) so chama `registrarEventoNavegacao`. O contraste citado existe: MobileBottomNav.tsx:359 `onClick={() => { setIsMoreOpen(false); registrarMenu(item); }}`. Rebaixo de alto para medio: a navegacao acontece, o usuario fecha tocando fora ou pelo gesto; e atrito, nao bloqueio.

### 33. Alvo de toque de ~22px para fechar o painel de rota no mapa

- **Severidade:** medio
- **Dimensao:** Responsividade e UX
- **Onde:** src/pages/MapaRotas.tsx:410-415

**Evidencia**

`<button type="button" onClick={() => setSelectedRouteId(null)} className="p-1 rounded-lg hover:bg-white/10 transition-colors text-muted-foreground hover:text-white" aria-label="Fechar detalhes da rota"><X className="w-3.5 h-3.5" /></button>` — `p-1` (4px) + icone de 14px = 22x22px de area tocavel, metade do minimo de 44px que o proprio repo aplica nos primitivos (src/components/ui/button.tsx:35 `icon: "h-10 w-10 min-h-[44px] min-w-[44px]"`; src/components/ui/dialog.tsx:190 `min-h-[44px] min-w-[44px]`). E um `<button>` cru, entao nao herda nada disso. O painel nao e escondido no celular: `absolute top-4 right-4 z-40 w-72 ...` (linha 403), dentro de um grid `grid-cols-1 lg:grid-cols-4` (linha 390).

**Impacto no uso real**

No mapa de rotas pelo celular, o painel de detalhes cobre o canto superior direito do mapa e so fecha por esse X de 22px. Quem esta em campo, com uma mao, erra o toque e acaba clicando no mapa atras (que troca a rota selecionada em vez de fechar), ficando preso com o painel cobrindo o mapa.

**Correcao**

```tsx
className="p-3 -m-1 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors text-muted-foreground hover:text-white"
```

**Conferido por refutacao:** MapaRotas.tsx:410-415 e `<button type="button" ... className="p-1 rounded-lg hover:bg-white/10 ..." aria-label="Fechar detalhes da rota"><X className="w-3.5 h-3.5" /></button>` — 4px+14px+4px = 22px, contra os `min-h-[44px] min-w-[44px]` que o repo garante em button.tsx e no Close de dialog.tsx:190. E `<button>` cru, nao herda. O painel (linha 402) e `absolute top-4 right-4 z-40 w-72`, sem guarda de breakpoint.

### 34. SW em autoUpdate recarrega a tela do operador sem pedir, e o banner "Atualizar" criado para isso e inerte

- **Severidade:** medio
- **Dimensao:** SEO, metadados e PWA
- **Onde:** vite.config.ts:81 (registerType: "autoUpdate") + src/components/pwa/UpdatePrompt.tsx:21-29,59-69 + dist/sw.js:1

**Evidencia**

vite.config.ts:81 `registerType: "autoUpdate"`. Em node_modules/vite-plugin-pwa/dist/index.js:874-877: `if ((injectRegister === "auto" || injectRegister == null) && registerType === "autoUpdate") { workbox.skipWaiting = true; workbox.clientsClaim = true; }`. O SW gerado confirma: dist/sw.js contem `importScripts("/push-sw.js"),self.skipWaiting(),s.clientsClaim()`. Com skipWaiting=true o template do workbox NAO emite o listener de mensagem (node_modules/workbox-build/build/templates/sw-template.js:33-38, bloco `<% if (skipWaiting) %>`): medido, `grep -c SKIP_WAITING dist/sw.js` = 0 e `grep -o 'addEventListener("[a-z]*"' dist/sw.js` nao devolve nada. Mesmo assim UpdatePrompt.tsx:66 faz `waitingWorker.postMessage({ type: "SKIP_WAITING" })` — mensagem que ninguem escuta. E UpdatePrompt.tsx:21-29 registra `controllerchange` -> `window.location.reload()` sem nenhuma guarda alem de `haTrabalhoEmAndamento()`, que so cobre dialogo aberto ou campo em foco (src/lib/momentoSeguro.ts:35-42). Como `clientsClaim()` assume o controle na hora, `controllerchange` dispara sozinho: o banner (UpdatePrompt.tsx:38-39) aparece por instantes e a pagina recarrega. Terceiro defeito no mesmo fluxo: UpdatePrompt.tsx:31-42 so escuta `updatefound`; `grep 'registration.waiting' src/components/pwa/UpdatePrompt.tsx` nao devolve nada — se o SW novo ja estava instalado antes da pagina abrir, o evento nao se repete e o banner nunca aparece. Confirmado tambem que o SW e registrado em TODA visita, nao so com push: `grep -c registerSW.js dist/index.html` = 1.

**Impacto no uso real**

Depois de cada merge na main, o operador com a aba aberta e recarregado sozinho em ate 1h (UpdatePrompt.tsx:45-47 chama registration.update() de hora em hora). Perde filtro aplicado, pagina da lista, posicao no mapa, aba selecionada e qualquer selecao em massa — tudo que nao e campo em foco nem dialogo aberto passa pela guarda. Na PRIMEIRA visita de cada usuario (ou apos limpar dados) o clientsClaim tambem dispara controllerchange e a tela recarrega uma vez logo depois do login, parecendo bug de sessao. E a equipe acredita ter um passo de consentimento ("Atualizar agora") que, do jeito que esta, nao controla nada: clicar nele nao faz efeito nenhum.

**Correcao**

Em vite.config.ts, trocar o modo e devolver o controle ao UpdatePrompt (com `prompt` o workbox volta a emitir o listener de SKIP_WAITING que o componente ja usa):
```ts
    VitePWA({
      registerType: "prompt",
      workbox: {
        importScripts: ["/push-sw.js"],
        skipWaiting: false,
        clientsClaim: false,
      },
```
E em src/components/pwa/UpdatePrompt.tsx, dentro do `.then((registration) => {` da linha 31, cobrir o SW que ja estava esperando:
```ts
      if (registration.waiting) {
        setWaitingWorker(registration.waiting);
        setShowUpdate(true);
      }
```

**Conferido por refutacao:** Medido neste codigo: vite.config.ts:81 `registerType: "autoUpdate"`; `injectRegister` nao e declarado em lugar nenhum (`grep -n injectRegister vite.config.ts` = vazio), entao cai no ramo node_modules/vite-plugin-pwa/dist/index.js:874-877 que forca `workbox.skipWaiting = true; clientsClaim = true`. dist/sw.js confirma: contem `skipWaiting()` e `clientsClaim()`, `grep -c SKIP_WAITING dist/sw.js` = 0 e `grep -o 'addEventListener("[a-z]*"' dist/sw.js` nao devolve nada — logo UpdatePrompt.tsx:66 `postMessage({type:"SKIP_WAITING"})` fala com ninguem, botao inerte. UpdatePrompt.tsx:21-29 tem `controllerchange -> window.location.reload()` sem checar `navigator.serviceWorker.controller`, e o listener e adicionado sincronamente na linha 29 (antes do `ready.then`), entao o claim da primeira visita tambem dispara reload. E `grep 'registration.waiting'` no componente = vazio, so `updatefound` (l.32). Tres defeitos reais. Severidade baixada de alto para medio por dois fatos medidos: (a) a guarda `haTrabalhoEmAndamento` (src/lib/momentoSeguro.ts:35-42) cobre dialogo aberto, `[data-em-edicao]` e campo em foco, entao nada digitado se perde — o que se perde e filtro/scroll/selecao; (b) o texto do proprio banner (UpdatePrompt.tsx:97-100) ja diz "Aplicamos sozinho quando nada estiver sendo editado", ou seja a equipe NAO acredita ter um passo de consentimento como o achado afirma — o defeito e o botao morto, nao uma promessa quebrada. Nota: UpdatePrompt so e montado em MainLayout.tsx:136 (area logada), entao o reload nao atinge /rastrear.

### 35. Link publico de rastreio chega ao cliente com preview de ERP interno e og:url/canonical apontando para a home

- **Severidade:** medio
- **Dimensao:** SEO, metadados e PWA
- **Onde:** index.html:21,28-31 + vercel.json:4-9 + src/pages/RastreamentoPublico.tsx:200-216

**Evidencia**

vercel.json:4-9 reescreve `"source": "/(.*)"` para `"destination": "/index.html"`, entao /rastrear e /rastrear/:trackingCode (rotas `publica` em src/lib/rotasComElemento.ts:230-237) devolvem o MESMO index.html da home. Esse head e fixo e fala da empresa, nao da entrega: index.html:29 `og:title content="Loggi Flow | Inteligência Logística de Elite"`, :30 `og:description content="Sistema de gestão logística premium para Promo Brindes."`, :28 `og:url content="https://loggi.gift.app.br/"` e :21 `<link rel="canonical" href="https://loggi.gift.app.br/" />`. E esse link e enviado ao cliente final de proposito: src/pages/RastreamentoPublico.tsx:200-202 monta `trackingUrl = ${origin}/rastrear?code=...` e :204-216 (`shareWhatsApp`) dispara a mensagem "Acompanhe em tempo real: <trackingUrl>"; :219-222 (`copyLink`) copia a mesma URL. Nao ha SSR nem prerender (vite.config.ts nao tem nenhum) e nao ha lib de head por rota: `grep -rn "helmet" src/` nao devolve nada; o unico ajuste e `document.title` em tempo de execucao (src/hooks/common/useNavigationHistory.tsx:264), que nenhum unfurler le.

**Impacto no uso real**

O cliente da Promo Brindes recebe no WhatsApp um cartao que diz "Inteligência Logística de Elite / Sistema de gestão logística premium" em vez de "Rastreie sua entrega" — parece link corporativo errado ou phishing, e parte dos clientes nao clica. Pior: varios unfurlers e clientes de e-mail usam og:url como destino canonico do cartao, entao quem clica no preview pode cair em https://loggi.gift.app.br/ (tela de login) em vez do rastreio dele. O canonical fixo para a home tambem diz ao Google que /rastrear nao existe como pagina propria.

**Correcao**

Sem SSR da para dar head proprio a /rastrear por arquivo estatico + rewrite; o que NAO da e resolver via react-helmet (facebookexternalhit e o unfurler do WhatsApp nao executam JS) nem colocar o codigo de rastreio no head. Criar `public/rastrear.html` com o mesmo corpo do index.html e o head proprio:
```html
    <title>Rastreie sua entrega | Loggi Flow</title>
    <meta name="robots" content="noindex" />
    <link rel="canonical" href="https://loggi.gift.app.br/rastrear" />
    <meta property="og:url" content="https://loggi.gift.app.br/rastrear" />
    <meta property="og:title" content="Rastreie sua entrega — Loggi Flow" />
    <meta property="og:description" content="Acompanhe o status e a previsão de entrega do seu pedido." />
```
e, em vercel.json, uma reescrita ANTES da generica (l.4-9):
```json
    { "source": "/rastrear/:path*", "destination": "/rastrear.html" },
    { "source": "/rastrear", "destination": "/rastrear.html" },
```

**Conferido por refutacao:** Trechos citados conferem: vercel.json:4-9 reescreve `"/(.*)"` para `/index.html`; index.html:9 title "Loggi Flow | Inteligência Logística de Elite", :21 canonical `https://loggi.gift.app.br/`, :28 og:url para a home, :29-30 og:title/og:description corporativos; src/pages/RastreamentoPublico.tsx:200-202 monta `trackingUrl` e :204-216 manda no WhatsApp via zappBaseUrl(); `grep -rn helmet src/ package.json` = vazio, nenhum SSR/prerender em vite.config.ts, e o unico ajuste de titulo e `document.title` em runtime (src/hooks/common/useNavigationHistory.tsx:261-265). Baixei de alto para medio porque o impacto afirmado esta inflado em um ponto verificavel: o clique no card do WhatsApp abre a URL da mensagem, nao o og:url — a alegacao de que "quem clica no preview cai na tela de login" vale para alguns unfurlers de e-mail, nao para o canal principal de uso descrito no proprio achado. O que resta, e e real, e o card com texto de ERP interno em vez de "Rastreie sua entrega", e o canonical fixo para a home.

### 36. Não existe teste axe no repo, e o eslint desliga a regra de rótulo apontando para esse teste inexistente

- **Severidade:** baixo
- **Dimensao:** Acessibilidade
- **Onde:** eslint.config.js:106-116; package.json:157

**Evidencia**

O comentário em eslint.config.js:110-116 justifica a exclusão: "`label-has-associated-control` depende de `minimatch` ... A checagem equivalente fica no axe do E2E (etapa 160)". Esse axe não existe: `grep -rn "axe" tests/ playwright.config.ts .github/workflows/ scripts/` não devolve nenhuma ocorrência, e `npm ls axe-core` mostra `eslint-plugin-jsx-a11y@6.10.2 -> axe-core@4.14.1` — transitivo, nunca importado. O único arquivo de a11y do repo é src/components/ui/progress.a11y.test.tsx, que faz 3 asserções manuais de `role="progressbar"` e nome acessível no componente Progress, e nada mais. `find . -iname "*a11y*" -o -iname "*axe*"` (fora node_modules) devolve só esse arquivo.

**Impacto no uso real**

A cobertura de acessibilidade declarada não existe: nenhuma tela é verificada por motor de a11y, e a única regra de lint que pegaria input sem rótulo está desligada com uma justificativa falsa. Resultado prático: os defeitos deste relatório (comentário renderizado, cartão sem tabIndex, 30 botões sem nome, campos sem rótulo) passam pelos 10 required checks sem alarme — confirmado rodando `npx eslint src/pages/KanbanEntregas.tsx src/components/security/IPAccessControl.tsx src/components/coletas/PickupConference.tsx`, que sai limpo.

**Correcao**

Instalar `@axe-core/playwright` e criar `tests/e2e/a11y.spec.ts` com uma varredura por rota crítica:
```ts
import AxeBuilder from "@axe-core/playwright";
test("rastreio publico sem violacao de a11y", async ({ page }) => {
  await page.goto("/rastreio/TESTE123");
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r.violations).toEqual([]);
});
```
E corrigir o comentário de eslint.config.js:110-116 no mesmo PR para não voltar a afirmar cobertura que não há (AGENTS.md: divergiu da realidade → corrija no mesmo PR).

**Conferido por refutacao:** O fato é verdadeiro: `grep -rn axe tests/ playwright.config.ts .github/workflows/ scripts/` não devolve nenhuma ocorrência de axe (só falsos positivos de "sintaxe"), e `find` fora de node_modules acha só src/components/ui/progress.a11y.test.tsx. package.json lista `eslint-plugin-jsx-a11y` mas nenhum @axe-core. Porém a caracterização de "justificativa falsa" é parcialmente errada: o comentário de eslint.config.js:109-115 dá como motivo principal uma falha técnica real e datada — minimatch 11 virou ESM puro e o `require` CJS do plugin aborta o lint inteiro, "Medido em 2026-12-24"; só a frase final "A checagem equivalente fica no axe do E2E (etapa 160)" não corresponde ao repo. É divergência de documentação + lacuna de cobertura, não defeito de acessibilidade em tela: severidade baixa.

### 37. Auditoria de frete exibe "Infinity%" quando o valor da tabela é zero

- **Severidade:** baixo
- **Dimensao:** Bugs de UI
- **Onde:** src/components/freight/FreightAudit.tsx:88-96 e :193

**Evidencia**

`const diffPercent = diff.dividedBy(expectedValue).times(100);` e, no render, `({(auditResult.diffPercent ?? 0).toFixed(1)}%)`. `expectedValue` vem de `taxaFixa.plus(precoPorKg.times(pesoKg))` (src/hooks/logistics/useFreightQuotation.tsx:159) e pode ser 0 (taxa fixa e preço/kg zerados na tabela, ou peso 0 com taxa fixa 0). Executado: `new Decimal(5).dividedBy(new Decimal(0)).times(100).toNumber().toFixed(1)` → `Infinity` (decimal.js não lança, devolve Infinity). `formatCurrency` protege contra não-finito (src/lib/formatters.ts:58), esse `toFixed` não.

**Impacto no uso real**

Com uma linha de tabela de frete zerada, o card de divergência mostra "R$ 150,00 (Infinity%)" na tela usada para contestar cobrança de transportadora. Precondição real mas restrita: exige tabela com valor zero.

**Correcao**

`const diffPercent = expectedValue.isZero() ? null : diff.dividedBy(expectedValue).times(100);` e, no render, `{auditResult.diffPercent === null ? "—" : `${auditResult.diffPercent.toFixed(1)}%`}`.

**Conferido por refutacao:** Código confere: FreightAudit.tsx:92 `const diffPercent = diff.dividedBy(expectedValue).times(100);` sem guarda, e :193 `({(auditResult.diffPercent ?? 0).toFixed(1)}%)`; `expectedValue` vem de `taxaFixa.plus(precoPorKg.times(pesoKg))` (useFreightQuotation.tsx:156-159). Reproduzi: `new Decimal(5).dividedBy(new Decimal(0)).times(100).toNumber().toFixed(1)` → `Infinity`. É latente, não ativo: medi no banco oficial que `tabelas_frete` tem 53 linhas e nenhuma com `taxa_fixa` e `preco_por_kg` ambos zerados; também não há CHECK constraint impedindo isso (`pg_constraint` só mostra a PK e a FK de transportadora), então uma linha zerada cadastrada no futuro produz o Infinity. Baixo está correto.

### 38. Card "Últimas Alterações" não distingue "sem alterações" de "falhou ao carregar"

- **Severidade:** baixo
- **Dimensao:** Bugs de UI
- **Onde:** src/components/freight/FreightAudit.tsx:46-58 e :206-219

**Evidencia**

A query é declarada só como `const { data: auditLogs } = useQuery({ ... queryFn: async () => { ...; if (error) throw error; return data as AuditLogRecord[]; } })` — `isLoading`/`isError` não são desestruturados. O render é `{auditLogs?.map((log) => ( ... ))}` dentro de um `<Card>` com título fixo, sem `EmptyState`, sem skeleton e sem `ErrorState`.

**Impacto no uso real**

Quando a leitura de `audit_logs` falha (ou ainda está carregando), o usuário vê um cartão "Últimas Alterações" vazio e entende que ninguém mexeu nas tabelas de frete — exatamente a conclusão oposta à verdade numa tela de auditoria.

**Correcao**

`const { data: auditLogs, isLoading, isError } = useQuery(...)` e, no corpo do card: `{isLoading ? <Skeleton className="h-16 w-full" /> : isError ? <ErrorState onRetry={refetch} /> : auditLogs?.length ? auditLogs.map(...) : <EmptyState title="Nenhuma alteração registrada" />}`.

**Conferido por refutacao:** Confirmado: FreightAudit.tsx:47-59 é `const { data: auditLogs } = useQuery({...})` — só `data`, sem `isLoading`/`isError`/`refetch` — e o render (:202-219) é um `<Card>` de título fixo com `{auditLogs?.map(...)}`, sem skeleton, sem EmptyState e sem ErrorState. A correção sugerida cita `refetch`, que também não está desestruturado hoje. Severidade baixo mantida: é ausência de estado, não cálculo errado.

### 39. Agendamento mensal: o campo "Dia do Mês" não pode ser apagado e some como dia 1 sem avisar

- **Severidade:** baixo
- **Dimensao:** Bugs de UI
- **Onde:** src/components/reports/ScheduledReportForm.tsx:150-160

**Evidencia**

`value={formData.day_of_month || 1}` com `onChange={(e) => setFormData((prev) => ({ ...prev, day_of_month: parseInt(e.target.value) }))}`. Apagar o campo manda `parseInt("")` = `NaN`; `NaN || 1` faz a tela voltar a mostrar "1" na hora, e o `NaN` gravado vira `null` no JSON enviado à edge, que o aceita (`fonte.day_of_month === null ? null : requireNumber(...)`, supabase/functions/scheduled-reports/fields.ts:109-113) e a agenda resolve com `Math.min(Math.max(agenda.day_of_month ?? 1, 1), 31)` (agenda.ts:79).

**Impacto no uso real**

Quem quer trocar o dia 15 pelo dia 2 apaga o campo e vê "1" aparecer sozinho; se salvar nesse estado, o relatório passa a ser enviado todo dia 1 sem nenhuma mensagem dizendo que o dia mudou.

**Correcao**

Manter o campo controlado como texto e só converter quando houver número: `value={formData.day_of_month ?? ""}` e `onChange={(e) => setFormData((prev) => ({ ...prev, day_of_month: e.target.value === "" ? undefined : Number(e.target.value) }))}`.

**Conferido por refutacao:** Confirmado com um detalhe corrigido: ScheduledReportForm.tsx:148-160 tem `min={1} max={28}` (não 31), `value={formData.day_of_month || 1}` e `onChange` com `parseInt(e.target.value)`. Reproduzi: `parseInt("") || 1` = 1 e `JSON.stringify({d: parseInt("")})` = `{"d":null}`. ScheduledReportsManager.tsx:75-94 (`handleSubmit`) só valida destinatários e manda `...formData` adiante, sem checar `day_of_month`. As duas pontas citadas conferem: supabase/functions/scheduled-reports/fields.ts:109-113 aceita `day_of_month === null` e agenda.ts:79 resolve `Math.min(Math.max(agenda.day_of_month ?? 1, 1), 31)`. Efeito real: campo volta a "1" sozinho e grava dia 1 sem aviso. Baixo.

### 40. Despachos é a única lista cujo filtro não está na URL: some ao recarregar ou ao voltar

- **Severidade:** baixo
- **Dimensao:** Bugs de UI
- **Onde:** src/pages/Despachos.tsx:232

**Evidencia**

`} = useFilters(despachos, filterConfig);` — estado local. As outras listas do app usam a versão que persiste na URL: `useFiltersNaUrl` + `usePaginacaoNaUrl` em src/pages/Coletas.tsx:394/399, src/pages/Envios.tsx:537/547 e src/pages/Ocorrencias.tsx:316/321.

**Impacto no uso real**

O filtro de protocolo/status que o operador montou na tela de Despachos se perde ao atualizar a página, ao compartilhar o link e ao usar o "voltar" depois de ir a outra tela — comportamento diferente do de todas as outras listas, que restauram o filtro.

**Correcao**

Trocar a chamada por `useFiltersNaUrl(despachos, filterConfig)` (mesma assinatura; basta ajustar o import na linha de `useFilters`).

**Conferido por refutacao:** Fato confere: Despachos.tsx:25 importa `useFilters` e :232 chama `useFilters(despachos, filterConfig)` (estado local), enquanto Coletas.tsx:394/399, Envios.tsx:537/547 e Ocorrencias.tsx:316/321 usam `useFiltersNaUrl` + `usePaginacaoNaUrl`. A troca sugerida é mesmo direta: useFiltersNaUrl.ts:16-20 tem assinatura `(data, config, opcoes?)` e :76 devolve `{ ...base, setSearch, setStatus, clearFilters }`, ou seja, a mesma superfície que Despachos desestrutura (`filters`, `setSearch`, `setStatus`, `clearFilters`, `hasActiveFilters`, `totalFiltered`, `totalOriginal`). É inconsistência de UX com efeito real (filtro perdido no reload e no voltar), mas baixo — nenhum dado errado na tela.

### 41. Fuso horário: provider montado no app, nenhum consumidor e nenhuma tela para escolher

- **Severidade:** baixo
- **Dimensao:** Integracao e rotas
- **Onde:** src/components/LazyProviders.tsx:23 e src/hooks/common/useTimezone.tsx:82,92

**Evidencia**

LazyProviders.tsx:4 importa e :23/:33 monta `<TimezoneProvider>`. Dentro de useTimezone.tsx o provider mantém estado, grava `localStorage.setItem("logiflow_timezone", timezone)` (:61) e expõe formatDate/formatDateTime. Mas `grep -rn "useTimezone|useDateFormatter|createTimezoneFormatters|brazilianTimezones|defaultTimezone|logiflow_timezone" src/ | grep -v hooks/common/useTimezone.tsx` devolve exatamente 3 linhas, todas o import do Provider em LazyProviders.tsx — zero chamadas a useTimezone() (:82) e useDateFormatter() (:92). E `grep -rni "fuso" src/ --include=*.tsx` não devolve nada: não existe tela para escolher o fuso.

**Impacto no uso real**

A funcionalidade 'fuso horário do usuário' não existe para quem usa: não há onde escolher e, se houvesse, nenhuma data da tela mudaria — todas as telas formatam por `@/lib/formatters`, no fuso do navegador. Fica no bundle o date-fns-tz e um setTimezone/`setState` que ninguém chama, além de uma chave no localStorage que nada lê. Para o dono: relatório e dashboard mostram horário do navegador de quem abriu, não um fuso combinado da operação — e nada no app diz isso.

**Correcao**

Decidir em uma das duas direções, no mesmo PR. (a) Entregar: ligar os consumidores, começando pelas telas de data, e abrir o seletor em Configuracoes.tsx usando o que já está pronto:
```tsx
const { timezone, setTimezone } = useTimezone();
<Select value={timezone} onValueChange={setTimezone}>
  {brazilianTimezones.map((tz) => <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>)}
</Select>
```
(b) Remover: apagar src/hooks/common/useTimezone.tsx e tirar `TimezoneProvider` de LazyProviders.tsx:4,23,33 (e a dependência date-fns-tz, se ninguém mais usar).

**Conferido por refutacao:** Reproduzi: src/components/LazyProviders.tsx:4 importa e :23/:33 monta <TimezoneProvider>, e essa é a única referência fora do próprio src/hooks/common/useTimezone.tsx — grep por useTimezone|useDateFormatter|brazilianTimezones|logiflow_timezone em src/ não devolve nenhuma chamada a useTimezone() (:82) ou useDateFormatter() (:92). `date-fns-tz` só é importado em useTimezone.tsx:9 (e continua no package.json:103). Também não existe seletor: grep -i 'fuso' em src/*.tsx só casa com 'confuso' (CanalConfuso) e um comentário de teste. Corrijo a severidade para baixo: nada na UI anuncia a funcionalidade — não há tela, texto ou botão de fuso — então ninguém é enganado; é provider morto e uma chave de localStorage sem leitor, não um recurso quebrado em uso.

### 42. 24 hooks e componentes exportados que nenhum arquivo de produção importa (código morto)

- **Severidade:** baixo
- **Dimensao:** Integracao e rotas
- **Onde:** src/hooks/common/useTimezone.tsx:92, src/components/security/PermissionGate.tsx:117, src/hooks/common/useOnlineStatus.tsx:60 e 206, src/hooks/data/useRealtime.tsx:319, src/hooks/logistics/useLogisticsCalendar.tsx:179, src/hooks/notifications/useNotifications.tsx:146, src/hooks/common/useDebounce.ts:14, src/hooks/common/useKeyboardShortcuts.ts:196 e 298, src/hooks/common/useMediaQuery.ts:48 (+usePrefersDarkMode, usePrefersReducedMotion no mesmo arquivo), src/components/pwa/InstallPrompt.tsx:152, src/components/pwa/OfflineBanner.tsx:67, src/components/common/ErrorBoundary.tsx:209 e 233, src/components/common/StatsCard.tsx:79, src/components/common/StepProgress.tsx:269, src/components/common/Timeline.tsx:123, src/components/common/PageTransition.tsx:129, src/components/onboarding/OnboardingTooltip.tsx:158 e 184, src/components/accessibility/LiveRegion.tsx:62, src/components/accessibility/ReducedMotion.tsx:80, src/components/notifications/BrowserNotificationPrompt.tsx:109

**Evidencia**

Varredura export-a-export de todos os .ts/.tsx de src/ (script em /tmp/claude-0/s/590017807321/scratchpad/exp.mjs), contando uso em arquivos de produção e descartando testes e barrels index.ts. Nomes com zero uso fora do próprio arquivo: useDateFormatter, useCanAccess, useApiStatus, OnlineStatusIndicator, useMultiTableRealtime, useTransportadoras, useNotificationBadge, useDebouncedCallback, useKeySequence, useShortcutsDialog, useIsDesktop, usePrefersDarkMode, usePrefersReducedMotion, usePWAInstall, OfflineIndicator, useErrorHandler, AsyncErrorBoundary, StatsCardCompact, LinearProgress, StatusTimeline, AnimatedPage, FeatureSpotlight, PulsingBeacon, NotificationPermissionStatus. Alguns só têm teste apontando para eles (ex.: useShortcutsDialog em src/hooks/common/useKeyboardShortcuts.test.tsx:401).

**Impacto no uso real**

Não quebra nada hoje, mas cada um desses é uma armadilha para o próximo agente: parece que a peça existe e está ligada (há até teste verde cobrindo useShortcutsDialog e usePWAInstall), então quem for montar a tela acha que basta usar — e descobre tarde que nunca rodou em tela nenhuma. Também infla bundle e tempo de typecheck/lint.

**Correcao**

Apagar export por export, junto do teste que só testa o morto. Exemplo do mais barato e mais enganoso (hook de 4 linhas que finge ser o controle do diálogo de atalhos, enquanto o diálogo real é `KeyboardShortcutsHelp`, montado em src/components/layout/MainLayout.tsx:138):
```ts
// remover de src/hooks/common/useKeyboardShortcuts.ts:298-301
export function useShortcutsDialog() {
  const [isOpen, setIsOpen] = useState(false);
  return { isOpen, setIsOpen };
}
```
e o bloco `describe("useShortcutsDialog", ...)` em src/hooks/common/useKeyboardShortcuts.test.tsx:401. Fazer em PR separado do resto, um commit por grupo (hooks / componentes).

**Conferido por refutacao:** Checei os 24 nomes um a um com grep em src/ (.ts/.tsx): cada um aparece apenas no próprio arquivo de definição e, em alguns casos, no respectivo .test/.cobertura.test — nenhum importador de produção. Inclui useTransportadoras (src/hooks/logistics/useLogisticsCalendar.tsx:179, só definido ali) e useShortcutsDialog (useKeyboardShortcuts.ts, com teste em useKeyboardShortcuts.test.tsx), enquanto o diálogo real é o lazy `@/components/common/KeyboardShortcutsHelp` em MainLayout.tsx:42-44,138. Baixo está certo: nada quebra hoje.

### 43. src/integrations/supabase/types.ts está atrás do banco: coletas.singu_fornecedor_id existe em produção e não no tipo

- **Severidade:** baixo
- **Dimensao:** Integracao e rotas
- **Onde:** src/integrations/supabase/types.ts (bloco Tables.coletas.Row)

**Evidencia**

Comparação coluna a coluna entre o Row de types.ts e information_schema.columns do banco oficial (medido 2026-12-26): `coletas` tem no banco 41 colunas e no tipo 40 — falta `singu_fornecedor_id`. A coluna foi criada em supabase/migrations/20261221215000_coleta_unica_por_ordem_de_compra.sql:42 (`alter table public.coletas add column if not exists singu_fornecedor_id text;`) e hoje só é lida/escrita dentro do banco (gatilho de publicação de evento, mesma migration, linhas 85/115/136). As outras tabelas que o front mais usa (clientes, entregas, transportadoras, ocorrencias, organizations, profiles) batem coluna a coluna.

**Impacto no uso real**

Qualquer tela ou hook que precise gravar/ler o fornecedor do Singu na coleta quebra no `npm run typecheck`, e quem fizer `select("*")` em coletas recebe um campo que o TypeScript jura não existir. Como o cadastro de fornecedor vem do Singu (docs/FONTE-DE-DADOS-CADASTROS.md), é exatamente o campo que a próxima integração de coleta vai precisar.

**Correcao**

Regerar o tipo a partir do banco oficial e commitar junto do próximo PR que tocar coletas: `npx supabase gen types typescript --project-id jvfhclubfpxrtrrazrgr > src/integrations/supabase/types.ts` (ou o MCP `generate_typescript_types`), conferindo que o diff traz só `singu_fornecedor_id: string | null` em Row/Insert/Update de `coletas`.

**Conferido por refutacao:** Confirmado dos dois lados: no banco oficial `coletas` tem 41 colunas e `singu_fornecedor_id` está entre elas (information_schema), criada em supabase/migrations/20261221215000_coleta_unica_por_ordem_de_compra.sql:42-44 e usada só dentro do banco (:85,115,136); em src/integrations/supabase/types.ts o grep por `singu_fornecedor_id` devolve zero. Baixo está certo — hoje nenhuma tela lê ou grava esse campo, o custo só aparece na próxima integração de coleta.

### 44. inventario/estado/rotas.json — a fonte de consulta de rotas/hooks/edges dos agentes — está desatualizado desde 2026

- **Severidade:** baixo
- **Dimensao:** Integracao e rotas
- **Onde:** inventario/estado/rotas.json (último commit 6b52e4e, o mesmo de src/lib/rotasComElemento.ts)

**Evidencia**

`node scripts/inventario/gerar-rotas.mjs --check` → `inventario/estado/rotas.json desatualizado: rode node scripts/inventario/gerar-rotas.mjs e commite o resultado.` (exit 1). O resumo commitado diz `"arquivos_em_pages":94`, mas hoje `find src/pages -name '*.tsx' -o -name '*.ts' | grep -v '\.test\.' | wc -l` = 102 — 8 arquivos de página a mais. As 96 URLs, essas sim, continuam idênticas ao registro atual (conferido um a um), então o que envelheceu é o mapa de telas/hooks/edges/tabelas por rota. O workflow que regera é semanal (.github/workflows/inventario-estado-semanal.yml) e abre PR em automation/inventario-estado — não é required check, então nada barra a defasagem.

**Impacto no uso real**

O próximo agente que seguir AGENTS.md e ler o inventário antes de mexer numa tela recebe um mapa com 8 arquivos de página a menos e a lista de hooks/edges/tabelas por rota desatualizada — e decide onde mexer com base nisso. Custa retrabalho silencioso: ou ele duplica o que já existe, ou procura no lugar errado.

**Correcao**

Rodar e commitar junto do próximo PR que tocar src/pages ou src/lib/rotasComElemento.ts (é saída determinística, não gera churn): `node scripts/inventario/gerar-rotas.mjs && git add inventario/estado/rotas.json`. Se a defasagem incomodar de novo, a checagem já existe pronta para virar passo de CI: `node scripts/inventario/gerar-rotas.mjs --check` (sai 1 quando o commitado está velho).

**Conferido por refutacao:** Rodei: `node scripts/inventario/gerar-rotas.mjs --check` imprime 'inventario/estado/rotas.json desatualizado: rode node scripts/inventario/gerar-rotas.mjs e commite o resultado.' e sai 1. Os números batem: o JSON commitado traz `resumo.arquivos_em_pages = 94` e hoje `find src/pages -name '*.tsx' -o -name '*.ts' | grep -v '\.test\.' | wc -l` = 102. Último commit do arquivo é 6b52e4e (22/12/2026), o mesmo de src/lib/rotasComElemento.ts, como ele diz. Baixo está certo: é defasagem de documento gerado, sem efeito em runtime.

### 45. vi.mock aponta para módulo que não existe — o mock é inerte e o teste carrega o componente real

- **Severidade:** baixo
- **Dimensao:** Integracao e rotas
- **Onde:** src/components/layout/MainLayout.onboarding.test.tsx:62-64

**Evidencia**

O teste declara `vi.mock("@/components/accessibility/KeyboardShortcutsHelp", () => ({ KeyboardShortcutsHelp: () => <div data-testid="atalhos-teclado" /> }));` mas `ls src/components/accessibility/` tem só LiveRegion.tsx, MotionSeguro.tsx, ReducedMotion.tsx e SkipLinks.tsx — não existe KeyboardShortcutsHelp ali. O caminho real é `@/components/common/KeyboardShortcutsHelp`, que é o que o MainLayout importa (src/components/layout/MainLayout.tsx:42-45). `npx vitest run src/components/layout/MainLayout.onboarding.test.tsx` passa (1 passed) — ou seja, ninguém percebe.

**Impacto no uso real**

Dos 21 mocks desse teste, um não tem efeito: o KeyboardShortcutsHelp verdadeiro é carregado (lazy) junto do MainLayout, com os hooks que ele arrasta. Hoje passa; no dia em que esse componente precisar de um provider ou de rede, o teste quebra por um motivo que não tem nada a ver com o que ele testa (checklist de onboarding), e o próximo agente perde tempo achando que o bug é no onboarding.

**Correcao**

Corrigir o caminho do mock para o módulo que o MainLayout realmente importa:
```tsx
vi.mock("@/components/common/KeyboardShortcutsHelp", () => ({
  KeyboardShortcutsHelp: () => <div data-testid="atalhos-teclado" />,
}));
```

**Conferido por refutacao:** Verificado: src/components/layout/MainLayout.onboarding.test.tsx:62-64 mocka `@/components/accessibility/KeyboardShortcutsHelp`, mas `ls src/components/accessibility/` traz só LiveRegion.tsx, MotionSeguro.tsx(+test), ReducedMotion.tsx e SkipLinks.tsx(+test) — nenhum KeyboardShortcutsHelp. O MainLayout importa o caminho outro: src/components/layout/MainLayout.tsx:42-44 faz `lazy(() => import("@/components/common/KeyboardShortcutsHelp"))`, montado em :138. Rodei `npx vitest run src/components/layout/MainLayout.onboarding.test.tsx`: 1 passed — o mock morto não é percebido. Baixo está certo.

### 46. `STATUS_TONE` + `StatusIcon` copiados em 3 painéis SLO irmãos, com rótulo divergente para o mesmo status na mesma tela

- **Severidade:** baixo
- **Dimensao:** Manutenibilidade
- **Onde:** src/components/rodonaves/RTEGatewaySLOPanel.tsx:22, src/components/rodonaves/RTESLOHistoryPanel.tsx:10, src/components/rodonaves/RTESLOReportPanel.tsx:22-32

**Evidencia**

RTEGatewaySLOPanel.tsx:22-26 e RTESLOHistoryPanel.tsx:10-14 são idênticos byte a byte (só muda o tipo da chave):
```ts
const STATUS_TONE: Record<SLOStatus, { label: string; className: string }> = {
  ok: { label: "Dentro da meta", className: "bg-primary/10 text-primary border-primary/20" },
  atencao: { label: "Atenção", className: "bg-muted text-muted-foreground border-border" },
  violado: { label: "Violado", className: "bg-destructive/10 text-destructive border-destructive/20" },
};
```
E a função `StatusIcon({ status })` logo abaixo (linhas 28-32 em ambos) também é cópia literal.
O terceiro diverge: RTESLOReportPanel.tsx:28-32 → `const STATUS_LABEL: Record<SLOStatus, string> = { ok: "OK", atencao: "Atenção", violado: "Violado" };`
E RTEGatewaySLOPanel.tsx:18 importa `RTESLOReportPanel` — os dois renderizam na mesma tela.

**Impacto no uso real**

O mesmo status `ok` aparece como "Dentro da meta" no cabeçalho do painel e como "OK" na tabela logo abaixo, na mesma tela — quem opera não sabe se são a mesma coisa. E a próxima mudança de paleta ou de rótulo de SLO exige 3 edições; o `sonarjs/no-identical-functions` não pega porque a duplicação é entre arquivos.

**Correcao**

Mover o mapa e o ícone para o módulo que já é dono do tipo, `src/lib/rodonaves/gatewaySLO.ts` (ou um `sloStatusVisual.tsx` ao lado, por causa do JSX):
```ts
// src/lib/rodonaves/sloStatusVisual.ts
import type { SLOStatus } from "./gatewaySLO";
export const SLO_STATUS_TONE: Record<SLOStatus, { label: string; className: string }> = {
  ok: { label: "Dentro da meta", className: "bg-primary/10 text-primary border-primary/20" },
  atencao: { label: "Atenção", className: "bg-muted text-muted-foreground border-border" },
  violado: { label: "Violado", className: "bg-destructive/10 text-destructive border-destructive/20" },
};
```
e nos três painéis trocar o const local pelo import (em RTESLOReportPanel, `STATUS_TONE[row.status]` vira `SLO_STATUS_TONE[row.status].className` e `STATUS_LABEL[row.status]` vira `SLO_STATUS_TONE[row.status].label`, que já unifica o rótulo). `StatusIcon` vai junto, num só lugar.

**Conferido por refutacao:** Verbatim: RTEGatewaySLOPanel.tsx:22-26 e RTESLOHistoryPanel.tsx:10-14 têm o mesmo objeto (só muda a chave do Record: `SLOStatus` vs `SLOSnapshotRow["status"]`), e a função StatusIcon logo abaixo (28-32 / 16-20) é cópia literal, com os mesmos três ícones lucide. RTESLOReportPanel.tsx:22-32 separa em STATUS_TONE (só className) + STATUS_LABEL com `ok: "OK"`, e RTEGatewaySLOPanel.tsx:18 importa RTESLOReportPanel — então "Dentro da meta" e "OK" aparecem mesmo na mesma tela. Severidade baixada para baixo: é inconsistência de rótulo e 3 edições em vez de 1; nenhum dado, cálculo de SLO ou comportamento muda.

### 47. 179 `.limit(N)` com número mágico em 12 valores distintos, sem constante central — embora `queryConfig.ts` exista exatamente para esse tipo de ajuste

- **Severidade:** baixo
- **Dimensao:** Manutenibilidade
- **Onde:** src/lib/queryConfig.ts:9-32 vs src/pages/Clientes.tsx:259, src/pages/Envios.tsx:522

**Evidencia**

`src/lib/queryConfig.ts:9` centraliza `QUERY_STALE_TIME` e `QUERY_REFETCH_INTERVAL` ("Use these constants in all useQuery hooks for consistency") — mas nada de limite de linhas.
Medido: `grep -rn '\.limit(' src | grep -v test` = 179 ocorrências, distribuídas em:
`.limit(500)`×31 · `.limit(200)`×21 · `.limit(2000)`×17 · `.limit(50)`×16 · `.limit(1000)`×15 · `.limit(1)`×13 · `.limit(100)`×11 · `.limit(10)`×10 · `.limit(5000)`×7 · `.limit(5)`×7 · `.limit(20)`×3 · `.limit(300)`×2
Exemplos do mesmo tipo de lista com tetos diferentes: `src/pages/Clientes.tsx:259` → `.limit(1000)`; `src/pages/Envios.tsx:522` → `.limit(200)` (dropdown de transportadoras); `src/components/coletas/PickupDialog.tsx:230` → `.limit(200)`.
`grep -rn 'LIMITE|MAX_ROWS|LIMIT_' src/lib/*.ts` → só constantes de domínio (`LIMITE_MEDICOES` do webVitals, `LIMITES_PADRAO_FRETE_SOBRE_NF`), nenhuma de paginação.

**Impacto no uso real**

`scripts/ci/validate-query-limits.mjs` obriga que haja um `.limit()`, mas não diz qual — então o valor virou chute por autor. Quando o cliente passar de 1000 cadastros, a tela de Clientes trunca silenciosamente (sem aviso de "mostrando os primeiros N") e ninguém sabe onde mexer; subir o teto exige achar o literal certo entre 179. É o custo de "mudar quanto a tela baixa" multiplicado por 179.

**Correcao**

Acrescentar o bloco que falta no arquivo que já é o lugar certo:
```ts
// src/lib/queryConfig.ts
/** Teto de linhas por consulta, por categoria de tela. */
export const QUERY_ROW_LIMIT = {
  /** Cadastros completos (clientes, fornecedores, transportadoras). */
  CADASTRO: 1000,
  /** Listas de escolha / dropdown. */
  SELECAO: 200,
  /** Operacional paginado (entregas, coletas). */
  OPERACIONAL: 500,
  /** Analytics e relatório (agregação no cliente). */
  ANALITICO: 2000,
} as const;
```
E trocar nos pontos de maior rotatividade primeiro (`src/pages/Clientes.tsx:259` → `.limit(QUERY_ROW_LIMIT.CADASTRO)`, `src/pages/Envios.tsx:522` e `src/components/coletas/PickupDialog.tsx:230` → `.limit(QUERY_ROW_LIMIT.SELECAO)`). Os `.limit(1)`/`.limit(5)` (busca de linha única / preview) ficam literais — não são teto de lista.

**Conferido por refutacao:** 179 `.limit(` fora de teste, confirmado; queryConfig.ts:9-32 só tem QUERY_STALE_TIME/QUERY_REFETCH_INTERVAL, nenhuma constante de paginação, confirmado; Clientes.tsx:260 `.limit(1000)` sem nenhum aviso de truncamento na tela (grep por "primeiros/truncad" em Clientes.tsx = nada), Envios.tsx:522 e PickupDialog.tsx:230 `.limit(200)`, confirmados. Duas imprecisões: a distribuição omite `.limit(600)` e `.limit(3)`, e `.limit(10)` são 9, não 10 (são 14 valores distintos, não 12). Severidade baixada de medio: é centralização de literal; o risco citado (truncar silenciosamente acima de 1000 clientes) é real mas é outro defeito — a ausência do aviso "mostrando os primeiros N" —, não a falta da constante. Existe ainda scripts/ci/validate-query-limits.mjs + query-limits.allowlist.json garantindo que o `.limit()` exista.

### 48. Duas dependências de produção instaladas e sem nenhum import; `@testing-library/dom` declarado em `dependencies`

- **Severidade:** baixo
- **Dimensao:** Manutenibilidade
- **Onde:** package.json:66, package.json:90, package.json:98

**Evidencia**

`package.json:90` → `"@radix-ui/react-toast": "^1.2.14"` — `grep -rn '@radix-ui/react-toast' src supabase scripts tests tailwind.config.ts vite.config.ts index.html` → zero. O componente que o usava não existe mais: `ls src/components/ui/toaster.tsx` → não encontrado, e `src/App.tsx:138` registra "Etapa 107: um so Toaster. O antigo ficava sobreposto ao Sonner."
`package.json:66` → `"@hookform/resolvers": "^5.4.0"` — zero ocorrências de `@hookform/resolvers` ou `zodResolver` em todo o repo; `react-hook-form` só aparece em `src/components/ui/form.tsx` e `src/components/coletas/PickupDialog.tsx`, sem resolver.
`package.json:98` → `"@testing-library/dom"` está em `dependencies`, não em `devDependencies` (é peer de `@testing-library/react` 16.3.3, usado só em teste).
Verificado que NÃO são órfãs: `html2canvas` (puxada por `jspdf`, chunk de 202 KB em `dist/assets/vendor-html2canvas-B0tyYwQk.js`) e `tailwindcss-animate` (`tailwind.config.ts:308`).

**Impacto no uso real**

Pequeno em runtime (o Rollup não as inclui no bundle), mas elas aparecem no `npm audit`/`security-scan`, no SBOM e no Dependabot — custo recorrente de triagem de CVE em pacote que ninguém usa. E `@radix-ui/react-toast` em `dependencies` sinaliza ao próximo agente que o Toaster antigo ainda é uma opção, logo depois de a etapa 107 ter removido exatamente isso.

**Correcao**

```bash
npm uninstall @radix-ui/react-toast @hookform/resolvers
npm uninstall @testing-library/dom && npm install -D @testing-library/dom
```
Depois `npm run typecheck && npx vitest run src/hooks/ui/use-toast.test.ts` para confirmar que o shim (`src/hooks/ui/use-toast.ts`, que já entrega tudo no Sonner) não dependia do pacote removido.

**Conferido por refutacao:** package.json:90 `"@radix-ui/react-toast": "^1.2.14"` com zero ocorrências em src/supabase/scripts/tests/tailwind.config.ts/vite.config.ts/index.html, e src/components/ui/toaster.tsx não existe mais — confere. package.json:66 `@hookform/resolvers`: a única ocorrência do nome no repo é uma string de regex em scripts/regras_negocio/generate.py:457 (um extrator que procura `zodResolver` em código alheio), nenhum import real — confere. package.json:98 `@testing-library/dom` está mesmo em `dependencies`. Severidade baixo correta: nada vai para o bundle; é custo de triagem de CVE e sinal errado ao próximo agente.

### 49. Duas APIs de aviso convivem: sonner direto em 187 arquivos e o shim `useToast` em 17, mantido só por compatibilidade

- **Severidade:** baixo
- **Dimensao:** Manutenibilidade
- **Onde:** src/hooks/ui/use-toast.ts:1-58

**Evidencia**

`src/hooks/ui/use-toast.ts:4-10` declara a própria razão de existir: "Este modulo mantem a assinatura que as telas ja usam (`toast({ title, description, variant, duration, action })`) e entrega tudo no Sonner, que e o unico que continua montado."
Medido: `grep -rln 'from "sonner"' src | grep -v test` = 187; `grep -rln useToast src | grep -v test` = 17 (entre eles `src/pages/Transportadoras.tsx:30`, `src/pages/Auth.tsx`, `src/components/coletas/PickupDialog.tsx`).
O shim perde informação por construção (linhas 28-31): com `title` e `description` juntos usa `String(candidatos[0])` como texto e o resto como sub-rótulo; `variant` só mapeia `destructive`→`toast.error` — `success` não existe nessa API, então quem usa o shim nunca consegue um aviso verde.
Verificado que hoje nenhum caller passa JSX (conferido em Auth.tsx, TwoFactorSetup.tsx, PickupConference.tsx): são todos string, então não há `[object Object]` em produção.

**Impacto no uso real**

Nenhum bug hoje — é custo de escolha. Em telas do mesmo tipo o aviso sai diferente: `src/pages/Clientes.tsx` consegue toast de sucesso verde via sonner, `src/pages/Transportadoras.tsx:348` manda `toast({ title: "Sucesso", description: "Excluído!" })` pelo shim e sai neutro. O próximo agente copia a API do arquivo que abrir primeiro, e o shim nunca some.

**Correcao**

Migrar os 17 e apagar o shim — cada call site é mecânico:
```ts
// antes (src/pages/Transportadoras.tsx:347)
toast({ title: "Sucesso", description: "Excluído!" });
toast({ title: `Não foi possível excluir a transportadora`, description: descreverFalha(error), variant: "destructive" });
// depois
toast.success("Transportadora excluída");
toast.error("Não foi possível excluir a transportadora", { description: descreverFalha(error) });
```
Começar por `src/pages/Transportadoras.tsx` (4 call sites, e é a mesma tela do achado 2 — entra no mesmo PR). Com os 17 migrados, remover `src/hooks/ui/use-toast.ts`, seu teste e a reexport em `src/hooks/index.ts:25`.

**Conferido por refutacao:** use-toast.ts:4-10 declara a razão de existir exatamente como citado, e o shim perde informação por construção: `const texto = candidatos.length ? String(candidatos[0]) : ""` (title vence, description vira sub-rótulo) e `variant === "destructive" ? sonnerToast.error : sonnerToast` — não há caminho para toast de sucesso verde, confirmado. Transportadoras.tsx:340 manda `toast({ title: "Sucesso", description: "Transportadora cadastrada!" })` e sai neutro, enquanto Clientes usa `toast.success` do sonner. Correção de número: são 182 arquivos com `from "sonner"` fora de teste, não 187; useToast em 17, confere. Severidade baixo correta — nenhum bug hoje.

### 50. tailwind-merge (107 kB) e sonner (68 kB) moram no chunk de entrada: todo deploy obriga todo usuario a baixar os dois de novo

- **Severidade:** baixo
- **Dimensao:** Performance
- **Onde:** vite.config.ts:22 (entrada vendor-clsx) / src/lib/utils.ts:2 / src/App.tsx:2

**Evidencia**

Dump por modulo do chunk de entrada (`index-nqgEl13U.js`, 351.939 bytes): os dois maiores modulos sao `node_modules/tailwind-merge/dist/bundle-mjs.mjs` = 107.009 bytes e `node_modules/sonner/dist/index.mjs` = 68.175 bytes — juntos, 50% do chunk que o index.html carrega como `<script type=module>`. Nenhum dos dois tem entrada em VENDOR_CHUNKS; a linha 22 ja criou `vendor-clsx` exatamente com esse raciocinio ("sem chunk proprio, o Rollup o cola em vendor-charts"), mas o tailwind-merge, que vem pelo mesmo `cn()` (src/lib/utils.ts:1-6, usado por 163 arquivos), ficou de fora.

**Impacto no uso real**

Merge na main = deploy de producao (AGENTS.md), e cada deploy troca o hash do chunk de entrada. Hoje isso invalida 175 kB crus (~33 kB gzip) de biblioteca que nao mudou, e todo usuario rebaixa tudo na primeira visita depois de cada deploy — em um repo que deploya varias vezes por dia. Em chunk proprio, esse pedaco ficaria no cache do navegador entre deploys.

**Correcao**

Diff de uma palavra em vite.config.ts:22, aproveitando o chunk puro que ja existe (tailwind-merge nao importa react, entao nao corre o risco de ordem/TDZ descrito nos comentarios das linhas 44-56): `["vendor-clsx", ["clsx", "tailwind-merge"]],`. Para o sonner NAO replique sem medir: ele importa react no topo do modulo, que foi exatamente a causa da tela branca do `vendor-forms` documentada em vite.config.ts:44-56 — se quiser os 68 kB fora do entry, so com build + verificacao de `#root` renderizado.

**Conferido por refutacao:** Presenca confirmada no chunk de entrada (grep achou classGroupId/conflictingClassGroups do tailwind-merge e data-sonner); as fontes pesam 110.494 B e 69.795 B em node_modules, coerente com os 107.009/68.175 relatados. src/lib/utils.ts:1-2 importa twMerge no mesmo cn() e vite.config.ts:22 so tem ["vendor-clsx", ["clsx"]]. A correcao e segura: grep por import de react em node_modules/tailwind-merge/dist/bundle-mjs.mjs = 0 ocorrencias, nao repete o caso do vendor-forms. Severidade cai para baixo: nao muda um byte do peso da primeira visita, so a invalidacao de cache entre deploys — e a premissa "deploya varias vezes por dia" nao se sustenta (producao ficou sem deploy entre 07/12 e 25/12, conforme a API do Vercel).

### 51. Painel inicial faz duas consultas em fila que poderiam ser paralelas

- **Severidade:** baixo
- **Dimensao:** Performance
- **Onde:** src/hooks/analytics/useDashboardMetrics.tsx:76-91

**Evidencia**

```
const { data: rpcData, error } = await supabase.rpc("get_dashboard_metrics");
if (error) { throw error; }
const { count: coletasAtrasadas } = await supabase
  .from("coletas").select("id", { count: "exact", head: true })
  .is("deleted_at", null)
  .in("status", ["aguardando_liberacao", "solicitada"])
  .not("data_prevista_coleta", "is", null)
  .lt("data_prevista_coleta", new Date().toISOString());
```
A segunda consulta nao usa nada de `rpcData` — e fila pura, nao dependencia. Para comparar: no mesmo arquivo (:156) e em useExecutiveMetrics.tsx:46 e :128 as consultas independentes ja vao em `Promise.all`.

**Impacto no uso real**

A rota `/` e o painel que abre logo depois do login (rotasComElemento.ts:117). Cada usuario paga duas idas e voltas ao Supabase em serie em vez de uma, todo carregamento do painel e toda revalidacao a cada 60s do `refetchInterval` — os cartoes ficam no esqueleto o dobro do tempo de rede.

**Correcao**

```ts
const [{ data: rpcData, error }, { count: coletasAtrasadas }] = await Promise.all([
  supabase.rpc("get_dashboard_metrics"),
  supabase.from("coletas").select("id", { count: "exact", head: true })
    .is("deleted_at", null)
    .in("status", ["aguardando_liberacao", "solicitada"])
    .not("data_prevista_coleta", "is", null)
    .lt("data_prevista_coleta", new Date().toISOString()),
]);
if (error) throw error;
```

**Conferido por refutacao:** useDashboardMetrics.tsx:75-91 e literalmente o que foi citado: rpc("get_dashboard_metrics"), throw em erro, e so entao o count em coletas, que nao usa nada de rpcData; o mesmo arquivo usa Promise.all em :155-156. Erro factual no impacto: QUERY_REFETCH_INTERVAL.DASHBOARD (queryConfig.ts:36) e 2 minutos, nao 60s (60s e o staleTime, :17) — e ha refetchIntervalInBackground: false. O custo e uma ida a rede extra por carregamento, na casa de dezenas a ~150 ms, nao "o dobro do tempo de rede" da tela inteira; por isso baixo.

### 52. A tela de auditoria revalida a cada volta de aba, contrariando a estrategia global, e puxa ate 500 linhas

- **Severidade:** baixo
- **Dimensao:** Performance
- **Onde:** src/hooks/security/useAuditLogs.tsx:66 e :78

**Evidencia**

`query = query.limit(filters.limit || 500);` (:66) e logo abaixo `staleTime: QUERY_STALE_TIME.LOGS, refetchOnWindowFocus: true,` (:77-78). `QUERY_STALE_TIME.LOGS` = 60 * 1000 (src/lib/queryConfig.ts:32). E o unico `refetchOnWindowFocus: true` do `src/` inteiro, e vai contra duas decisoes ja tomadas: o cliente global desliga a opcao de proposito (src/App.tsx:42) e src/hooks/data/useRevalidarAoVoltarParaAba.ts:4 ja cobre a volta de aba, com guarda de 30s de ausencia e so para o que esta na tela e venceu.

**Impacto no uso real**

Quem fica na tela de auditoria e alterna para outra janela/aba por mais de 1 minuto dispara uma consulta de ate 500 registros a cada volta de foco — inclusive em voltas de 2 segundos, que a regra global decidiu nao revalidar. Custa requisicao ao Supabase e um salto da lista debaixo do cursor.

**Correcao**

Apagar a linha 78 (`refetchOnWindowFocus: true,`) de src/hooks/security/useAuditLogs.tsx; o `useRevalidarAoVoltarParaAba` ja entrega o comportamento desejado com a guarda de 30s.

**Conferido por refutacao:** useAuditLogs.tsx:66 (`query.limit(filters.limit || 500)`) e :78 (`refetchOnWindowFocus: true`) estao la, staleTime LOGS = 60s (queryConfig.ts:32), App.tsx:42 desliga a opcao no cliente global e e o unico override true do src/. Ressalva: a remocao nao e neutra como o achado afirma — useRevalidarAoVoltarParaAba.ts:38 escuta `visibilitychange`, que nao dispara quando o usuario troca de janela com a aba ainda visivel; apagar a linha 78 perde esse caso, alem da guarda de 30s. Impacto real e pequeno (uma consulta de ate 500 linhas por refoco apos 1 min), compativel com baixo.

### 53. Nome do cliente cortado em 100px sem tooltip no relatorio de fretes abusivos

- **Severidade:** baixo
- **Dimensao:** Responsividade e UX
- **Onde:** src/pages/InteligenciaFrete.tsx:651

**Evidencia**

`<p className="text-xs text-muted-foreground truncate max-w-[100px]">{e.cliente}</p>` dentro da celula "Entrega" da tabela de discrepancias (`<table className="w-full text-sm">`, linha 621). Sem `title={e.cliente}`, sem Tooltip, sem variante expandida — o arquivo inteiro tem apenas 1 ocorrencia de `title=` (`grep -c "title="` = 1) e ela nao e essa. O teto e absoluto, nao responsivo: vale tambem no desktop, onde ha espaco de sobra (a tabela ja esta num `<div className="overflow-x-auto">`, linha 620). Mesma falha em src/pages/InteligenciaFrete.tsx:490 (`truncate max-w-[150px]`).

**Impacto no uso real**

A tela existe para apontar quais fretes estao acima da media da regiao; o nome do cliente e o dado que diz com quem renegociar, e ele aparece cortado em ~12 caracteres ("Cooperativa …", "Distribuidor…") em qualquer tamanho de tela, sem como revelar o resto — nem passando o mouse. Quem usa o relatorio tem que ir buscar a entrega em outra tela so para saber de quem e.

**Correcao**

Dar o texto completo no hover e soltar o teto onde cabe:
```tsx
<p title={e.cliente} className="text-xs text-muted-foreground truncate max-w-[100px] sm:max-w-none">{e.cliente}</p>
```

**Conferido por refutacao:** InteligenciaFrete.tsx:651 e `<p className="text-xs text-muted-foreground truncate max-w-[100px]">{e.cliente}</p>` sem `title` nem Tooltip, e a linha 490 tem `truncate max-w-[150px]` no mesmo padrao; o teto nao e responsivo. Rebaixo de medio para baixo: a mesma celula mostra `numero_entrega` em cima (647-649), entao a entrega continua identificavel — e perda de legibilidade, nao de informacao-chave.

### 54. Cabecalho da Gestao de Box nao quebra no celular: busca de 240px fixos empurra "Smart Allocate" para fora

- **Severidade:** baixo
- **Dimensao:** Responsividade e UX
- **Onde:** src/pages/GestaoBox.tsx:263-290

**Evidencia**

A linha de acoes e `<div className="flex items-center gap-2">` (linha 263) — sem `flex-wrap` e sem `w-full` — contendo um `<Input ... className="pl-10 w-[240px] bg-muted/30 border-none" />` (linha 270), o `<ScannerButton className="h-10 w-10 rounded-xl" />` (linhas 277-283) e o `<Button ...>Smart Allocate</Button>` (linhas 284-291). O container externo e `flex flex-col gap-6 md:flex-row ... px-2` (linha 238), dentro do `main` com `p-4` (src/components/layout/MainLayout.tsx:95): em 360px sobram ~312px de conteudo, e o minimo da linha e 240 + 8 + 40 + 8 + ~48 = ~344px. O `w-[240px]` no Input impede o encolhimento (min-width:auto resolve para a largura declarada). O mesmo vale para a linha `flex items-center gap-3` do titulo (linhas 246-258), com os selos `tracking-[0.3em]` e `tracking-[0.5em]`.

**Impacto no uso real**

Na tela que o pessoal do armazem usa no celular para bipar codigo e alocar box, o botao "Smart Allocate" fica alem da borda direita e so aparece rolando a pagina de lado; o cabecalho inteiro (titulo + selos) tambem vaza.

**Correcao**

Deixar a linha quebrar e a busca encolher:
```tsx
<div className="flex flex-wrap items-center gap-2">
  <form onSubmit={handleScan} className="relative group flex-1 min-w-[180px]">
    <Input ... className="pl-10 w-full bg-muted/30 border-none" />
```

**Conferido por refutacao:** GestaoBox.tsx:263 e `flex items-center gap-2` sem `flex-wrap`, com `Input className="pl-10 w-[240px] ..."` (270) — largura definida vira o minimo automatico do item flex, entao a linha nao encolhe. Duas correcoes ao relato: o botao tem `<span className="hidden sm:inline">Smart Allocate</span>` (290), ou seja, no celular e so o icone (~40px), e o cabecalho e `flex flex-col gap-6 md:flex-row` (238), entao titulo e acoes ja ficam empilhados. O deficit real em 360px e de ~25px, nao do botao inteiro.

### 55. Erro cru do Supabase, em ingles, como mensagem de erro no cadastro de conta

- **Severidade:** baixo
- **Dimensao:** Responsividade e UX
- **Onde:** src/pages/Auth.tsx:168-175

**Evidencia**

```tsx
toast({
  title: error.message.includes("User already registered")
    ? "Usuário já cadastrado"
    : "Erro ao criar conta",
  description: error.message,
  variant: "destructive",
});
```
So o titulo e traduzido, e apenas para um caso; o `description` repassa o texto do GoTrue sem tratamento ("Password should be at least 6 characters", "Email rate limit exceeded", "Signup requires a valid password", "Unable to validate email address: invalid format"). Mesmo padrao em src/pages/auth/AuthForgotPassword.tsx:41 e src/pages/ResetPassword.tsx:79. Contraste dentro do mesmo arquivo: as mensagens proprias sao PT-BR e acionaveis (linhas 144-148, "Senha comprometida / Esta senha foi encontrada em vazamentos.").

**Impacto no uso real**

A primeira tela do sistema, para quem nao e dev: o usuario que erra a senha ou bate no limite de envio recebe uma frase em ingles que nao diz o que fazer, e nao tem como saber se o problema e dele ou do sistema. E a tela sem suporte por perto — se ele nao entende, nao entra.

**Correcao**

Mapear os codigos conhecidos e ter um texto padrao:
```tsx
const MENSAGENS: Record<string, string> = {
  "User already registered": "Este e-mail já tem conta. Use \"Entrar\" ou recupere a senha.",
  "Password should be at least": "A senha precisa de pelo menos 8 caracteres.",
  "Email rate limit exceeded": "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
};
const amigavel = Object.entries(MENSAGENS).find(([k]) => error.message.includes(k))?.[1]
  ?? "Não foi possível criar a conta agora. Tente de novo em alguns minutos.";
// description: amigavel
```

**Conferido por refutacao:** Auth.tsx:168-175 repassa `description: error.message` como citado. Porem o `signupSchema` (src/pages/auth/authUtils.ts:53-63) valida antes do signUp: email, senha min 8 com caractere especial e nome min 2 — logo "Password should be at least 6 characters", "Signup requires a valid password" e "Unable to validate email address" nao chegam a essa toast. Sobram na pratica "User already registered" (titulo traduzido, descricao em ingles) e "Email rate limit exceeded". O defeito existe, com alcance bem menor que o descrito.

### 56. Coordenada do motorista truncada em 150px: a longitude some no celular

- **Severidade:** baixo
- **Dimensao:** Responsividade e UX
- **Onde:** src/pages/RastreamentoMotorista.tsx:235

**Evidencia**

`<p className="text-xs font-bold text-white uppercase truncate max-w-[150px] md:max-w-none">Lat: {location.lat.toFixed(5)} • Lng: {location.lng.toFixed(5)}</p>` — o conteudo tem ~31 caracteres (ex.: "Lat: -23.55052 • Lng: -46.63331") em `text-xs uppercase font-bold`, que precisa de ~190px; com `max-w-[150px]` e `truncate` (sem `title`), a leitura para no meio da latitude. O `md:max-w-none` so solta a partir de 768px, ou seja, nunca no celular — que e o aparelho do motorista. O bloco e o overlay de telemetria do mapa (linha 226, `absolute bottom-4 left-4 right-4`), que tem a largura toda disponivel.

**Impacto no uso real**

Na tela de rastreamento do motorista pelo celular, o painel "Sinal de Telemetria Ativo" mostra "LAT: -23.55..." e a longitude desaparece por inteiro — quem precisa passar a posicao por radio ou WhatsApp nao consegue ler a coordenada, embora haja espaco sobrando na faixa.

**Correcao**

Quebrar em duas linhas em vez de cortar (o bloco e `left-4 right-4`, tem largura):
```tsx
<p className="text-xs font-bold text-white uppercase leading-tight">
  Lat: {location.lat.toFixed(5)}<br className="sm:hidden" /> Lng: {location.lng.toFixed(5)}
</p>
```

**Conferido por refutacao:** RastreamentoMotorista.tsx:234-236 e exatamente `truncate max-w-[150px] md:max-w-none` com `Lat: {lat.toFixed(5)} • Lng: {lng.toFixed(5)}`, dentro do overlay `absolute bottom-4 left-4 right-4` (225), que tem a faixa inteira disponivel. Sem `title`. Severidade baixo confere.

### 57. CSP confia em script de *.supabase.co inteiro, não só no projeto oficial

- **Severidade:** baixo
- **Dimensao:** Seguranca do cliente
- **Onde:** vercel.json:40 (e index.html:6)

**Evidencia**

```
script-src 'self' https://*.supabase.co https://browser.sentry-cdn.com;
```
O curinga cobre qualquer projeto Supabase do mundo (criar um é grátis), não apenas `jvfhclubfpxrtrrazrgr.supabase.co`. Nenhum `<script>` do app carrega de Supabase: a busca por `createElement("script")`/`googleapis` em `src/` e `public/` não devolve nada, e `index.html` só referencia `/src/main.tsx`.

**Impacto no uso real**

Não há hoje nenhum ponto de injeção de HTML no front (confirmado na varredura acima), então nada é explorável agora. O efeito é que a segunda camada de defesa está mais fraca do que parece: se um dia entrar uma injeção, o CSP deixa passar `<script src="https://projeto-do-atacante.supabase.co/storage/v1/object/public/x/a.js">`. Os buckets do projeto oficial não servem de atalho — `allowed_mime_types` neles só aceita imagem e PDF (medido no catálogo).

**Correcao**

Trocar o curinga pelo host do projeto nos dois lugares (`vercel.json` e `index.html`), já que nenhum script é carregado de lá:
```
script-src 'self' https://browser.sentry-cdn.com;
```
Se o `validate:csp` exigir a entrada do Supabase, use o host exato: `https://jvfhclubfpxrtrrazrgr.supabase.co`. Rodar `npm run validate:csp` depois.

**Conferido por refutacao:** Confirmado literalmente nos dois arquivos: vercel.json:40 e index.html:6 trazem `script-src 'self' https://*.supabase.co https://browser.sentry-cdn.com`. Nenhum script é carregado de lá: index.html:112 só referencia `/src/main.tsx` e a busca por createElement('script')/createElement("script") em src/ e public/ não devolve nada. O gate não exige a entrada: scripts/validate-csp.mjs:20 pede apenas `'script-src': ["'self'"]` (o wildcard do Supabase é exigido só em connect-src/img-src, :24-31), então remover o curinga de script-src passa no `npm run validate:csp`. Sem ponto de injeção, nada é explorável hoje — baixo está correto, e a correção de uma linha é segura.

### 58. public/offline.html e código morto: o navigateFallback é index.html e nenhuma rota do SW aponta para ele

- **Severidade:** baixo
- **Dimensao:** SEO, metadados e PWA
- **Onde:** vite.config.ts:88-94 + public/offline.html:1 + dist/sw.js:1

**Evidencia**

O bloco `workbox` de vite.config.ts:88-94 so tem `importScripts`. O default do plugin e index.html: node_modules/vite-plugin-pwa/dist/index.js:831-838 `const defaultWorkbox = { ..., navigateFallback: "index.html" }` e l.858 `Object.assign({}, defaultWorkbox, options.workbox || {})` — nada sobrescreve. O SW gerado confirma: dist/sw.js termina com `s.registerRoute(new s.NavigationRoute(s.createHandlerBoundToURL("index.html")))` e o arquivo offline.html entra no precache (`{url:"offline.html",revision:"68047275..."}`) sem nunca ser servido. `grep -rn "offline.html"` fora de node_modules/dist so acha documentacao que afirma o contrario: DOCUMENTATION.md:411 lista "Modo Offline | Service Worker | public/offline.html" e docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:448 cobra "offline.html como navigateFallback" como se estivesse feito. Tambem nao ha nenhum `runtimeCaching`: em dist/sw.js so existem `precacheAndRoute([...],{})` e a NavigationRoute — zero rota de runtime para a REST do Supabase.

**Impacto no uso real**

Sem rede, o app instalado abre o shell do precache e cada tela fica vazia ou em erro, porque nenhuma resposta de dados foi cacheada; a tela offline bonita que a equipe escreveu nunca aparece. Quem planeja em cima de DOCUMENTATION.md:411 acredita que existe um modo offline e nao existe — risco de prometer isso ao motorista em campo.

**Correcao**

Decidir uma das duas e parar de documentar o que nao existe. Minimo honesto (o navigateFallback tem de continuar index.html, senao todo deep link offline mostraria a tela de erro em vez do app): apagar `public/offline.html` e corrigir DOCUMENTATION.md:411. Se o objetivo e mesmo ler dados sem rede, o que falta e cache de leitura, nao a pagina — em vite.config.ts:88-94:
```ts
      workbox: {
        importScripts: ["/push-sw.js"],
        runtimeCaching: [{
          urlPattern: /^https:\/\/jvfhclubfpxrtrrazrgr\.supabase\.co\/rest\/v1\//,
          handler: "NetworkFirst",
          options: { cacheName: "api-leitura", networkTimeoutSeconds: 5 },
        }],
      },
```

**Conferido por refutacao:** Confere: vite.config.ts bloco `workbox` so tem `importScripts: ["/push-sw.js"]`; o default `navigateFallback: "index.html"` vem de node_modules/vite-plugin-pwa/dist/index.js:831-838 e nada sobrescreve; dist/sw.js tem `createHandlerBoundToURL("index.html")` e precacha `url:"offline.html"` sem nunca servir; `grep -c registerRoute dist/sw.js` = 1 (so a NavigationRoute), zero runtimeCaching; DOCUMENTATION.md:411 realmente lista "Modo Offline | Service Worker | public/offline.html". Mas e housekeeping, nao defeito de produto: o proprio achado reconhece que o `navigateFallback` TEM de continuar sendo index.html e que o conserto minimo e apagar um arquivo e corrigir uma linha de doc. Nenhum comportamento muda para o usuario. Alem disso DOCUMENTATION.md:409 ja documenta corretamente "precache do bundle, sem `runtimeCaching` de API" — a doc se contradiz duas linhas acima, o que reduz o risco de alguem planejar offline em cima dela. Medio -> baixo.

### 59. Ícone das notificações push aponta para SVG que não está no precache (e o Chrome Android não o renderiza)

- **Severidade:** baixo
- **Dimensao:** SEO, metadados e PWA
- **Onde:** public/push-sw.js:23-24

**Evidencia**

public/push-sw.js:23-24 dentro do `showNotification`: `icon: "/icons/icon-192.svg", badge: "/icons/icon-192.svg"`. Esses SVGs nao entram no precache: vite.config.ts:82-87 declara `includeAssets` com `"icons/*.png"` apenas, e medido em dist/sw.js `grep -o 'url:"icons/[^"]*svg"' dist/sw.js | wc -l` = 0 (a lista tem so icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png). Os PNGs equivalentes existem no disco: `ls public/icons/` devolve icon-192.png (1554 B) e icon-512.png (3995 B). Mesmo problema na favicon: index.html:23 `<link rel="icon" type="image/svg+xml" href="/icons/icon-512.svg">`, tambem fora do precache.

**Impacto no uso real**

A notificacao push que avisa o operador de coleta/entrega chega sem a marca: no Android a camada de notificacao do SO nao decodifica SVG e o Chrome cai no sininho generico, e com rede ruim (justamente quando o push importa) nem o fetch do SVG completa, porque nenhuma rota do SW o serve do cache. Notificacao sem icone de origem e a que o usuario mais ignora ou confunde com spam.

**Correcao**

Trocar as duas linhas em public/push-sw.js:23-24 pelos PNGs que ja existem e ja estao no precache:
```js
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
```
E, na mesma linha de raciocinio, index.html:23 para `href="/icons/icon-512.png"` (ou incluir `icons/*.svg` no `includeAssets` de vite.config.ts:86).

**Conferido por refutacao:** Verificado linha a linha: public/push-sw.js:23-24 `icon: "/icons/icon-192.svg", badge: "/icons/icon-192.svg"`; vite.config.ts:82-87 `includeAssets` so com `"icons/*.png"`; em dist/sw.js as unicas entradas de icone sao icons/icon-192.png, icons/icon-512.png e icons/icon-maskable-512.png (nenhum .svg); `ls public/icons/` confirma icon-192.png (1554 B) e icon-512.png (3995 B) existindo. index.html:23 tambem aponta favicon para `/icons/icon-512.svg` fora do precache. Correcao e de duas linhas e esta certa. Severidade baixada de medio para baixo: o efeito e cosmetico — notificacao sem logo —, o titulo, o corpo e o `notificationclick` (push-sw.js:29-39) funcionam, e nada do fluxo de coleta/entrega quebra. A afirmacao de que o usuario "confunde com spam" e extrapolacao sem evidencia no codigo.

### 60. manifest.json fora do precache: PWA instalado perde os metadados de instalação quando a rede falha

- **Severidade:** baixo
- **Dimensao:** SEO, metadados e PWA
- **Onde:** vite.config.ts:82-87 + public/manifest.json:1

**Evidencia**

`includeAssets` (vite.config.ts:82-87) lista favicon.ico, apple-touch-icon.png, og-image.png e icons/*.png — nao lista manifest.json; e o globPatterns default do workbox so casa js/css/html. Medido: `grep -o 'url:"manifest.json"' dist/sw.js | wc -l` = 0. index.html:20 referencia `/manifest.json` em toda carga de pagina. (robots.txt tambem fica de fora, mas ai nao faz diferenca: crawler nao passa pelo SW.)

**Impacto no uso real**

Em rede intermitente o `<link rel="manifest">` falha e o navegador perde nome, icones e display do app — o convite de instalar (src/components/pwa/InstallPrompt.tsx, montado em MainLayout.tsx:135) some justamente no celular com conexao ruim, que e onde o PWA instalado mais vale. Nao quebra o app ja instalado.

**Correcao**

Uma entrada em vite.config.ts:82-87:
```ts
      includeAssets: [
        "favicon.ico",
        "manifest.json",
        "apple-touch-icon.png",
        "og-image.png",
        "icons/*.png",
      ],
```

**Conferido por refutacao:** Medido: `includeAssets` (vite.config.ts:82-87) nao lista manifest.json e `grep -o 'url:"manifest.json"' dist/sw.js` = 0; index.html:20 referencia `/manifest.json`. InstallPrompt existe e e montado (src/components/layout/MainLayout.tsx:135). Fato correto e severidade baixo ja esta certa — mantida. O proprio achado delimita bem: nao quebra app instalado, e o navegador ainda tem o HTTP cache do manifest, entao a janela de falha e estreita. Correcao de uma linha, sem risco.

### 61. Sem <noscript> no body: splash fica eterna se o JS não executar, e é a página pública que mais sofre

- **Severidade:** baixo
- **Dimensao:** SEO, metadados e PWA
- **Onde:** index.html:57-100 + src/main.tsx:92-100

**Evidencia**

O splash e um `<div id="splash-screen">` fixo com `z-index: 9999` fora do `#root` (index.html:57-100, comentario explicito "outside #root so React mount can't leave it stuck"). Quem o remove e so JS: src/main.tsx:92-97 `hideSplash()`, chamado em :98 por rAF duplo e em :100 pelo `window.setTimeout(hideSplash, 5000)` — ambos dentro do proprio main.tsx. `grep -c noscript index.html` = 1, e a unica ocorrencia e a de fonte no head (index.html:51); o `<body>` (l.53-114) nao tem nenhum.

**Impacto no uso real**

Se o modulo /src/main.tsx nao carregar (JS desligado, navegador embutido de app corporativo, bloqueador agressivo, chunk 404), o visitante fica na tela de marca com barrinha animada para sempre, sem uma palavra do que houve. Quem mais bate nisso e o cliente final abrindo /rastrear pelo navegador interno do WhatsApp, que e exatamente o publico que nao tem a quem reclamar.

**Correcao**

Um bloco no body do index.html, logo depois de `<div id="root"></div>` (l.54):
```html
    <noscript>
      <div style="position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:24px;background:hsl(220 20% 7%);color:#fff;font-family:system-ui,sans-serif;text-align:center">
        Este site precisa de JavaScript ativado. Para rastrear sua entrega, ative o JavaScript ou abra o link em outro navegador.
      </div>
    </noscript>
```

**Conferido por refutacao:** Confere: index.html:57-100 tem `<div id="splash-screen">` fixo, `z-index: 9999`, fora do `#root`, com o comentario "outside #root so React mount can't leave it stuck"; quem remove e so src/main.tsx:92-100 (`hideSplash`, rAF duplo + `setTimeout(..., 5000)`); `grep -n noscript index.html` devolve so a linha 51 (stylesheet de fonte, no head), nada no body (l.53+). Sem JS, a tela de marca fica para sempre. Defeito real, correcao de um bloco estatico; severidade baixo confirmada (publico atingido e pequeno e nao ha perda de dado).

### 62. Atalhos do manifest declaram 96x96 para um arquivo de 192x192

- **Severidade:** baixo
- **Dimensao:** SEO, metadados e PWA
- **Onde:** public/manifest.json:42-48, 55-61, 67-73

**Evidencia**

Os tres atalhos (Dashboard, Coletas, Entregas) repetem o mesmo par incoerente, ex. public/manifest.json:44-47: `"src": "/icons/icon-192.png", "sizes": "96x96"`. O arquivo real tem 192x192 — nao existe nenhum icon-96 em public/icons/ (`ls public/icons/` = icon-192.png, icon-192.svg, icon-512.png, icon-512.svg, icon-maskable-512.png). Os icones principais (l.16-35) estao corretos.

**Impacto no uso real**

O launcher do Android escolhe o icone do atalho pelo `sizes` declarado e depois recebe um bitmap do dobro do tamanho: o icone do atalho de "Coletas"/"Entregas" sai redimensionado no menu de toque longo, mais borrado que o icone do app. So afeta quem instalou o PWA e usa atalho; nao impede a instalacao.

**Correcao**

Em public/manifest.json, nos tres blocos (l.44-47, 56-59, 68-71), declarar o tamanho verdadeiro:
```json
          "sizes": "192x192",
```

**Conferido por refutacao:** Lido em public/manifest.json: os tres blocos de `shortcuts` (Dashboard, Coletas, Entregas) repetem `"src": "/icons/icon-192.png", "sizes": "96x96"`; `ls public/icons/` nao tem nenhum icon-96 (so icon-192.png/svg, icon-512.png/svg, icon-maskable-512.png). Incoerencia real, correcao de tres linhas, sem efeito alem de nitidez do atalho. baixo mantido.

---

## Descartados na refutacao

Ficam registrados para ninguem levantar de novo:

- **Toda linha de tabela/lista entra na ordem de Tab (falta roving tabindex)** (`src/hooks/ui/useLinhasNavegaveis.ts:62-67`) — O código é como descrito (useLinhasNavegaveis.ts:62-66 devolve `{ tabIndex: 0, [ATRIBUTO_LINHA]: true, onKeyDown }` fixo), mas isso não é defeito. Roving tabindex é padrão do APG para widgets compostos com `role="grid"`/`listbox`; aqui não há nenhum desses papéis: ResponsiveTable.tsx:145-157 monta `propsDa` sem role (o comentário da etapa 154 diz explicitamente que o role de botão saiu) e no mobile as linhas são `<li>` dentro de `<ul data-lista-navegavel>` (linhas 188-206), que precisam continuar listitem. Sem papel de composto, tabIndex=0 por linha é a forma correta de torná-las focáveis; aplicar -1 nas demais esconderia as linhas do Tab sem que a tecnologia assistiva saiba que existe navegação por setas — fica pior. "10 a 15 Tabs" é custo de navegação, não barreira: as setas e Home/End (linhas 41-46) já dão o atalho. Opinião de padrão, sem impacto real.
- **O valor do contexto de autenticacao e recriado a cada render: 103 arquivos re-renderizam a cada renovacao de token** (`src/hooks/auth/useAuth.tsx:279-292`) — O trecho existe (useAuth.tsx:279-292, objeto literal; signIn :217, signUp :232, signOut :249, refreshProfile :265 sem useCallback), mas o dano descrito nao vem dali e a correcao proposta nao o remove. Em src/App.tsx:121-125 o App e uma arrow sem estado e sem hook de render, com JSX estatico, entao o AuthProvider so re-renderiza quando o proprio estado muda. E no TOKEN_REFRESHED o onAuthStateChange (useAuth.tsx:196-200) chama setSession(newSession) com um objeto Session NOVO — `session` esta nas deps do useMemo sugerido, logo o valor do contexto muda de identidade com ou sem useMemo e os 103 consumidores re-renderizam exatamente igual. O useMemo so economizaria re-renders vindos do pai, que nao existem aqui. Corrigir de verdade exigiria partir o contexto (ou nao guardar a sessao inteira), o que o achado nao propoe.
- **Leitura sincrona do localStorage com JSON.parse em todo render do AuthProvider** (`src/hooks/auth/useAuth.tsx:109`) — A linha existe (useAuth.tsx:109, chamada direta no corpo, resultado usado so como valor inicial em :110-111), mas "em todo render" nao tem consequencia medivel aqui: como o App (src/App.tsx:121) e estatico, o AuthProvider so re-renderiza quando o proprio estado de auth muda — um punhado de vezes por sessao —, e cada leitura e um getItem + parse de alguns KB, sub-milissegundo. O argumento de soma ("os dois disparam juntos") depende do achado anterior, que nao se sustenta. Fica como limpeza de estilo, nao como problema de performance.
- **Editar frete interno apaga a Previsão em silêncio e grava null ao salvar** (`src/pages/FretesInternos.tsx:388 (openEdit) + src/pages/FretesInternosForm.tsx:43-48`) — O trecho existe (FretesInternos.tsx:392 `previsao_entrega: f.previsao_entrega || ""`), mas o impacto descrito é falso. O `<input type="datetime-local">` sanitiza só o valor do DOM: pelo algoritmo de sanitização do HTML, um valor inválido vira string vazia no elemento, mas o estado React (`form.previsao_entrega`) continua com `"2026-12-25T14:30:00+00:00"` — nenhum `onChange` dispara, e o React não lê o DOM de volta. Então o `updateMut` (:303) grava `data.previsao_entrega || null` com a string original intacta, que o TIMESTAMPTZ aceita e regrava o mesmo instante. Salvar outro campo (trocar o motorista) NÃO zera a previsão; só zera se o usuário mexer no próprio campo e deixá-lo vazio. O que sobra é um bug de exibição: ao abrir "Editar", o campo Previsão aparece em branco mesmo com valor gravado. Severidade baixo, não alto, e não há perda de dado silenciosa.
- **Nova coleta: selects de fornecedor e transportadora ficam vazios sem dizer que a busca falhou** (`src/components/coletas/PickupDialog.tsx:220-233`) — O trecho existe como descrito (PickupDialog.tsx:220-233: `const { data: forn } = await ...`, `const { data: trans } = await ...`, `if (forn) setFornecedores(forn)`, sem `error`, sem loading, fora do react-query). Mas o impacto central está errado: `coletaSchema` (src/lib/validations.ts:176-181) exige `fornecedor_id: z.string({ error: "Selecione um fornecedor" }).uuid("Selecione um fornecedor")`, e `conferirColeta` (:235-240) valida antes de gravar — não dá para "criar a coleta sem vínculo": o save é barrado com a mensagem "Selecione um fornecedor". O que resta é a falta de estado de erro/carregando num select que pode ficar vazio, impacto de UX menor, baixo e não medio.
- **Link de rastreio da transportadora é validado só no cliente e abre na página pública com a marca do Loggi** (`src/pages/RastreamentoPublico.tsx:451`) — Os fatos citados conferem (src/pages/RastreamentoPublico.tsx:443-451 renderiza `tracking.link_rastreamento` cru em <a target=_blank>; entregas não tem CHECK para a coluna — confirmei os 5 constraints citados via pg_constraint; INSERT/UPDATE liberados para qualquer autenticado, `Auth users can insert entregas` with_check `(auth.uid() IS NOT NULL)`, has_table_privilege UPDATE = true; `get_public_tracking` tem execute para anon = true). Refuto pelo que a correção entrega: li src/lib/linkRastreio.ts e `normalizarLinkRastreio` só aceita/rejeita esquema — devolve ok para QUALQUER http/https, inclusive `https://site-do-golpista.com`. Como o próprio achado diz que `javascript:` e `data:` já estão barrados (CSP sem 'unsafe-inline' + bloqueio de navegação top-level), aplicar o normalizador na leitura não impede o impacto alegado (desvio para site externo hostil) — delta de segurança praticamente zero. E o campo é, por definição de negócio, um endereço externo de transportadora: não há como distinguir hostil de legítimo sem allowlist de domínios, que o achado não propõe. Fica como higiene de baixo impacto, não medio.
- **Cor do marcador de entrega entra no CSS inline sem passar pelo safeColor usado no marcador de caminhão** (`src/components/map/mapboxMarkers.ts:98`) — A assimetria existe (src/components/map/mapboxMarkers.ts:82-83 sanitiza, :98 não) e o próprio achado admite que hoje não é explorável. Refuto porque a correção proposta quebra a UI: src/pages/RastreamentoRealTime.tsx:199 passa `shipment?.statusColor`, que vem de getStatusColor em src/hooks/logistics/useUnifiedTracking.tsx:135-137 sobre STATUS_COLORS (:85-100) — os valores são `hsl(var(--primary))`, `hsl(var(--success))` etc., NÃO hex. `safeColor` (src/components/map/MapboxMap.helpers.ts:12-17) só aceita /^#[0-9a-f]{3,8}$/i, então envolver a linha 98 com safeColor transformaria todos os pinos de destino no fallback #3b82f6, apagando a cor por status. (O outro chamador, src/pages/MapaRotas.tsx:325, usa getStatusColor de src/hooks/logistics/deliveryStatus.ts, que devolve hex fixo — esse sobreviveria.) Ou seja: zero ganho de segurança hoje e regressão visual garantida no rastreamento em tempo real.
- **/admin/organizacoes cria organização e vincula usuário, mas não renomeia, não exclui e não troca o vínculo de quem já tem organização** (`src/pages/admin/Organizacoes.tsx:38-67 e 124-150`) — A parte estrutural é verdade: COLUNAS em src/pages/admin/Organizacoes.tsx:38-67 tem só nome/slug/usuarios/criada, os únicos exports de escrita de src/hooks/system/useOrganizacoes.ts são useCriarOrganizacao (:119) e useVincularPerfilAOrganizacao (:147, único update: `organization_id: p.organizacaoId`), e VincularOrganizacao só é renderizado nas linhas de `semOrganizacao` (:168). Mas o impacto que justifica a severidade está errado. Consultei pg_policies de `fretes_internos`: há DUAS policies permissivas de INSERT — 'Users can insert their organization's fretes' `(organization_id = get_current_organization_id())` E 'Authenticated users can insert fretes_internos' `(auth.uid() IS NOT NULL)` — e policies permissivas são somadas (OR), então o casamento de organização NÃO barra ninguém; idem no SELECT, onde a segunda policy é `auth.uid() IS NOT NULL`. Ou seja, o cenário 'o usuário passa a lançar frete interno na organização errada e nada funciona / só sai por SQL' não se sustenta: o gate citado não é vinculante, e o conserto do vínculo é um UPDATE em profiles pelo MCP, não SQL manual do dono. Sobra uma lacuna de CRUD numa tela de admin — baixo.
- **Rota /rastreamento duplica /central-rastreamento: mesma página, sem item de menu e sem nenhum link no app** (`src/lib/rotasComElemento.ts:191`) — A duplicação existe (rotasComElemento.ts:191 aponta /rastreamento para CentralRastreamento), mas as premissas que dão peso ao achado são falsas. (1) Não é 'sem nenhuma referência em src/': src/lib/routes.ts:128 registra `{ path: "/rastreamento", label: "Central de Rastreamento", section: "Rede Logística" }` — é um alias declarado de propósito, com rótulo. (2) Por isso o anúncio de leitor de tela NÃO sai diferente: nomeDaTela() lê esse registro (src/lib/nomeDaTela.ts:1,14-16) e src/lib/nomeDaTela.test.ts:41 afirma `nomeDaTela("/rastreamento") === "Central de Rastreamento"`, idêntico ao de /central-rastreamento. (3) Não é caso único: rotasComElemento.ts:192 faz exatamente o mesmo com `/entregas` → CentralRastreamento, também fora do menu. (4) A correção proposta quebraria coisa: nomeDaTela filtra `redirecionaPara` (nomeDaTela.ts:14), então virar redirecionamento tira o nome da rota e derruba esse teste. Sobra uma observação de estilo sobre alias de URL, sem impacto medido.
- **TabsList com 6 colunas fixas e rotulos `whitespace-nowrap` estoura a largura no celular** (`src/pages/TransportadorasForm.tsx:30 (e src/components/rodonaves/RTETrackingPanel.tsx:508)`) — O codigo esta como citado (TransportadorasForm.tsx:30 `grid w-full grid-cols-6` com 6 gatilhos; RTETrackingPanel.tsx:508 igual), mas o mecanismo e o impacto estao errados: `grid-cols-6` no Tailwind 3.4 e `repeat(6, minmax(0, 1fr))` — o minimo da faixa e 0, nao min-content, entao as faixas ENCOLHEM e a TabsList continua com a largura do dialogo. As 6 abas permanecem visiveis e clicaveis; o que acontece e o texto de cada rotulo transbordar a propria celula (sobreposicao visual), nao "as abas da direita ficarem fora de vista" nem o usuario deixar de descobrir Cobertura/Webhooks. A afirmacao central do impacto nao se sustenta.
- **Trilha de status do rastreamento em tempo real com 4 colunas fixas estoura em 360px** (`src/pages/RastreamentoRealTime.tsx:486`) — RastreamentoRealTime.tsx:486 e mesmo `grid grid-cols-4 gap-4` com os 4 rotulos em `text-xs font-black uppercase tracking-widest` (502-510), sem `break-words`. Mas o raciocinio "as faixas do grid crescem para o min-content" e falso: `grid-cols-4` = `repeat(4, minmax(0,1fr))`, minimo 0 — o bloco nao passa da largura do cartao e a 4a etapa ("Entregue") nao vai para fora da tela. O efeito real e a palavra "TRANSFERENCIA" transbordar a propria celula; a pagina nao ganha rolagem lateral pela razao descrita. Sobra um defeito cosmetico de texto, nao a quebra de layout relatada.
- **Botao de auditoria de integridade no cabecalho com ~26px de area tocavel** (`src/components/common/RealtimeStatus.tsx:95-105`) — O botao existe como descrito (RealtimeStatus.tsx:95-105, `p-1.5` + icone `w-3.5 h-3.5`, explicacao so no `title`), mas ele NAO esta no cabecalho: `grep RealtimeStatus src/components/layout/Header.tsx` nao devolve nada — o unico ponto vivo de montagem e src/pages/AdminTelemetria.tsx:260 (a referencia em Header.cobertura.test.tsx:68 e so um `vi.mock` orfao). Logo nao atinge "o usuario no celular" ao lado do indicador do cabecalho, e sim quem abre a telemetria administrativa. O achado como escrito (local e exposicao) esta errado.
- **robots.txt libera /rastrear para todos os crawlers e não há regra de noindex para URLs com código de rastreio** (`public/robots.txt:1-14`) — Os fatos do arquivo conferem (public/robots.txt tem Googlebot/Bingbot/Twitterbot/facebookexternalhit/* todos com `Allow: /`, nenhum `Disallow`, nenhum `Sitemap:`, e `ls public/` nao tem sitemap.xml), mas isso nao e um defeito hoje — o proprio achado escreve "Nenhum dano hoje". O risco que ele descreve e condicional a outra mudanca ainda nao feita (dar head proprio a /rastrear, achado 2) e, enquanto index.html:21 mantiver o canonical para a home, o Google consolida qualquer /rastrear?code= na raiz. Achado sobre estado futuro hipotetico, nao sobre o codigo de hoje: refutado como defeito. Vale como pre-requisito a executar JUNTO com o achado 2, nunca isolado.
- **Quatro telas de cadastro reimplementam o mesmo CRUD (lista + insert + update + soft-delete + restore) com convenções divergentes** (`src/pages/Clientes.tsx:245-530, src/pages/Fornecedores.tsx:198-448, src/pages/Transportadoras.tsx:201-489, src/pages/FretesInternos.tsx:191-351`) — Dois pilares do achado caem. (1) O impacto é falso: src/pages/Lixeira.tsx:38-50 registra `useSoftDelete` para clientes, fornecedores, fretes_internos E transportadoras — o operador restaura as quatro entidades pela Lixeira; o que falta em Transportadoras/FretesInternos é só o atalho "Desfazer" no toast, não o botão de restaurar. (2) O bloco de lista NÃO é "praticamente byte-a-byte nas quatro": Transportadoras.tsx:201-215 usa queryKey ["transportadoras-list"], `.select("*")`, `.limit(500)` e Promise.all com `rpc("get_carrier_performance_stats")`; FretesInternos.tsx:191-200 usa ["fretes-internos"], `.select("*")`, `.order("created_at", {ascending:false})`, `.limit(500)`. Só Clientes (245-264) e Fornecedores são quase idênticos — duas telas, não quatro. As divergências de nome de mutation e de API de toast conferem, mas são estilo. O total 4073 linhas confere (1214+939+1073+847).
- **Três mecanismos concorrentes para a mesma queryKey: `CHAVES_CONSULTA` (7 usos), `QUERY_KEYS` (1 uso, 79 linhas) e 392 literais inline** (`src/lib/queryKeys.ts:1-79, src/lib/chavesDeConsulta.ts:5-19`) — Os números conferem (QUERY_KEYS = 2 linhas em useDashboardMetrics.tsx, arquivo com 79 linhas; CHAVES_CONSULTA em 8 arquivos incluindo o próprio; 392 literais inline), mas a premissa central — "três escolhas e nenhuma regra" — é falsa: queryKeys.ts:1-9 declara a regra explicitamente ("Utilitário opcional, não padrão obrigatório... Use este objeto quando a chave for compartilhada entre módulos") e cita a decisão registrada em docs/pendencias/09-12-query-keys.md (2026-12-02). A correção proposta (apagar queryKeys.ts) contraria essa decisão, que o próprio achado cita como fonte. Nenhuma divergência real de chave foi medida — `["clientes"]` é idêntico nos pontos citados, logo compartilha cache corretamente. Opinião de arquitetura sobre debt já triado e congelado por decisão escrita.
- **`soDigitos` redeclarado em 5 arquivos e a regra "CEP tem 8 dígitos" reescrita em 6 telas** (`src/components/rodonaves/RTECepAutoFill.tsx:17, src/lib/rodonaves/origens.ts:16, src/lib/rodonaves/coletaManual.ts:27, src/lib/xmlCte.ts:54, src/lib/xmlNfe.ts:48`) — Os fatos estão certos (as 5 definições locais existem nas linhas citadas, com assinaturas `string`, `string | undefined` e `string | null`; a checagem de 8 dígitos aparece em RTECoberturaCliente.tsx:31, OrigemDeDespacho.tsx:104, MECepAutoFill.tsx:24,61, MECotacaoPanel.tsx:98,249-250 e mais), mas o próprio achado reconhece que não há impacto: "Baixo hoje porque as implementações concordam". É um one-liner de 30 caracteres duplicado, sem divergência de comportamento medida, sem bug e sem efeito em dado — opinião de estilo. Ressalva factual: formatters.ts não tem `soDigitos` nem `cepValido`, só `formatCEP` (linha 170) com o `n.length !== 8` interno, então a "casa certa" proposta hoje não exporta nada disso.

## Cobertura por dimensao

- **Acessibilidade:** Leitura de 858 arquivos .tsx em src/ com varredura programática (scripts em /tmp/claude-0/s/590017807321/scratchpad/) para: (a) elemento clicável não-interativo sem role/tabIndex/onKeyDown — considerando os spreads do repo `{...ACIONAVEL}`, `propsDa`, `propsLinha`; (b) botão só com ícone sem nome acessível (aria-label/title/sr-only); (c) `<input>/<Input>/<Textarea>` sem `<Label htmlFor>` nem aria-label; (d) `<img>` sem alt (0 casos); (e) Dialog/Sheet/AlertDialog/Drawer sem título (2 falsos positivos, ambos delegam o DialogTitle ao filho); (f) comentário JSX solto renderizado como texto; (g) TooltipTrigger asChild sobre filho não focável; (h) `aria-hidden` em elemento focável (0 casos); (i) role inválido. Leitura dirigida de src/index.css (tokens de cor), tailwind.config.ts, eslint.config.js, src/lib/cardAcionavel.ts, src/hooks/ui/useLinhasNavegaveis.ts, src/components/ui/{dialog,input,form,table,progress,sonner,alert}.tsx, src/components/accessibility/SkipLinks.tsx, src/components/layout/MainLayout.tsx, src/pages/auth/AuthFormPanel.tsx, src/pages/RastreamentoPublico.tsx. Contraste calculado com fórmula WCAG 2.x sobre os tokens HSL reais de :root e .light, incluindo composição alpha. Confirmado por execução: `npx esbuild --loader=jsx` provando que o comentário vira nó de texto; `npx eslint src/pages/KanbanEntregas.tsx src/components/security/IPAccessControl.tsx src/components/coletas/PickupConference.tsx` sai limpo (os defeitos escapam do lint); `npm ls axe-core` mostra axe-core só como dependência transitiva do eslint-plugin-jsx-a11y. Nenhum arquivo alterado. Pontos já corretos e verificados: SkipLinks com âncoras reais e os 3 destinos existentes, `<th scope="col">` por padrão em ui/table.tsx, todas as `<img>` com alt, Radix cuidando de foco preso/retorno nos diálogos, ui/form.tsx com aria-invalid + aria-describedby, Sonner anunciando toast, role="bar" do nprogress documentado e neutralizado com aria-hidden.
- **Performance:** Lidos: vite.config.ts, .size-limit.json, src/main.tsx, src/App.tsx, src/components/common/RotasDoRegistro.tsx, src/lib/rotasComElemento.ts (68 telas lazy), src/components/LazyProviders.tsx, src/components/layout/MainLayout.tsx, src/components/accessibility/MotionSeguro.tsx, src/components/accessibility/LiveRegion.tsx, src/hooks/auth/useAuth.tsx, src/hooks/common/useNavigationHistory.tsx, src/hooks/data/useRevalidarAoVoltarParaAba.ts, src/hooks/analytics/useDashboardMetrics.tsx, src/hooks/analytics/useExecutiveMetrics.tsx, src/hooks/shipping/useExpeditionDetails.ts, src/hooks/security/useAuditLogs.tsx, src/lib/queryConfig.ts, src/components/common/VirtualizedList.tsx, src/pages/{Envios,Coletas,Index,Clientes,Fornecedores,Ocorrencias}.tsx (trechos de lista), .github/workflows/ci-nexus.yml, .github/workflows/ci.yml. Rodados: `npm run build` (ok), `npx size-limit` (3 buckets passam: 144.5/152 kB, 117.7/124 kB, 40/130 kB), build extra com `VITE_SENTRY_DSN` setado (reproduz a config de producao), e um build instrumentado (plugin rollup `generateBundle` em config temporaria no scratchpad, repo intocado) que dumpou o tamanho renderizado por modulo em cada chunk -> /tmp/claude-0/s/590017807321/scratchpad/modules.json. Consultado o Vercel (projeto prj_bmLuMYfMFAvodCrfUdD4LXs5iEi0) para confirmar quais VITE_* existem em producao. Nenhum arquivo do repo foi alterado (o dist/ gerado foi removido no fim). Varreduras que NAO acharam defeito: rota sem lazy (as 68 telas usam `lazy()`), maplibre/xlsx/jspdf/html2canvas/papaparse/framer-motion (todos sob `import()` dinamico ou LazyMotion), imagens (todas as 11 tags `<img>` tem `loading="lazy"`; as de tamanho variavel estao em container com altura fixa), listas longas (Envios/Coletas/Clientes/Fornecedores/Ocorrencias usam VirtualizedList + paginacao; AuditTrail usa useVirtualTable), `refetchOnWindowFocus` global (desligado de proposito), `staleTime`/`gcTime` (default global 60s/5min), modulo duplicado em mais de um chunk (zero).
- **Bugs de UI:** Branch claude/feat-contratos-zod-261225-2130, somente leitura (nenhum arquivo alterado). Lidos na íntegra ou em trecho: src/pages/{Envios,Coletas,FretesInternos,FretesInternosForm,GestaoBox,Despachos,RastreamentoRealTime,Ocorrencias,MapaRotas,CotacaoMultiCanal,DashboardCotacoes,ScheduledReport*}.tsx, src/components/{coletas/PickupDialog,coletas/PickupDetailsDialog,analytics/OperationalPulse,freight/FreightAudit,freight/DecisionAudit,reports/ScheduledReportForm,shipping/RecebedorBaixaDialog,alertas/EditarAlertaCustoDialog,common/{ImageUploader,VirtualizedList,ResponsiveTable},dashboard/KPICard}.tsx, src/hooks/logistics/{useBoxManagement,useSLAAlerts,useSLANotifications,useCostAlerts,useLogisticsCalendar,useFreightQuotation,useCotacoesMulticanal}.tsx, src/hooks/integrations/useGeocoding.tsx, src/hooks/analytics/useScheduledReports.tsx, src/lib/formatters.ts. Varreduras automatizadas próprias (scripts em /tmp/claude-0/s/590017807321/scratchpad/): (a) useEffect com await/then + setState sem guarda de cancelamento/montagem — 10 ocorrências, todas inspecionadas; (b) <Button> que chama .mutate/.mutateAsync sem disabled — 8 ocorrências, todas inspecionadas; (c) componentes com useQuery sem estado de erro/loading/vazio — 40 candidatos triados; (d) key={index}/key={i} — 40+ ocorrências, quase todas em skeleton. Greps dirigidos: TODO/FIXME/handler vazio (zero), "em breve"/"não implementado" (zero), Math.random em UI (zero fora de geração de id), .channel( sem removeChannel (zero), setInterval sem clearInterval (zero), toISOString().split("T")[0] (2), toLocaleString() sem locale (18). Evidência executada: `TZ=America/Sao_Paulo node -e ...` para provar o deslocamento de data/hora; MCP SUPABASE - LOGGI FLOW V2 (leitura) para confirmar TimeZone=UTC da sessão, o cast de '2026-12-25T14:30'::timestamptz, a ausência de índice único em entregas.box_alocado e a não-nulidade de audit_logs.record_id/table_name (este último descartou um falso positivo). O banco oficial está sem dados (coletas/fornecedores = 0 linhas), então nada foi confirmado por amostra de produção — os achados são provados no código + comportamento do Postgres/JS. Não executei vitest/eslint/typecheck (auditoria de leitura; nenhum achado depende disso).
- **Seguranca do cliente:** Lido/rodado: `npm run validate:csp` (passou: "CSP validada (meta + header)"); CSP do `index.html:6` e do `vercel.json` (header de produção) comparadas linha a linha — o header de fato permite script só de `'self'`, `https://*.supabase.co` e `https://browser.sentry-cdn.com`, SEM `'unsafe-inline'` (logo `javascript:` em href/location é bloqueado pelo navegador), `style-src` com `'unsafe-inline'`, `connect-src` restrito a supabase/cartocdn/arcgisonline/s3/sentry/viacep, `img-src` com `data:`/`blob:` + os mesmos hosts, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` + `X-Frame-Options: DENY`. Varreduras: `dangerouslySetInnerHTML` (1 ocorrência, `src/components/ui/chart.tsx:69` — só cor vinda de `ChartConfig` escrito em código, sem chamador dinâmico), `innerHTML`/`document.write`/`eval`/`new Function`/`insertAdjacentHTML` (só `src/components/map/mapboxMarkers.ts:29,89`, ambos SVG literal), todos os `target="_blank"`/`window.open` (27 ocorrências — **todos** com `rel="noopener noreferrer"` ou `rel="noreferrer"`, nenhum sem), `import.meta.env.*` em `src/` (só `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SENTRY_DSN`, `VITE_CD_ORIGEM_LAT/LNG`, `MODE`, `DEV`), `service_role`/`sk_live`/`api_secret`/JWT em `src/` (nenhum valor, só comentário), env vars reais do projeto Vercel `prj_bmLuMYfMFAvodCrfUdD4LXs5iEi0` pela API (nenhum segredo de servidor com prefixo `VITE_`; `SUPABASE_SERVICE_ROLE_KEY`/`POSTGRES_PASSWORD`/`SUPABASE_JWT_SECRET` existem sem prefixo, logo fora do bundle), `localStorage`/`sessionStorage` (60 usos; sessão do Supabase é a padrão do supabase-js, credencial de transportadora NÃO vai ao navegador — `CredenciaisTransportadora.tsx` só trafega nome de chave via RPC; `limparDadosLocaisDoUsuario` limpa fila/rascunho/origens no logout), `Sentry.init` em `src/main.tsx:16-41` + `src/lib/sentryPrivacidade.ts` (PII mascarada, replay e userInfo desligados), 14 inputs `type="file"` e os 5 caminhos de upload para o Storage, e os buckets ao vivo pelo MCP oficial (`avatars`/`ocorrencias-fotos` 5 MB + só image/*, `documents` 20 MB + pdf/imagem, os 3 privados) — tipo e tamanho SÃO validados no servidor. Banco consultado só para leitura: `pg_policies` (notifications, entregas) e `pg_constraint` de `public.entregas`. Não encontrei: segredo em `VITE_*`, `service_role` no front, `target=_blank` sem `rel`, segredo em localStorage, upload sem validação no servidor, nem open redirect vindo de query string (`searchParams` só alimenta código de rastreio, filtros e id de diálogo; a rota salva no login vem de `window.location.pathname`, nunca de parâmetro).
- **Integracao e rotas:** Lido/rodado nesta auditoria (somente leitura, nenhum arquivo alterado): src/App.tsx inteiro; registro de rotas src/lib/rotasComElemento.ts (96 rotas extraídas) x src/components/layout/menuSections.ts (65 itens) x todas as referências de string de rota em src/ (script próprio, cruzamento rota->menu->link); grafo de imports de todos os 1.0k+ arquivos .ts/.tsx de src/ (script próprio em /tmp/claude-0/s/590017807321/scratchpad/dead.mjs) para achar arquivo nunca importado por código de produção; varredura export-a-export (hooks `use*` e componentes `[A-Z]*`) excluindo testes e barrels index.ts; inventário de edge functions: 38 nomes invocados no front (functions.invoke + invokeEdge + fetch /functions/v1/) x 54 pastas em supabase/functions/ — e checagem de cada `action` enviada pelo front contra o handler da função; banco ao vivo pelo MCP `SUPABASE - LOGGI FLOW V2 - MCP` (somente SELECT): 162 tabelas, 8 views, 3 buckets, 64 feature flags, colunas de 170 relações, pg_proc — cruzados com as 106 tabelas e 32 RPCs usadas no front e com src/integrations/supabase/types.ts; mapa CRUD por tabela (insert/select/update/delete/upsert) gerado do código; tabelas com deleted_at (9 no banco) x TABELAS_LIXEIRA (6); `node scripts/inventario/gerar-rotas.mjs --check`; `npx vitest run src/components/layout/MainLayout.onboarding.test.tsx`. NÃO encontrei (e portanto não reporto): edge function invocada no front que não exista em supabase/functions/; tabela, view, RPC ou bucket referenciado no front que não exista no banco; página em src/pages/ que nenhuma rota alcance; arquivo de componente/hook órfão fora de src/components/ui/ (lá os 13 órfãos são scaffolding shadcn, não feature); action enviada ao edge sem handler correspondente; TODO/mock/hardcode de feature pela metade.
- **Responsividade e UX:** Leitura (somente leitura, nenhum arquivo alterado) em /home/user/Loggi_Flow_V2, branch claude/feat-contratos-zod-261225-2130. Primitivos: src/components/ui/{dialog,sheet,popover,table,tabs,button}.tsx (variantes cva completas). Shell: src/components/layout/{MainLayout,Header,AppSidebar,MobileBottomNav,MenuLateralCelular,MobileQuickActions}.tsx + src/hooks/ui/useGestoBordaEsquerda.ts. Listagens: src/components/common/ResponsiveTable.tsx, EmptyState.tsx, EmptyStateGuide (usos em Envios, Despachos, Ocorrencias, FretesInternos, Pendencias, Lixeira, CentralRastreamento, MatrizCapacidades, QuotationResults, ItensDoRegistro). Modais: OnboardingWizard, PickupDetailsDialog, ExpeditionDetailsDialog, QRScannerModal, LevelUpModal, CotacaoMultiCanal, ConfirmProvider, useDirtyDialogGuard. Telas: GestaoBox, KanbanEntregas, MapaRotas, RastreamentoRealTime, RastreamentoMotorista, InteligenciaFrete, Clientes/ClientesForm, Fornecedores, Transportadoras/TransportadorasForm, Auth, Profile, APIDocumentation, RTE*. Varreduras: larguras fixas em px (w-/min-w-/max-w-[NNNpx]), grids sem prefixo responsivo (grid-cols-2..8), DialogContent com overflow-hidden, <table> cru vs wrapper com overflow, botoes/elementos clicaveis abaixo de 44px, truncate/max-w em dados, error.message exposto, deletes sem AlertDialog. Verificacoes executadas: `npx eslint src/pages/ClientesForm.tsx` (passa limpo — nao pega o achado 5); resolucao de classes conferida com o tailwind-merge do repo (w-[85vw] e descartado por w-[400px]; min-h-[44px] sobrevive a h-8 w-8); JSX do ClientesForm compilado com o esbuild do repo para provar o no de texto literal. Nao verificado: medicao em navegador real (sem ambiente grafico nesta sessao) — todas as larguras sao deduzidas das classes e dos valores de breakpoint do tailwind.config.ts.
- **SEO, metadados e PWA:** Lidos na íntegra: /home/user/Loggi_Flow_V2/index.html, /home/user/Loggi_Flow_V2/public/manifest.json, /home/user/Loggi_Flow_V2/public/robots.txt, /home/user/Loggi_Flow_V2/public/push-sw.js, /home/user/Loggi_Flow_V2/public/offline.html, /home/user/Loggi_Flow_V2/vite.config.ts, /home/user/Loggi_Flow_V2/vercel.json, /home/user/Loggi_Flow_V2/src/components/pwa/UpdatePrompt.tsx, /home/user/Loggi_Flow_V2/src/lib/momentoSeguro.ts, /home/user/Loggi_Flow_V2/src/App.tsx. Lidos em trecho: src/main.tsx (bloco de unregister + splash, l.54-100), src/lib/rotasComElemento.ts (rotas publicas, l.225-262), src/pages/RastreamentoPublico.tsx (compartilhamento, l.190-225), src/components/layout/MainLayout.tsx (montagem dos prompts PWA). Inspecionado o SERVICE WORKER REAL ja gerado em dist/sw.js (artefato de build local, dist/ e gitignored) — e dele que vem a prova de self.skipWaiting(), da lista de precache e da NavigationRoute. Checados os defaults do plugin em node_modules/vite-plugin-pwa/dist/index.js (l.831-876) e o template em node_modules/workbox-build/build/templates/sw-template.js (l.33-42). Comandos: ls public/ public/icons/, grep de document.title/Helmet em src/ (nenhuma lib de head por rota), grep -c SKIP_WAITING dist/sw.js = 0, grep de addEventListener em dist/sw.js = nenhum, grep de manifest.json/.svg/robots.txt no precache de dist/sw.js = 0 cada, grep registerSW.js dist/index.html = 1. NAO rodei build novo nem Lighthouse, e nao abri a URL de producao (deploy congelado desde 2026-12-07 e *.vercel.app pede login do time). Nao alterei nenhum arquivo. Itens de SEO classico (sitemap, densidade de palavra-chave, schema.org de produto) foram deliberadamente ignorados: o app inteiro e atras de login, so /rastrear e /auth sao publicos.
- **Manutenibilidade:** LEITURA/EXECUÇÃO EFETIVA nesta dimensão (auditoria somente leitura, nenhum arquivo alterado — `git status` segue com as mesmas 6 modificações pré-existentes da branch em supabase/functions/):

Medições executadas:
- `find src -name '*.ts*' | xargs wc -l | sort -rn` — os 10 maiores de src/ (fora do types.ts gerado de 8591 linhas): CotacaoMultiCanal.tsx 2109, Envios.tsx 1532, ConfiguracoesFrete.tsx 1488, FaturasTransportadora.tsx 1408, Ocorrencias.tsx 1378, Coletas.tsx 1224, Clientes.tsx 1214, LogisticsMapWidget.tsx 1156, Transportadoras.tsx 1073, DashboardExecutivo.tsx 1058. 71 arquivos não-teste acima de 400 linhas, de 904 arquivos.
- `npm run check-circular` (madge, 1455 arquivos, 8.3s) → "No circular dependency found". Sem achado de ciclo.
- `npx eslint src/pages/Envios.tsx` → saída vazia; confirmado que todos os 10 maiores carregam `/* eslint-disable max-lines */`.
- `npx tsc --noEmit` → sem erros.
- Varredura de `any`: só 4 ocorrências em todo src/ (METransportadorasPanel ×2, useNewDeviceDetection, SecurityOverviewPanel). **Não há `any` espalhado** — essa parte da dimensão está limpa; o problema equivalente aqui são os 125 `as unknown as`.
- Dependências: script Node cruzando as 70 `dependencies` contra imports em src/supabase/scripts/tests/config; cada suspeita verificada uma a uma (html2canvas e tailwindcss-animate descartadas como falso positivo — a primeira vem do jspdf, 202 KB em dist/assets/vendor-html2canvas-B0tyYwQk.js; a segunda está em tailwind.config.ts:308). `@testing-library/dom` confirmada como peer obrigatório de @testing-library/react 16.3.3, mas na seção errada.
- Hipótese de barrel com custo de runtime TESTADA E DESCARTADA: `import { type X } from "@/hooks"` em 10 arquivos poderia virar `import "@/hooks"` e arrastar os 25 reexports; rodei esbuild sobre um caso mínimo (`/tmp/claude-0/s/590017807321/scratchpad/t.ts`) e ele elide o import por completo. Sem achado. Idem `verbatimModuleSyntax`, ausente de tsconfig.json e tsconfig.app.json.

Arquivos lidos (trechos): eslint.config.js (bloco de regras, linhas 60-110), .warning-budget.json, package.json, tsconfig.json/tsconfig.app.json, vite.config.ts (manualChunks), tailwind.config.ts, src/App.tsx (montagem do Toaster), src/hooks/ui/use-toast.ts (completo), src/lib/mensagensErro.ts, src/lib/queryConfig.ts, src/lib/queryKeys.ts, src/lib/chavesDeConsulta.ts, src/lib/formatters.ts (exports), src/lib/validations.ts (CEP/email), src/hooks/security/useGeoBlocking.ts, src/components/security/GeoBlockingPanel.tsx, src/hooks/notifications/useNotifications.tsx, src/integrations/supabase/types.ts (Row de notifications e geo_access_rules), os 3 painéis RTE*SLO*, e os blocos de CRUD de Clientes/Fornecedores/Transportadoras/FretesInternos.

Fora de escopo por serem de outra dimensão (vistos, não reportados): o shim de toast faz `String()` em title/description — nenhum caller passa JSX hoje (conferido em Auth.tsx, TwoFactorSetup.tsx, PickupConference.tsx), então não virou achado de correção; e o filtro `homologada` ausente em 8 dos 19 arquivos que leem `transportadoras` entra aqui só como duplicação de regra sem dono — se é bug de negócio, é decisão do dono.

Onde procurei e NÃO achei nada: lógica de cálculo de frete/prazo dentro de componente de UI (preço, ICMS, GRIS, ad valorem, pedágio vivem em src/lib/custosFrete.ts, freteSobreNf.ts e em funções do banco — a disciplina está correta); acesso a banco em página (só 9 páginas tocam supabase.from direto, contra 194 hooks); `select("*")` indiscriminado em entregas (as 21 listas de colunas distintas são todas estreitas e propositais).
