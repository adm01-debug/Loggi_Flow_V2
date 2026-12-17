# Auditoria UX-091 a UX-100 — Plano de UX de Navegação

- **Repositório:** `adm01-debug/Loggi_Flow_V2`, `main` @ `2850362` (2026-11-27).
- **Escopo:** Fase 5 — Fluxos de várias etapas, rascunho e retomada (091–100) de
  `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md`.
- **Método:** segunda leitura independente, no código atual, da classificação já dada a estas 10
  etapas (`src/pages/CotacaoMultiCanal.tsx`, `src/pages/ImportacaoMassa.tsx`,
  `src/components/coletas/PickupDialog.tsx`, `src/components/coletas/PickupConference.tsx`,
  `src/components/common/ConfirmProvider.tsx`, `src/hooks/ui/useQRScanner.tsx`), mais
  `git log --oneline --grep` e busca em `docs/qa/05-PROGRESSO.md`/`docs/pendencias/_ordem.md` por
  trabalho feito sob outro nome.
- **Veredito geral:** nenhuma divergência. As 10 etapas continuam exatamente como o levantamento
  anterior descreveu: nenhum dos três fluxos (cotação, importação, coleta) tem rascunho persistido;
  não há diálogo de retomada nem confirmação de saída; a barra de progresso existe mas as contagens
  de sucesso/falha só aparecem no fim; não há cancelamento nem tela de conclusão com link; nenhum
  fluxo navega para outra rota ao terminar; e a conferência de coleta tem alvos grandes prontos mas
  o "scan" é um aviso de indisponibilidade, não uma leitura de QR real.

## UX-091 — Rascunho da coleta

**Pedido:** mesmo tratamento de rascunho da etapa 090 para o agendamento de coleta, sem guardar
documento nem telefone no navegador. **Pronto quando:** rascunho volta sem levar dado pessoal para
o aparelho.

**Veredito: NAO_IMPLEMENTADO**

- `src/components/coletas/PickupDialog.tsx:75-91` usa `useForm` do `react-hook-form` só com
  `defaultValues` em memória — nenhum `localStorage`/`sessionStorage` grava o formulário.
- `grep -n "localStorage\|sessionStorage" src/components/coletas/PickupDialog.tsx` não retorna
  nada; fechar o diálogo ou a aba perde todo o preenchido.
- Depende da etapa 090 (rascunho da cotação), que também não existe: o único `sessionStorage` de
  `CotacaoMultiCanal.tsx` é a flag `me-available` (`:595`), não um rascunho de formulário.

## UX-092 — Rascunho da importação

**Pedido:** arquivo e mapeamento de colunas preservados entre etapas e entre sessões. **Pronto
quando:** importação de 2.000 linhas não recomeça do zero.

**Veredito: NAO_IMPLEMENTADO**

- `src/pages/ImportacaoMassa.tsx:171-177` guarda todo o estado do fluxo (`history`, `isImporting`,
  `importProgress`, `currentStep`, `ultimaImportacao`) em `useState` puro.
- `grep -n "localStorage\|sessionStorage" src/pages/ImportacaoMassa.tsx` vazio — arquivo escolhido e
  mapeamento de colunas vivem só na memória do componente; recarregar a página (ou trocar de aba e
  voltar) começa do zero.

## UX-093 — Retomada explícita

**Pedido:** ao reabrir um fluxo com rascunho, oferecer "Continuar de onde parou" ou "Começar de
novo", nunca restaurar em silêncio. **Pronto quando:** usuário escolhe, não é surpreendido.

**Veredito: NAO_IMPLEMENTADO**

- `grep -rni "continuar de onde parou\|começar de novo" src` não encontra nada no projeto.
- Sem objeto: as etapas 090–092 (os três rascunhos que esta etapa retomaria) não existem, então não
  há nenhum estado salvo para oferecer retomada.

## UX-094 — Sair pede confirmação

**Pedido:** qualquer navegação para fora de um fluxo com dados pede confirmação, usando o mesmo
`useConfirm`. **Pronto quando:** nenhum fluxo abandonado por clique no menu.

**Veredito: NAO_IMPLEMENTADO**

- `grep -rn "useConfirm(" src` só acha a própria definição em
  `src/components/common/ConfirmProvider.tsx:186` e os re-exports (`ConfirmDialog.tsx:102`,
  `common/index.ts:34`) — nenhum chamador real em `CotacaoMultiCanal.tsx`, `ImportacaoMassa.tsx`,
  `PickupDialog.tsx` ou `PickupConference.tsx`.
- Pré-requisito ausente: `grep -n "ConfirmProvider" src/App.tsx` não retorna nada — o provedor
  continua fora da árvore do app (mesmo achado da auditoria da etapa 071).
- `src/hooks/common/useConfirmExit.ts:21-26` (etapa 075) só cobre `beforeunload`, não navegação
  interna — mesmo se os quatro fluxos chamassem o hook hoje, trocar de rota pelo menu não seria
  interceptado.

## UX-095 — Falha no meio do fluxo

**Pedido:** erro em uma etapa mantém as anteriores concluídas e oferece repetir só a que falhou.
**Pronto quando:** falha de rede não zera o progresso.

**Veredito: PARCIAL**

- `src/pages/CotacaoMultiCanal.tsx:391-407` (`handleNexusBlast`): o loop captura o erro por
  transportadora (`try/catch` dentro do `for`), empilha em `falhas` e segue para a próxima — as
  cotações que já deram certo (`succeeded++`) não são descartadas. Isso já atende "falha não zera o
  progresso".
- `src/pages/CotacaoMultiCanal.tsx:1052-1077`: o card de falhas só lista texto
  (`{f.transportadora} — {f.mensagem}`), sem nenhum botão de ação — `grep -n "blastFalhas"
CotacaoMultiCanal.tsx` confirma que o array só é lido para exibição, nunca reenviado.
- `src/pages/CotacaoMultiCanal.tsx:322-324` (`handleSearch`): `catch { toast.error(...) }` genérico
  cobre a busca inicial inteira, não por transportadora.
- **Falta:** botão "repetir" por linha de `blastFalhas` que chame `cotarOuRegistrar` só daquele
  item; tratar a busca inicial por item em vez de um `catch` só.

## UX-096 — Progresso de operação longa

**Pedido:** disparo multicanal e importação mostram progresso real por item, com contagem de
sucesso e falha, sem travar a tela. **Pronto quando:** operação de 50 itens é acompanhável.

**Veredito: PARCIAL**

- `src/pages/CotacaoMultiCanal.tsx:405-406` atualiza `setBlastProgress` a cada item dentro do loop;
  `:742-760` renderiza `<Progress value={blastProgress} />` com `{blastProgress}%` — a tela não
  trava (não há `await Promise.all` bloqueante) e a barra é real.
- `src/pages/ImportacaoMassa.tsx:264-265` atualiza `setImportProgress` por lote de 50;
  `:348-356` renderiza a barra com percentual — mesmo padrão.
- Em nenhum dos dois, porém, `successCount`/`errorCount` (ImportacaoMassa, `:246-247`) e
  `succeeded`/`falhas.length` (CotacaoMultiCanal, `:387-388`) são estado React: são `let` locais da
  função, só despejados em estado (`setBlastFalhas`, `setUltimaImportacao`) **depois** que o loop
  termina (`:409-412` e `:268-279`). Durante a operação, a UI mostra só a % — não "quantos sucesso,
  quantos falha" em tempo real.
- **Falta:** promover as contagens vivas a `useState` e renderizá-las ao lado da barra enquanto
  `isBlasting`/`isImporting` é `true`.

## UX-097 — Operação longa cancelável

**Pedido:** cancelar interrompe o que ainda não foi enviado e informa o que já saiu. **Pronto
quando:** usuário interrompe sem medo.

**Veredito: NAO_IMPLEMENTADO**

- `grep -n "AbortController\|cancel" src/pages/CotacaoMultiCanal.tsx src/pages/ImportacaoMassa.tsx`
  não encontra nenhum mecanismo de cancelamento nos dois arquivos.
- O único botão "Cancelar" do arquivo (`CotacaoMultiCanal.tsx:1126`) fica dentro do
  `Dialog open={manualDialog}` (registro manual de uma cotação) e só fecha esse diálogo — não tem
  relação com o loop do Nexus Blast.
- Nenhum botão é renderizado durante `isBlasting` (`:742-761`) ou `isImporting` (`:348-356`); os
  `for` dos dois fluxos (`CotacaoMultiCanal.tsx:391`, `ImportacaoMassa.tsx:252`) não checam
  nenhuma flag de cancelamento a cada iteração.

## UX-098 — Resultado ao concluir

**Pedido:** tela de conclusão com o que foi criado, link para o registro e próxima ação sugerida.
**Pronto quando:** fim do fluxo tem destino claro.

**Veredito: NAO_IMPLEMENTADO**

- `src/pages/ImportacaoMassa.tsx:294` (`setTimeout(() => setCurrentStep(0), 5000)`) volta o
  `Stepper` para a etapa 0 sozinho, sem link nem ação sugerida — é literalmente "voltar para a
  lista" (a mesma tela), não um destino novo.
- `grep -n "navigate(" src/pages/CotacaoMultiCanal.tsx src/pages/ImportacaoMassa.tsx` vazio — nenhum
  dos dois navega para o registro criado.
- `src/components/coletas/PickupDialog.tsx:189` chama só `onSuccess()` (fecha o diálogo e deixa o
  componente pai recarregar a lista) — sem tela de conclusão nem link para a coleta criada.

## UX-099 — Conclusão sem reenvio

**Pedido:** após concluir, navegar com `replace` e invalidar as queries afetadas. **Pronto quando:**
voltar não reenvia o formulário.

**Veredito: PARCIAL**

- A invalidação já existe: `src/pages/ImportacaoMassa.tsx:291`
  (`queryClient.invalidateQueries({ queryKey: [entity] })`) e, no hook de cotações,
  `src/hooks/logistics/useCotacoesMulticanal.tsx:116-170` (várias mutações chamam
  `invalidateQueries` em `onSuccess`).
- `grep -n "navigate(" src/pages/CotacaoMultiCanal.tsx src/pages/ImportacaoMassa.tsx` continua vazio
  e `PickupDialog.tsx:189-190` só chama `onSuccess()` + `onOpenChange(false)` — nenhum dos três
  fluxos navega para outra rota ao concluir, então não há `navigate(..., { replace: true })` em
  lugar nenhum hoje.
- **Falta:** como nenhum dos fluxos muda de rota ao terminar, a parte "sem reenvio" de voltar
  (histórico do navegador) nem chega a ser um risco atual — mas o pedido explícito da etapa
  (`navigate` com `replace`) continua sem existir.

## UX-100 — Conferência de coleta no celular

**Pedido:** `PickupConference` revisada para uso em pé, com alvos grandes e leitura de QR sem sair
do fluxo. **Pronto quando:** conferência feita no pátio sem travar.

**Veredito: PARCIAL**

- Alvos grandes já prontos: `src/components/coletas/PickupConference.tsx:203-213` (`Input` com
  `h-16` e `text-2xl`), `:221-233` (segundo `Input` igual), `:169-175` (botão `h-12` para pular
  scan) e `:266-284` (botões `h-14` de voltar/finalizar) — layout de uso em pé, confirmado.
  `playAction` dá feedback tátil/sonoro ao tocar no card de scan (`:131`).
- `:130-167` (bloco `step === "scan"`): `onScanUnavailable` só dispara um `toast` dizendo que a
  "extração automática via OCR" está indisponível e pula direto para `blind_entry` — não há
  `getUserMedia`, `<video>`, `canvas` ou qualquer biblioteca de QR nesse componente
  (`grep -n "getUserMedia\|QrCode\|jsQR\|BarcodeDetector" src/components/coletas/PickupConference.tsx`
  vazio).
- O PR `e7cd1b4` (#235, 2026-11-21) removeu de propósito um OCR **simulado** (`setTimeout` fabricando
  "98% de precisão") e trocou por este aviso honesto — não implementou leitura real, só parou de
  fingir que existia.
- **Achado adicional (não citado no levantamento original):** o app já tem um scanner de câmera
  funcional em outro lugar — `src/hooks/ui/useQRScanner.tsx` (usa `getUserMedia`,
  `enumerateDevices`, `<video>`/`<canvas>`) e `src/components/scanner/QRScannerModal.tsx`, ambos em
  uso em `GestaoBox.tsx`, `Envios.tsx` e outras 5 telas — mas nenhum dos dois é importado por
  `PickupConference.tsx` (`grep -n "useQRScanner\|QRScannerModal" src/components/coletas/PickupConference.tsx`
  vazio). A peça que falta já existe no repositório; falta só ligá-la a este fluxo.
- **Falta:** trocar o card de "Scan de Documento" por `useQRScanner`/`QRScannerModal` (câmera real),
  mantendo o fallback para entrada manual blindada quando a câmera não estiver disponível.

## Nota de método

- `git log --oneline --all --grep="rascunho.*coleta\|rascunho.*importa\|Continuar de onde parou\|useConfirm.*fluxo\|Nexus Blast.*cancel\|AbortController\|tela de conclusão" -i` não encontra
  nenhum commit implementando qualquer uma destas 10 etapas sob outro nome.
- `docs/qa/05-PROGRESSO.md` e `docs/pendencias/_ordem.md` têm números "091"–"100" só de planos e
  ondas diferentes (ex.: estabilização de callbacks de `useRealtime` em `Ranking`/`SLADashboard`,
  onda 2) — coincidência de numeração, não trabalho desta etapa do plano de UX de navegação; nenhum
  cita `UX-09[1-9]`/`UX-100` nem `PLANO_UX_NAVEGACAO_200_ETAPAS.md`.
- Nenhuma decisão de descarte (`DESCARTADO`) encontrada para nenhuma das 10 etapas; nenhuma delas é
  ação exclusiva do dono ou de terceiro, então nenhuma é `DEPENDE_DONO`.

## Confronto com o levantamento anterior

As **10 confirmam** o veredito já dado: UX-091 NAO_IMPLEMENTADO, UX-092 NAO_IMPLEMENTADO, UX-093
NAO_IMPLEMENTADO, UX-094 NAO_IMPLEMENTADO, UX-095 PARCIAL, UX-096 PARCIAL, UX-097 NAO_IMPLEMENTADO,
UX-098 NAO_IMPLEMENTADO, UX-099 PARCIAL, UX-100 PARCIAL. Nenhuma divergência de veredito; a única
adição é o achado do `useQRScanner`/`QRScannerModal` já existente e não aproveitado pela UX-100.
