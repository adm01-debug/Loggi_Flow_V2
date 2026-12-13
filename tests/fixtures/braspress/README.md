# Fixtures de homologacao da Braspress (etapa 038)

Respostas gravadas em arquivo para o CI rodar sem rede. O consumidor e
`tests/contracts/braspress-fixtures-homologacao.spec.ts`: o adaptador
`braspressAdapter` e executado com `fetch` stubado devolvendo estes JSONs, e o
envelope normalizado e conferido.

| Arquivo | Caso do plano | O que prova |
| --- | --- | --- |
| `cotacao.json` | cotacao | `prazo` e `valor` chegam intactos ao envelope |
| `rastreio-nf-sem-frete.json` | NF sem frete | timeline e fase sao lidas sem depender de valor de frete |
| `rastreio-nf-entregue.json` | NF entregue | fase atual `entregue` e eventos em ordem cronologica |
| `erro-credencial.json` | erro | 401 vira `credencial_recusada` com mensagem em portugues |

## Procedencia — leia antes de confiar

Os formatos seguem o que a analise da API oficial descreve (`statusCode`,
`message`, `dateTime`, `errorList` para erro; `conhecimentos[]` com `timeline`,
`statusEntrega`, `dataOcorrencia`, `ultimaOcorrencia` para rastreio) e os campos
que o codigo consome hoje. **Nao sao capturas de producao**: a credencial nova
da Braspress (etapa 001) ainda nao existe, entao nenhuma chamada real foi feita.

Quando a credencial chegar, substituir o CONTEUDO destes arquivos por uma
resposta real e rodar o spec: o formato nao pode mudar sem o teste quebrar, e
uma resposta real que nao case aqui e achado de contrato, nao bug do teste.