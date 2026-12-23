# Inventario dos fluxos de mais de uma etapa (etapa 085 do plano de UX)

Mapa dos fluxos que o operador atravessa em mais de uma tela ou bloco, com onde o
estado mora hoje e o que falta para todos usarem o mesmo componente de etapas.
Levantado lendo o codigo, nao o plano: cada linha aponta arquivo e linha.

| Fluxo | Etapas | Estado hoje | Saida | Rascunho |
| --- | --- | --- | --- | --- |
| Cotacao multicanal | 4 - Mapear trecho, Nexus Blast, Consolidar respostas, Decisao (`CotacaoMultiCanal.tsx:1136-1143`); `currentStep` e derivado das cotacoes recebidas (`:934`) | 9 `useState` soltos no arquivo | Cotacao registrada + cartao de conclusao (`:1208-1270`) | Sim, `useRascunhoFluxo` (`:192`) |
| Importacao em massa | 4 - Selecao, Upload, Processamento, Finalizado (`ImportacaoMassa.tsx:273-278`); `currentStep` em `useState` (`:206`) | `useState` local | Registros gravados + resultado por linha | Sim, no `CSVImporter`/`ExcelImporter` |
| Coleta | 1 tela com 3 blocos - fornecedor, transportadora, destino (`PickupDialog.tsx`) | Formulario unico (`react-hook-form`) | Coleta criada ou atualizada | Sim, `RascunhoColeta` (`:60-77`) |
| Conferencia de coleta | 2 - leitura de etiquetas e entrada manual (`PickupConference.tsx:42`) | `useState<"scan" \| "blind_entry">` | Quantidade recebida confirmada | Nao (fluxo curto, em pe) |
| Onboarding | 6 - perfil, cliente, transportadora, envio, visao, notificacoes (`useOnboarding.tsx:44-97`) | `current_step` no banco + chave local por usuario | Tour concluido e XP | Sim, retomavel (`:176`, `:285-305`) |
| MFA | 2 - inicio e verificacao (`etapasMfa.ts`, desenhadas em `TwoFactorSetup.tsx` e `ConfigurarMfaDialog.tsx`) | estado interno do componente | Segundo fator ativo | Nao (abandonar e seguro, aviso de saida) |
| Aprovacao de reset de senha | 2 - solicitacao e decisao (`AprovacaoResetSenha.tsx:62-65`) | `useState` do passo | Reset aprovado ou negado | Nao (decisao curta) |
| Conciliacao | 1 dialogo - periodo e conta (`conciliacao/ConciliacaoDialogs.tsx:26-66`) | `useState` do formulario no pai | Conciliacao criada, itens conferidos depois | Status `rascunho` existe no dado (etapa 105) |

## O que ja esta padronizado

- `StepProgress` (`src/components/common/StepProgress.tsx:127`) e o componente unico de etapas:
  numeracao, etapa atual, etapas concluidas, clique para voltar (`onStepClick`, so etapas ja vistas)
  e, desde esta rodada, o resumo visivel **"Etapa X de Y"**.
- Usado por `CotacaoMultiCanal`, `AprovacaoResetSenha` e `ImportacaoMassa` (que largou o
  `src/components/ui/stepper.tsx`, agora removido por ser um segundo componente para a mesma tarefa).

## Etapas 086-089 — fechadas em 2026-12-13

- 086/087: `StepProgress` e o componente unico (numeracao, etapa atual, concluidas, clique de volta
  so em etapa ja vista e o resumo "Etapa X de Y"), usado por `CotacaoMultiCanal`, `AprovacaoResetSenha`,
  `ImportacaoMassa` e `PickupConference` (`ConferenciaEtapas.tsx`). O `ui/stepper.tsx` que duplicava isso
  saiu do codigo.
- 088: `CotacaoSearchForm` valida a etapa "Mapear trecho" no proprio campo (UF de origem e destino com
  `role="alert"`, `aria-invalid` e foco no primeiro erro); a busca so dispara com o trecho completo.
- 089: os 12 `useState` do trecho em `CotacaoMultiCanal` viraram um estado de fluxo unico (`trecho`),
  com setters nomeados; o rascunho da 090 serializa esse mesmo objeto e a retomada e uma escrita so.

O que ainda nao tem etapa desenhada: `ConciliacaoDialogs` e um dialogo unico (nao ha passo a numerar) e
`AprovacaoResetSenha` ja usava `StepProgress`; o 2FA passou a usar em 2026-12-18, no fluxo que esta em tela (`TwoFactorSetup` + `ConfigurarMfaDialog`) — antes as etapas so existiam no `MFAEnroll`, que nunca foi montado.
