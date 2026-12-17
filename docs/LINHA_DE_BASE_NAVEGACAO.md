# Linha de base de navegacao

Registro datado dos numeros de navegacao **antes** de cada mudanca de fase. Sem um
retrato guardado, qualquer afirmacao de melhoria depois de uma entrega e opiniao.

## Como registrar

`AdminTelemetria` → aba **Navegacao** → bloco **Linha de base**:

1. escolha a etapa (194 a 200) a que o retrato pertence;
2. opcional: escreva uma observacao curta ("antes do breadcrumb no celular");
3. **Registrar linha de base**.

O painel grava um evento `marco` em `telemetry_logs`, categoria `navegacao`
(`metadata.tipo = 'linha_de_base'`), com o resumo da semana no momento do clique e a
data. Os marcos aparecem no proprio bloco, do mais recente para o mais antigo.

O resumo guardado tem: pessoas, telas distintas, eventos de celular e de computador,
uso do Voltar, cliques repetidos, erros de campo e quantos dos 8 fluxos tiveram
entrada na semana (`resumirLinhaDeBase`, em `src/features/telemetria/marcos.ts`).

## Quando registrar

- **Antes** de aplicar qualquer mudanca de interface de uma fase (etapa 197 do plano).
- Depois que a instrumentacao (etapa 194) tiver rodado pelo menos uma semana — antes
  disso o retrato sai quase vazio, porque os eventos so passaram a existir agora.

## Numeros de referencia

`NÃO VERIFICADO`: nenhuma linha de base real foi registrada ainda. A instrumentacao
de navegacao entrou em producao nas etapas 194-196, e a primeira semana completa de
dados ainda nao existe. Quando existir, o retrato sai do proprio painel e este
documento passa a citar a data e os numeros.

## Limites

- O resumo usa somente os indicadores **da semana atual** no momento do clique; nao
  recalcula o passado.
- Os totais de Voltar, repeticao e erro somam apenas as **cinco primeiras linhas** de
  cada tabela do painel (o limite padrao de `calcularIndicadores`), nao o universo
  completo. Para o numero absoluto, use as consultas SQL de `indicadores.ts`.
- Marcos ficam na mesma tabela de telemetria e seguem a retencao dela (a limpeza do
  painel apaga o que passa de 7 dias). Para linha de base de longo prazo, copie os
  numeros para este documento.
