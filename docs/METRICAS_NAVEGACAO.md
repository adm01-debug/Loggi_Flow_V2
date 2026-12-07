# Métricas de navegação — os seis indicadores (etapa 195)

Fonte única das consultas: `src/features/telemetria/indicadores.ts`
(`indicadoresDeNavegacao(dias)`), com `FLUXOS` listando os 8 fluxos e suas etapas.
Este documento explica o que cada número responde e como ler o resultado; o SQL
não é duplicado aqui, para não haver duas versões da mesma consulta.

## De onde vêm os dados

Tudo em `telemetry_logs`, categoria **`navegacao`** (JSONB `metadata`), gerado em
`src/lib/telemetriaNavegacao.ts`:

| Evento (`message`) | Quando é gravado | Campos em `metadata` |
| --- | --- | --- |
| `tela` | troca de página (`useNavigationHistory`) | `rota`, `rotulo` |
| `voltar` | antes de voltar, em qualquer um dos cinco controles | `rota`, `destino`, `origem` (`cabecalho`, `pagina`, `barra`, `gesto`, `atalho`) |
| `busca` | ao abrir um resultado da busca global | `termo`, `resultados`, `escolhido` |
| `menu` | clique em item de menu (barra lateral e barra inferior) | `rota`, `rotulo` |
| `acao` | clique em botão, link ou item de menu (`useTelemetriaAcoes`, no shell) | `elemento`, `texto`, `repetiu`, `rota` |
| `formulario` | envio com campo marcado `aria-invalid="true"` | `fluxo`, `campo` |

Nada disso bloqueia a interface: o envio é assíncrono e falha em silêncio.

## Os seis indicadores

| # | Indicador | Pergunta que responde | Como ler |
| --- | --- | --- | --- |
| 1 | `voltar_por_tela` | Em que telas as pessoas voltam mais, e por qual controle? | Muita volta em uma tela = a tela abriu no lugar errado, ou o conteúdo não era o esperado. Origem `gesto`/`barra` alta indica uso no celular |
| 2 | `abandono_por_etapa` | Onde cada fluxo perde a pessoa entre uma etapa e a seguinte? | `abandono_pct` por etapa. Percentual alto na primeira etapa é entrada confusa; na última, é conclusão difícil |
| 3 | `tempo_primeira_acao` | Quanto tempo se gasta só olhando antes de agir? | Media e mediana acima de ~30s na mesma tela = falta de ação óbvia (botão escondido, texto demais) |
| 4 | `repeticao_de_clique` | Onde a pessoa clica de novo porque o primeiro clique não respondeu? | Repetição = ausência de retorno visual ou clique que não faz nada |
| 5 | `erro_por_campo` | Quais campos barram a conclusão dos formulários? | Campo no topo com muitos erros = rótulo ou máscara ruim, não falta de treinamento |
| 6 | `conclusao_por_fluxo` | De quem entra no fluxo, quantos chegam ao fim? | `concluiram / entraram`. Queda entre semanas é regressão de fluxo |

## Janela e leitura semanal

Todas as consultas recebem `dias` (padrão **7**). Para comparar semanas, rode duas
vezes com janelas que não se sobrepõem — é o que a etapa 198 usa para medir o efeito
de cada fase entregue.

## Limites conhecidos (honestos)

- `tempo_primeira_acao` considera ação qualquer clique em botão/link na mesma tela;
  rolagem e digitação não contam.
- `conclusao_por_fluxo` usa a **última tela** do fluxo como conclusão, e não um evento
  de "concluído". Se um fluxo terminar sem trocar de tela (modal fechado), a conclusão
  não aparece. O refinamento é gravar um evento `conclusao` no ponto de sucesso.
- `formulario` só vê campos que o formulário marca com `aria-invalid` — o padrão dos
  formulários do app (react-hook-form + zod). Validação que não marca o campo fica fora.
- Nenhuma consulta foi executada contra o banco nesta entrega (`NÃO VERIFICADO`):
  dependem de dados reais das etapas 194/195. A estrutura é validada por teste
  (`indicadores.test.ts`), não o resultado.
