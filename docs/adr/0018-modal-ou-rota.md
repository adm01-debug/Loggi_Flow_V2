# ADR 0018: quando a tela é modal e quando é rota

## Status

Accepted — 13/12/2026 (etapa 063 do `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md`)

## Context

O sistema tem hoje duas formas de abrir o mesmo registro: `Dialog` sobre a listagem e rota própria com o
identificador no endereço. As duas convivem sem critério escrito, então cada tela escolheu por conta própria:

- `/entregas/:id`, `/coletas/:id` e `/ocorrencias/:id` já existem como rota (`src/lib/routes.ts:123,126,127`),
  e o diálogo da mesma listagem continua abrindo por cima (`Coletas.tsx`, `Envios.tsx`, `Ocorrencias.tsx`).
- Do outro lado, painéis de trabalho longo ficaram em diálogo: `MEEtiquetasPanel.tsx:301` e
  `CotacaoMultiCanal.tsx:1926` abrem `DialogContent` com `max-w-4xl`, onde o operador passa minutos e não
  consegue mandar o link para um colega nem imprimir sem perder o contexto.

Sem a regra, a etapa 079 (painel de detalhe no lugar de modal grande) e a 068-070 (detalhe no endereço)
podem voltar atrás na próxima tela nova: nada impede um `Dialog` de 1200 px com formulário de dez campos.

## Decision

A escolha segue o **tempo e o compartilhamento**, não o tamanho do conteúdo:

- **Diálogo** para tarefa curta: confirmar, escolher, editar um campo, filtrar, aplicar uma ação em lote.
  Se cabe em uma decisão e o usuário volta para a lista em seguida, é diálogo.
- **Rota com o identificador no endereço** para tudo que (a) dura mais de um minuto de trabalho,
  (b) precisa ser compartilhado por link, (c) é impresso ou exportado, ou (d) tem mais de uma etapa.
  Detalhe de entrega, de coleta, de ocorrência, conferência de coleta e cotação multicanal são rota.
- **Diálogo nunca sobre diálogo** (etapa 078): confirmação dentro de rota é diálogo; diálogo dentro de
  diálogo vira rota ou vira conteúdo da própria página.
- **Estado do diálogo vive na URL** (`useDialogQueryParam`): abrir grava o parâmetro, fechar remove com
  `replace`, e o link colado reabre o mesmo diálogo (etapa 064).
- Na dúvida entre os dois, a resposta é **rota**: navegador com Voltar, link compartilhável e impressão
  funcionam de graça, e o custo de transformar rota em diálogo depois é maior que o contrário.

## Consequences

- `CotacaoMultiCanal` e o painel de etiquetas do Melhor Envio são candidatos a rota quando ganharem link
  externo; até lá continuam em diálogo com ciência de que não são compartilháveis.
- Toda tela nova que abrir registro decide explicitamente entre `useDialogQueryParam` e `routes.ts` — o
  registro de rotas (`src/lib/routes.ts`) é o lugar de declarar o pai do detalhe.
- A etapa 079 aplica a regra às listagens que ainda só têm diálogo grande: o painel de detalhe substitui o
  `Dialog` de `max-w-4xl`, não se soma a ele.
