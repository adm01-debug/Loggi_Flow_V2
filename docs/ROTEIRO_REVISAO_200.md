# Roteiro de revisão com operadores (etapa 200)

Etapa 200 do `PLANO_UX_NAVEGACAO_200_ETAPAS.md`: depois das fases 1 a 11, cinco
operadores reais usam o sistema nos três fluxos de maior retrabalho — **coleta**,
**cotação** e **ocorrência** — e cada travamento observado vira uma etapa da
próxima lista. Três dos cinco fazem a rodada no **celular**: é onde a operação
passa o dia.

> **Estado da execução:** roteiro escrito, **não executado**. Convocar os cinco
> operadores depende do dono (item "Só o dono pode fazer" do plano).

## Antes de começar

1. Confirmar que a instrumentação está no ar: Admin > Telemetria > aba
   **Navegacao** mostra os seis indicadores com eventos das últimas 24 horas.
2. Registrar uma **linha de base datada** pelo próprio painel (etapa 197) no
   começo da rodada, com uma observação do tipo `rodada de revisao 200`.
3. Cada operador usa a **própria conta** — os indicadores são separados por
   pessoa e o canal "Algo confuso?" grava o autor.
4. Perfis da rodada: dois de expedição, dois de atendimento e um de gestão.

## Preparação do dado

| Item                | Onde               | O que precisa existir                                        |
| ------------------- | ------------------ | ------------------------------------------------------------ |
| Coleta pendente     | `/coletas`         | uma coleta com `numero_coleta` e endereço completo           |
| Cotação pendente    | `/cotacoes`        | uma cotação em rascunho com CEP válido                       |
| Ocorrência aberta   | `/ocorrencias`     | uma ocorrência ligada a um envio em trânsito                 |
| Entrega com atraso  | `/entregas`        | uma entrega com previsão vencida                             |

## Fluxo 1 — Coleta (celular: operadores 1 e 2)

| #   | Passo                                            | Esperado                                                                 |
| --- | ------------------------------------------------ | ------------------------------------------------------------------------ |
| 1.1 | Abrir a tela inicial e tocar em Coletas          | Chega em `/coletas` em um toque, sem passar por menu escondido           |
| 1.2 | Localizar a coleta pendente pela busca           | O resultado aparece sem recarregar a tela inteira                        |
| 1.3 | Abrir a coleta e ler o endereço                  | Nada cortado; o Voltar leva de volta à lista no mesmo ponto              |
| 1.4 | Marcar a coleta como realizada                   | Confirmação mostra o que mudou antes de gravar                           |
| 1.5 | Errar um campo de propósito no formulário        | A mensagem aparece no campo, não só num aviso no rodapé                  |
| 1.6 | Se algo confundir, tocar em **Algo confuso?**    | O comentário vai para Admin > Telemetria > Navegacao                     |

## Fluxo 2 — Cotação (computador: operador 3; celular: operador 2)

| #   | Passo                                          | Esperado                                                              |
| --- | ---------------------------------------------- | --------------------------------------------------------------------- |
| 2.1 | Abrir `/cotacao-multicanal`                     | As transportadoras listadas estão claras e comparáveis lado a lado    |
| 2.2 | Trocar o filtro de serviço                      | O endereço da página reflete o filtro e o Voltar desfaz só o filtro   |
| 2.3 | Abrir uma cotação e voltar                      | Volta com filtro, busca e rolagem preservados                         |
| 2.4 | Enviar a cotação para aprovação                 | Aviso de sucesso e a cotação muda de estado na lista                  |
| 2.5 | Repetir 2.1 a 2.4 no celular                    | Botões alcançáveis com o polegar; nenhum cartão atrás da barra        |

## Fluxo 3 — Ocorrência (computador: operador 4; celular: operador 5)

| #   | Passo                                        | Esperado                                                             |
| --- | -------------------------------------------- | -------------------------------------------------------------------- |
| 3.1 | Abrir `/ocorrencias` e filtrar as abertas     | O filtro fica no endereço e sobrevive ao recarregar                  |
| 3.2 | Abrir a ocorrência de um envio                | Histórico da ocorrência visível sem sair da tela                     |
| 3.3 | Registrar tratativa e anexar comprovante      | O anexo mostra estado de envio e o operador sabe quando terminou     |
| 3.4 | Mudar o status da ocorrência                  | A mudança aparece na lista e no detalhe sem recarregar manualmente   |
| 3.5 | Abrir a mesma ocorrência em outro aparelho    | O estado mostra o mesmo que o primeiro operador viu                  |

## Como cada achado vira etapa

| Observação do operador                    | Indicador que confirma                       | Etapa que nasce           |
| ----------------------------------------- | -------------------------------------------- | ------------------------- |
| "me perdi", "não sei como voltei"         | uso do Voltar por tela, abandono por etapa   | navegação e Voltar        |
| "cliquei e nada aconteceu"                | repetição de clique no mesmo elemento        | feedback de ação          |
| "preenchi e deu erro no fim"              | erro de formulário por campo                 | validação por campo       |
| "abri e saí sem terminar"                 | abandono por etapa, tempo até a primeira ação | fluxo longo              |
| comentário do canal "Algo confuso?"       | texto com rota e rótulo da tela              | melhoria pontual da tela  |

Ao fim da rodada, comparar a semana da rodada com a semana anterior em
**Comparação por versão** no mesmo painel: o que melhorou e o que piorou vira a
próxima lista de etapas, ordenada por impacto no trabalho do operador.

## Registro da rodada

| Operador | Perfil     | Aparelho   | Fluxo     | Achados | Sev. | Etapa criada |
| -------- | ---------- | ---------- | --------- | ------- | ---- | ------------ |
| 1        | expedição  | celular    | coleta    |         |      |              |
| 2        | expedição  | celular    | coleta    |         |      |              |
| 3        | atendimento| computador | cotação   |         |      |              |
| 4        | atendimento| computador | ocorrência|         |      |              |
| 5        | gestão     | celular    | ocorrência|         |      |              |

Severidade: **A** trava a tarefa, **B** custa retrabalho, **C** irritação.
Achado de severidade A entra como primeira etapa da próxima lista.