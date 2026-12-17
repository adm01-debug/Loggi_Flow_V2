# Roteiro de teste em aparelho real

Etapa 167 do `PLANO_UX_NAVEGACAO_200_ETAPAS.md`. Cobre os cinco fluxos de campo
em **celular** e **tablet**, nas duas famílias (iOS e Android).

> **Estado da execução:** roteiro escrito, **não executado**. Não existe aparelho
> físico nesta sessão; a execução precisa de alguém com o aparelho na mão. Cada
> linha da tabela de achados vira uma etapa de correção no plano.

## Antes de começar

1. Abrir o app no aparelho **pela URL de produção** (não pela rede local), para
   testar também o PWA e o certificado.
2. Confirmar que o navegador é Chrome no Android e Safari no iOS — são os que a
   operação usa. Registrar versão do sistema no campo "aparelho".
3. Conceder permissão de câmera quando a leitura de QR pedir.
4. Para tablet: repetir em orientação **retrato e paisagem** (o manifesto libera
   rotação desde a etapa 156).

## Preparação do dado

| Item            | Onde                  | O que precisa existir                                  |
| --------------- | --------------------- | ------------------------------------------------------ |
| Coleta pendente | `/coletas`            | uma coleta com `numero_coleta` e `codigo_rastreamento` |
| Envio alocado   | `/envios`             | um envio pendente para conferência de box              |
| Ocorrência      | `/ocorrencias`        | uma ocorrência aberta ligada a um envio                |
| Etiqueta com QR | `/envios` → Etiquetas | QR impresso ou na tela de outro aparelho               |
| Cotação         | `/cotacao-frete`      | CEP de origem e destino válidos                        |

## Fluxo 1 — Coleta

| #   | Passo                                                  | Esperado                                                                          |
| --- | ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| 1.1 | Abrir `/coletas`                                       | Cartões legíveis, nada cortado; barra inferior visível e nenhum cartão atrás dela |
| 1.2 | Tocar no botão de câmera da busca e ler o QR da coleta | A ficha da coleta abre **por cima da lista**, sem trocar de rota                  |
| 1.3 | Fechar a ficha                                         | A lista continua no mesmo lugar                                                   |
| 1.4 | Puxar a lista para baixo a partir do topo              | Indicador aparece, a lista recarrega e mostra "Atualizando…"                      |
| 1.5 | Deslizar da borda esquerda                             | Menu lateral abre; tocar fora fecha                                               |
| 1.6 | Rolar a lista para baixo                               | O botão de ações rápidas some; ao subir, volta                                    |
| 1.7 | Abrir o formulário de nova coleta                      | Rodapé do formulário acima da barra; botões ocupam a largura toda                 |

## Fluxo 2 — Conferência (box)

| #   | Passo                                                | Esperado                                                 |
| --- | ---------------------------------------------------- | -------------------------------------------------------- |
| 2.1 | Abrir `/gestao-box`                                  | Grade de boxes sem rolagem lateral                       |
| 2.2 | Tocar na câmera e ler o QR/código de barras do envio | O envio entra no box livre na hora, com aviso de sucesso |
| 2.3 | Repetir com um código já alocado                     | Aviso de "não encontrada ou já alocada", sem mudar nada  |
| 2.4 | Tocar num box ocupado                                | Detalhe abre e fecha sem perder a seleção                |

## Fluxo 3 — Rastreio

| #   | Passo                                 | Esperado                                                                                          |
| --- | ------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 3.1 | Abrir `/central-rastreamento`         | Lista em cartões; filtros por status legíveis                                                     |
| 3.2 | Ler um QR pelo botão ao lado da busca | O termo de busca recebe o código e a lista filtra, sem sair da tela                               |
| 3.3 | Abrir o mapa do rastreio              | Mapa responde a pinça e arrasto de **dois dedos**; arrastar com um dedo rola a página, não o mapa |
| 3.4 | Abrir `/rastreamento-motorista`       | Mapa ocupa a largura, sem corte, e o gesto de voltar do sistema funciona fora do mapa             |

## Fluxo 4 — Ocorrência

| #   | Passo                                       | Esperado                                                                               |
| --- | ------------------------------------------- | -------------------------------------------------------------------------------------- |
| 4.1 | Abrir `/ocorrencias`                        | Lista em cartões, status legíveis                                                      |
| 4.2 | Ler um QR pelo botão da busca               | Busca recebe o código                                                                  |
| 4.3 | Abrir uma ocorrência e salvar uma alteração | Botão de salvar ao alcance do polegar; erro de campo leva o foco ao campo com problema |
| 4.4 | Voltar pelo gesto do sistema                | Volta para a lista, não para fora do app                                               |

## Fluxo 5 — Cotação

| #   | Passo                                          | Esperado                                              |
| --- | ---------------------------------------------- | ----------------------------------------------------- |
| 5.1 | Abrir `/cotacao-frete`                         | Formulário cabe na tela, sem rolagem lateral          |
| 5.2 | Preencher e enviar com campo obrigatório vazio | A tela rola até o primeiro campo inválido e o destaca |
| 5.3 | Concluir a cotação                             | Resultado aparece sem perder o formulário preenchido  |
| 5.4 | Girar o aparelho durante o preenchimento       | O conteúdo continua legível nas duas orientações      |

## Tablet (769–1024px)

| #   | Passo                                 | Esperado                                                              |
| --- | ------------------------------------- | --------------------------------------------------------------------- |
| T.1 | Abrir `/coletas` em retrato           | Menu lateral em **modo ícone**; tabela sem as colunas de prioridade 2 |
| T.2 | Girar para paisagem                   | Continua utilizável, sem rolagem lateral                              |
| T.3 | Tocar na seta do menu (só no desktop) | No tablet a seta não aparece — o modo ícone é o padrão                |
| T.4 | Repetir 1.2, 2.2, 3.2                 | Leitura de QR funciona igual ao celular                               |

## Registro de achados

Preencher uma linha por problema; "fluxo" é o número acima.

| Data | Aparelho (modelo, sistema, navegador) | Fluxo | Passo | O que aconteceu | Gravidade (bloqueia / atrapalha / cosmético) | Etapa aberta |
| ---- | ------------------------------------- | ----- | ----- | --------------- | -------------------------------------------- | ------------ |
|      |                                       |       |       |                 |                                              |              |

## Critério de aceite

- Nenhum achado "bloqueia" em aberto nos cinco fluxos.
- Nenhuma rolagem lateral em nenhuma tela dos cinco fluxos, nas duas orientações.
- Leitura de QR funcionando em pelo menos um aparelho de cada família.
