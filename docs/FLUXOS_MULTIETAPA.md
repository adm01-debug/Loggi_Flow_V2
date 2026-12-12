# Inventario dos fluxos de mais de uma etapa (etapa 085 do plano de UX)

Mapa dos fluxos que o operador atravessa em mais de uma tela ou bloco, com onde o
estado mora hoje e o que falta para todos usarem o mesmo componente de etapas.
Levantado lendo o codigo, nao o plano: cada linha aponta arquivo e linha.

| Fluxo                       | Etapas                                                                                                                                                      | Estado hoje                                       | Saida                                                   | Rascunho                                     |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------- |
| Cotacao multicanal          | 4 - Mapear trecho, Nexus Blast, Consolidar respostas, Decisao (`CotacaoMultiCanal.tsx:1136-1143`); `currentStep` e derivado das cotacoes recebidas (`:934`) | 9 `useState` soltos no arquivo                    | Cotacao registrada + cartao de conclusao (`:1208-1270`) | Sim, `useRascunhoFluxo` (`:192`)             |
| Importacao em massa         | 4 - Selecao, Upload, Processamento, Finalizado (`ImportacaoMassa.tsx:273-278`); `currentStep` em `useState` (`:206`)                                        | `useState` local                                  | Registros gravados + resultado por linha                | Sim, no `CSVImporter`/`ExcelImporter`        |
| Coleta                      | 1 tela com 3 blocos - fornecedor, transportadora, destino (`PickupDialog.tsx`)                                                                              | Formulario unico (`react-hook-form`)              | Coleta criada ou atualizada                             | Sim, `RascunhoColeta` (`:60-77`)             |
| Conferencia de coleta       | 2 - leitura de etiquetas e entrada manual (`PickupConference.tsx:42`)                                                                                       | `useState<"scan" \| "blind_entry">`               | Quantidade recebida confirmada                          | Nao (fluxo curto, em pe)                     |
| Onboarding                  | 6 - perfil, cliente, transportadora, envio, visao, notificacoes (`useOnboarding.tsx:44-97`)                                                                 | `current_step` no banco + chave local por usuario | Tour concluido e XP                                     | Sim, retomavel (`:176`, `:285-305`)          |
| MFA                         | 2 - inicio e verificacao (`MFAEnroll.tsx:34`)                                                                                                               | estado interno do componente                      | Segundo fator ativo                                     | Nao (abandonar e seguro, aviso de saida)     |
| Aprovacao de reset de senha | 2 - solicitacao e decisao (`AprovacaoResetSenha.tsx:62-65`)                                                                                                 | `useState` do passo                               | Reset aprovado ou negado                                | Nao (decisao curta)                          |
| Conciliacao                 | 1 dialogo - periodo e conta (`conciliacao/ConciliacaoDialogs.tsx:26-66`)                                                                                    | `useState` do formulario no pai                   | Conciliacao criada, itens conferidos depois             | Status `rascunho` existe no dado (etapa 105) |

## O que ja esta padronizado

- `StepProgress` (`src/components/common/StepProgress.tsx:127`) e o componente unico de etapas:
  numeracao, etapa atual, etapas concluidas, clique para voltar (`onStepClick`, so etapas ja vistas)
  e, desde esta rodada, o resumo visivel **"Etapa X de Y"**.
- Usado por `CotacaoMultiCanal`, `AprovacaoResetSenha`, `ImportacaoMassa` (que largou o
  `src/components/ui/stepper.tsx`, agora removido por ser um segundo componente para a mesma tarefa) e
  `MFAEnroll` (duas telas com "Etapa X de 2" desde o inicio, `MFAEnroll.tsx:26-34`).
- Os quatro fluxos restantes **nao tem etapas sequenciais** e por isso nao recebem a barra — o progresso
  que eles mostram e outro, e forcariam UI falsa:
  - `PickupDialog`: uma tela com tres blocos do mesmo formulario (`react-hook-form`), nada a avancar.
  - `ConciliacaoDialogs`: cada dialogo e uma acao isolada, nao uma sequencia.
  - `PickupConference`: as duas opcoes sao **modos de conferir** (scan x entrada manual), nao etapas;
    o progresso real (`N de M volumes lidos`) ja aparece no cabecalho da conferencia.
  - `OnboardingWizard`: assistente proprio de tres telas que ja mostra **"N de M objetivos"**
    (`OnboardingWizard.tsx:291`) e XP; uma segunda barra de etapas duplicaria o indicador.

## O que falta (etapas 088-089)

1. `CotacaoMultiCanal` tem 9 `useState` soltos; voltar uma etapa preserva o que foi digitado porque
   nada e desmontado, mas o estado nao e unico (etapa 089).
2. Validacao por etapa (088) so existe onde o `react-hook-form` valida o bloco atual
   (`PickupDialog`); na cotacao o erro aparece no toast ao final.
