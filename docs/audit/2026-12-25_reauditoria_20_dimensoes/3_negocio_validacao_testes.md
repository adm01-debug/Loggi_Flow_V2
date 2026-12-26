# Parte 3. Lógica de negócio, validação e testes

Reauditoria de 25/12/2026, `main` em `e7c8a510`. Resumo, scorecard e roadmap em [README.md](README.md).

Marcação: **PROVADO** foi reproduzido em simulação local com as funções do repositório; o restante foi lido no código, com o banco consultado onde indicado.

---

## 11. Lógica de negócio: 4,0 (peso ×1, era 3,5)

**Por que essa nota.** Subiu por correções reais: a seleção de transportadora na edge calcula preço de verdade, o OTIF do dashboard deixou de ser inventado (conferido no banco: filtra excluídos e devolve 0 sem base), a loja debita moedas de quem está logado e transportadora não homologada fica fora da cotação. Não sobe mais porque a home ainda mostra economia que ninguém calculou, a cotação real da "seleção com IA" não tem como funcionar e os parâmetros de negócio configuráveis não são lidos por ninguém.

**Achados**

- **ALTA. A home mostra economia inventada como descoberta da IA.** `useLogisticsIntelligence.tsx:54-72` adiciona sempre, sem condição e sem dado, "economia de 12% via consolidação de carga para Curitiba/PR" e "variação de 45% nos preços para a região Nordeste". Aparece com 0 entregas no banco. "Economia do Mês" é 5% fixo do gasto (`FavoriteMetricsBar.tsx:161`), "Precision: 98.4%" é texto fixo (`SmartCarrierSelector.tsx:144`) e a "Eficiência de Rede" lê uma coluna que nenhuma rotina grava.
- **ALTA. A Rodonaves está sem credencial em produção.** Conferido em 25/12: a sincronização de rastreio, de hora em hora, respondeu 503 `RTE_NOT_CONFIGURED` nas 6 últimas execuções. O código devolve isso quando `RODONAVES_USERNAME` ou `RODONAVES_PASSWORD` falta ou tem valor de exemplo (`rodonaves-api/index.ts:528-536`). O login é o mesmo para todos os serviços da transportadora, então cotação e coleta também devem falhar (deduzido do código, não testado).
- **ALTA. Uma transportadora com credencial faz as mais baratas sumirem.** A edge manda só CEP de destino, peso e valor (`smart-carrier-selection/index.ts:288-293`), insuficiente para as APIs; com uma falha, `mesclarFontes` mantém só a tabela de quem falhou (`motorMulticanal.ts:375-392`). **PROVADO**: com A, B e C na tabela e falha em A, sobra A.
- **ALTA. "Parâmetros de Negócio" não muda nada.** `ParametrosDeNegocio.tsx:159-168` diz "Valores que o negócio decide e o sistema obedece", e só a própria tela lê a tabela. A meta de OTIF está fixa em 95 (`DashboardExecutivo.tsx:373`).
- **ALTA. Entrega "finalizada" some do painel OTIF.** `PainelOTIF.tsx:120-124` só conta `entregue`, e o tempo médio divide pela base errada (`:134-156`).
- **ALTA (nº 62, aberto). Previsão de entrega gravada às 21h do dia anterior** (`Envios.tsx:583,1066`): a coluna é data com hora no banco. Entrega feita no dia previsto conta como atrasada.
- **ALTA (nº 18 e 63). As 7 regras ativas continuam sem disparar.** Conferido no banco: seguem com `equal` e `not_equal`, fora do vocabulário do motor.
- **PARCIAL (nº 61).** No front, `useFreightQuotation.tsx:136-141` ainda divide os pesos por 100 e o preço quase não conta na escolha.
- **PIOROU. Quatro tolerâncias de divergência**: R$ 0,01, 2%, R$ 1,00 e R$ 0,01, conforme a tela. OTIF calculado em mais de cinco lugares.
- **PARCIAL (nº 17).** A conciliação não compara transportadora e, na segunda tela, casa pelos 5 primeiros caracteres do nome (`ConciliacaoAutomatica.tsx:166-191`).
- **MÉDIA.** Quatro botões "Avisar cliente" que a edge recusa sempre (`AvisarClienteWhatsApp.tsx:39-109`); cada clique em "Calcular" registra uma decisão que ninguém tomou (`smart-carrier-selection/index.ts:418-431`); "Carregar modelo" avisa sucesso e não preenche; regra no servidor avisa a cada edição, não a cada mudança; falha de consulta vira zero em `useExecutiveMetrics.tsx`; período da conciliação perde o último dia.
- **ABERTO.** XP por coleta e entrega: os gatilhos foram removidos em 31/08 e nada substituiu.

**Checklist.** ✔ transição de status no UPDATE, homologação, projeção de custo com base mínima · parcial: preço na escolha, regras configuradas · ✘ transição no INSERT, fórmula única, conciliação, tolerância única, OTIF único, indicador só com dado medido, datas em São Paulo, parâmetros que valem, botões com efeito.

**Gaps para 10/10.** Nenhum número sem origem em dado; um módulo de cotação e um de OTIF; conciliação por CT-e ou NF + transportadora; parâmetros e regras com leitor; previsão tratada como dia, de ponta a ponta.

**Ações corretivas**

1. `[CRÍTICA] [NEGÓCIO] — Tirar os números inventados`
   - Impacto: Alto · Esforço: Baixo · Tipo: Código · Arquivos: `useLogisticsIntelligence.tsx`, `FavoriteMetricsBar.tsx`, `IntelligentLogisticsWidget.tsx`, `SmartCarrierSelector.tsx`, `useFreightIntelligence.tsx`
   - Descrição técnica: apagar `opt-3` e `opt-4` ou gerá-los de dado; mostrar "sem histórico"; rotular 25% e 30% como premissa.
   - Critério de aceite: com base vazia, a home não mostra percentual nem economia, com teste.
2. `[ALTA] [NEGÓCIO] — Credencial da Rodonaves em produção`
   - Impacto: Alto · Esforço: Baixo · Tipo: Config (o dono fornece o acesso) · Arquivos: secrets das edges
   - Descrição técnica: gravar `RODONAVES_USERNAME` e `RODONAVES_PASSWORD` como secret e listar as demais integrações ainda com valor de exemplo.
   - Critério de aceite: `net._http_response` sem 503 por 24 h e uma cotação real com resposta.
3. `[ALTA] [NEGÓCIO] — Seleção com cotação real`
   - Impacto: Alto · Esforço: Médio · Tipo: Código · Arquivos: `_shared/motorMulticanal.ts`, `smart-carrier-selection/index.ts`, `useQuotationFlow.tsx`
   - Descrição técnica: manter a tabela de quem respondeu e de quem não respondeu; mandar os campos que cada API exige ou não chamá-la; gravar decisão só quando alguém escolhe.
   - Critério de aceite: falha de A mantém B e C; calcular não cria linha em `freight_decisions`.
4. `[ALTA] [NEGÓCIO] — Uma cotação, um OTIF, uma tolerância`
   - Impacto: Alto · Esforço: Médio · Tipo: Código/Migration · Arquivos: `useFreightQuotation.tsx`, `custoTabela.ts`, `PainelOTIF.tsx`, `DashboardExecutivo.tsx`
   - Descrição técnica: módulos compartilhados; de imediato, aceitar `finalizado` em `PainelOTIF.tsx:121`; tolerância lida do parâmetro.
   - Critério de aceite: três telas mostram o mesmo percentual no mesmo período.
5. `[ALTA] [NEGÓCIO] — Previsão no fuso de São Paulo`
   - Impacto: Alto · Esforço: Médio · Tipo: Código/Migration · Arquivos: `Envios.tsx`, `ImportacaoMassa.tsx`, comparações de prazo
   - Descrição técnica: tratar como `date`, comparando dia com dia.
   - Critério de aceite: entrega às 10h no dia previsto conta no prazo.
6. `[ALTA] [NEGÓCIO] — Ligar parâmetros e regras`
   - Impacto: Alto · Esforço: Médio · Tipo: Migration/Código · Arquivos: `business_rules`, `business_rules_config`, `useRuleTriggers.ts`
   - Descrição técnica: converter o vocabulário das 7 regras, com CHECK; comparar antes e depois; ler os parâmetros no ponto de uso.
   - Critério de aceite: mudar a meta na tela muda o painel; regra avisa uma vez por mudança.
7. `[MÉDIA] [NEGÓCIO] — Conciliação que compara transportadora`
   - Impacto: Alto · Esforço: Médio · Tipo: Código · Arquivos: módulo único para as duas telas, junto com a RPC da dimensão 6
   - Descrição técnica: casar por CT-e ou NF + transportadora; sem candidato único, fica pendente.
   - Critério de aceite: mesmo valor de outra transportadora não casa.

---

## 19. Validação: 5,0 (peso ×2, era 4,0)

**Por que essa nota.** Os formulários que não validavam nada agora usam os schemas zod, planilhas têm assinatura conferida e várias edges validam tamanho, formato e UUID. Não sobe mais porque a importação em massa não aceita o próprio modelo que oferece e o erro de milhar brasileiro existe em pelo menos seis pontos.

**Achados**

- **ALTA. O modelo de importação em massa nunca importa.** **PROVADO.** O modelo sai com os rótulos ("Endereço", "NF"), `csvImporter.ts:74-80`, e a leitura exige o nome da coluna (`endereco_entrega`), `ImportacaoMassa.tsx:37-151`. O exemplo "Rua A, 123" sai sem aspas. Vale para entregas, coletas, clientes e fornecedores. É o primeiro passo do uso real do sistema, que hoje tem 0 cliente cadastrado.
- **ALTA (nº 67, reaberto em outros pontos). "1.500" vira R$ 1,50.** Valor da fatura (`FaturasTransportadora.tsx:324-326`), planilha de fatura (`planilhaImport.ts:10-22`), frete real (`useApurarFreteFinal.ts:65-79`), custo da coleta (`PickupDetailsDialog.tsx:208`), importação em massa (`ImportacaoMassa.tsx:44`). O leitor certo, `parseLocaleNumber`, existe e não é usado nesses pontos.
- **ALTA. CSV da tabela de frete com vírgula decimal grava preço errado em silêncio.** `FreightTableManager.tsx:259`: "3,20" vira preço 3 e prazo 20. O arquivo exportado pela própria tela não pode ser reimportado.
- **MÉDIA.** Três telas de anexo confiam no tipo declarado pelo navegador (`PickupReceiptUpload.tsx:37-52`, `NfAnexoUpload.tsx:31-46`, `DeliveryReceiptUpload.tsx:88-107`); o limite do bucket, conferido no banco, segura tamanho e tipo.
- **MÉDIA.** Cotação aceita peso e valor negativos (`QuotationForm.tsx:96-107`); importação aceita negativo e CNPJ inválido.
- **ABERTO.** Nenhum `.max()` em texto nos schemas do front; `tabelas_frete` e `business_rules` sem CHECK (conferido no banco); planilha sem limite de linhas.

**Checklist.** ✔ formulários com schema, erro por campo, `Number.isFinite` nas edges, testes dos validadores · parcial: CNPJ e CPF, assinatura de arquivo, corpo das edges (7 com contrato), edição validada como a criação · ✘ limite de texto, um só leitor de dinheiro, modelo de importação, CHECK de faixa.

**Gaps para 10/10.** `parseLocaleNumber` como único leitor, com regra de lint; modelo testado de ponta a ponta; limites em schema, edge e banco; um só componente de anexo; contrato em toda edge que lê corpo.

**Ações corretivas**

1. `[CRÍTICA] [VALIDAÇÃO] — Consertar a importação em massa`
   - Impacto: Alto · Esforço: Baixo · Tipo: Código · Arquivos: `csvImporter.ts`, `excelImporter.ts`, `ImportacaoMassa.tsx`
   - Descrição técnica: traduzir rótulo para chave sem acento e caixa, aspas no modelo, detectar `;` e `,`, validar CNPJ e recusar negativo.
   - Critério de aceite: o modelo baixado e enviado sem edição importa nas 4 entidades, em CSV e Excel.
2. `[CRÍTICA] [VALIDAÇÃO] — Um só leitor de dinheiro`
   - Impacto: Alto · Esforço: Baixo · Tipo: Código · Arquivos: os 5 citados, `logisticaReversaForm.ts:57`, `alertaCustoValidacao.ts:75`
   - Descrição técnica: trocar por `parseLocaleNumber` e barrar `replace(",", ".")` no lint.
   - Critério de aceite: "1.500" dá 1500 e "1.234,56" dá 1234,56 em todas; valor ilegível bloqueia a gravação.
3. `[ALTA] [VALIDAÇÃO] — Tabela de frete validada`
   - Impacto: Alto · Esforço: Médio · Tipo: Código/Migration · Arquivos: `FreightTableManager.tsx`, `tabelas_frete`
   - Descrição técnica: leitor de CSV comum, exportar no formato de importação, contar só o gravado; CHECKs da dimensão 4.
   - Critério de aceite: exportar e reimportar não perde linha.
4. `[MÉDIA] [VALIDAÇÃO] — Anexos e limites`
   - Impacto: Médio · Esforço: Baixo · Tipo: Código · Arquivos: 3 componentes de anexo, `useDocumentUpload.ts`, `validations.ts`
   - Descrição técnica: caminho único com assinatura; planilha até 5 MB e 5.000 linhas; `.max()` nos textos.
   - Critério de aceite: executável renomeado para `.pdf` é recusado.

---

## 17. Testes: 6,0 (peso ×2, era 3,5)

**Por que essa nota.** É a frente que mais avançou. Não é maior porque metade do código segue sem teste, as regras de acesso entre pessoas logadas nunca foram testadas, a suíte bate no banco de produção e o E2E não impede merge.

**Medido no log da CI do HEAD, 24/12:**

| Item | 28/11 | 25/12 |
| --- | --- | --- |
| Vitest: arquivos / testes | 116 / 1.006 | 668 / 5.081, 0 falha |
| Deno | 36 módulos falhando com CI verde | 1.257 passaram, 0 falha, 47 ignorados |
| Cobertura de linhas | 80,1% de 70 arquivos | 50,96% do código inteiro |
| Instruções / ramos / funções | | 49,63% / 43,49% / 45,01% |
| E2E | 6 | 18, só leitura |

**Achados**

- **ALTA (aberto). Regra de acesso só testada com visitante anônimo**: 0 `signIn` em `tests/security`. Foi assim que os furos Z-1 e Z-2 passaram com CI verde.
- **ALTA. Teste que passa sem provar.** Dos 668 arquivos, 48 só procuram texto no código. Dois defeitos graves desta auditoria têm teste verde: `conciliacao-automatica-persiste.spec.ts` procura texto, e `webhookV2.test.ts:18` usa um corpo que o parceiro não manda.
- **ALTA (nº 73, aberto). A CI bate em produção.** Mais de 99% da telemetria dos últimos 7 dias veio de `localhost` e 1.228 sessões foram criadas em 24 h no banco real.
- **MÉDIA.** 37 de 101 páginas e 134 de 346 componentes são importados por algum teste. Piso de cobertura em 45 contra 50,96 medidos. `retries: 2` no E2E sem relatório de instabilidade.
- **ABERTO.** Nenhuma suíte executa função SQL, gatilho ou policy; sem teste de carga.

**Checklist.** ✔ cobertura como gate, testes das edges como gate, 0 `.only` · parcial: unitários de regra, contrato, E2E · ✘ integração com banco efêmero, RLS por papel, carga, isolamento de produção.

**Gaps para 10/10.** Banco efêmero com RLS por papel e funções SQL; E2E de escrita obrigatório; cobertura de 70% com piso colado; suíte que não toca produção.

**Ações corretivas**

1. `[CRÍTICA] [TESTES] — Testar acesso com pessoas logadas`
   - Impacto: Alto · Esforço: Alto · Tipo: Código/Config · Arquivos: `supabase/tests/` (novo), job de CI
   - Descrição técnica: Postgres efêmero com o esquema consolidado; ler e escrever nas tabelas sensíveis como admin, operador, sem papel e anônimo.
   - Critério de aceite: afrouxar uma policy reprova a CI, sem chamada a produção.
2. `[ALTA] [TESTES] — Corpo real de cada parceiro nos webhooks`
   - Impacto: Alto · Esforço: Baixo · Tipo: Código · Arquivos: testes Deno dos 4 receptores
   - Descrição técnica: chamar o `handler` com amostras v1 anonimizadas e HMAC válido, conferindo a gravação.
   - Critério de aceite: o teste falha no HEAD atual e passa com a correção.
3. `[ALTA] [TESTES] — E2E de escrita e obrigatório`
   - Impacto: Alto · Esforço: Médio · Tipo: Código/Config · Arquivos: `tests/e2e/`, regras da `main`
   - Descrição técnica: criar coleta, cotar com transportadora simulada, despachar e concluir, fora de produção.
   - Critério de aceite: quebrar o botão de despachar impede o merge.
4. `[MÉDIA] [TESTES] — Trocar busca por texto por execução`
   - Impacto: Médio · Esforço: Médio · Tipo: Código · Arquivos: 48 arquivos, começando por `webhook-idempotencia.spec.ts` e `conciliacao-automatica-persiste.spec.ts`
   - Descrição técnica: chamar o código com dependências simuladas.
   - Critério de aceite: de 48 para no máximo 10.
5. `[MÉDIA] [TESTES] — Colar o piso na medição`
   - Impacto: Médio · Esforço: Baixo · Tipo: Config · Arquivos: `vitest.config.ts`
   - Descrição técnica: medido menos 1 ponto nas quatro métricas.
   - Critério de aceite: piso de linhas em 49.
