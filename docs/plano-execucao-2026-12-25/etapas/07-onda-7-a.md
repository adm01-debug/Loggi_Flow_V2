# Onda 7: cadastros, financeiro, devolução e mapa ganham o que falta para o dia a dia

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E137 — Cadastrar as origens de despacho no banco

- **Rastreio:** RTE-043 (E2) · BRP-016 (E3) · GMAPS-021 (E1) · H2-105 (H2)
- **Onda / ordem:** Onda 7 · depois de E078 · paralelizável com E142, E147, E148, E149
- **Objetivo de negócio:** São Paulo e Goiás com CEP e CNPJ certos em todos os computadores.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-043: Origens ficam no localStorage de cada navegador; falta tabela e os CEP/CNPJ reais [src/lib/rodonaves/origens.ts: chave loggi:rodonaves:origens, cep e cnpj vazios]
  - BRP-016: Origens SP/GO existem só no código com CEP e CNPJ vazios e ficam no localStorage de cada navegador; levar ao banco [src/lib/rodonaves/origens.ts:11-14,45]
  - GMAPS-021: Origem agora pode vir do ambiente, mas é uma só e o padrão segue o centro de SP; falta cadastro de locais (tabela + tela) [src/lib/centroDistribuicao.ts:17,45; sem locais_operacao nas migrations]
  - H2-105: Origem do mapa é única e cai no centro de SP; origens da cotação RTE ficam no localStorage; falta tabela e tela [src/lib/centroDistribuicao.ts:17,45; docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md:2715]
- **Escopo — fazer:**
  1. Tabela e tela de origens; migrar `origens.ts`, `origemDeDespacho.ts` e `centroDistribuicao.ts` para ela.
- **Escopo — NÃO fazer:** não fixar endereço em código.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/lib/rodonaves/origens.ts`; `src/lib/centroDistribuicao.ts`; `src/components/rodonaves/RTEOrigemSelector.tsx`; `src/lib/origemDeDespacho.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Origem cadastrada aparece em outro navegador
  - [ ] `src/lib/rodonaves/origens.ts` não guarda mais CEP e CNPJ fixos ou vazios
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E137)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E138 — Cadastrar as caixas padrão

- **Rastreio:** RTE-040 (E2) · H1-075 (H1)
- **Onda / ordem:** Onda 7 · depois de E078 · paralelizável com E142, E147, E148, E149
- **Objetivo de negócio:** medida certa em um clique, cotação sem erro de digitação.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-040: Sem cadastro de caixas padrão, preenchimento de medidas nem sugestão por quantidade [grep embalagens/caixas_padrao vazio em src e supabase]
  - H1-075: Não há cadastro de caixas padrão nem preenchimento de medidas pela caixa [PLANO_TRANSPORTADORAS…:917-921 com [ ]; nenhuma tabela de embalagens em migrations]
- **Escopo — fazer:**
  1. Tabela e tela de embalagens; as cotações preenchem medidas pela caixa e sugerem uma pela quantidade.
- **Escopo — NÃO fazer:** não calcular arranjo 3D.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/CotacaoMultiCanal.tsx`; `src/components/melhorenvio/MECotacaoPanel.tsx`; `src/components/freight/RodonavesQuotation.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Escolher a caixa preenche as 3 medidas e o peso
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: RTE-040, H1-075 → resolvido (E138)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E139 — Guardar no banco histórico, favoritos e regras de cotação

- **Rastreio:** H1-076, H1-080 (H1) · UI-CotacaoFrete-03 (C)
- **Onda / ordem:** Onda 7 · depois de E078 · paralelizável com E140, E142, E147, E148
- **Objetivo de negócio:** trocar de computador não apaga o trabalho.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-076: Regras por cliente e produto funcionam, mas ficam em localStorage (um navegador); falta tabela da empresa [src/lib/regrasPreferencia.ts:24; smart-carrier-selection/index.ts:381]
  - H1-080: Histórico, favoritos e modelos são por usuário, mas em localStorage: somem ao trocar de máquina [src/hooks/logistics/useQuotationFlow.tsx (chaveDoUsuario + useLocalStorage, 47e2dada)]
  - UI-CotacaoFrete-03: Agora separados por usuário, mas ainda só no localStorage: somem ao trocar de máquina. Gravar em tabela com RLS [src/hooks/logistics/useQuotationFlow.tsx:52-65 useLocalStorage com chaveDoUsuario (#1111)]
- **Escopo — fazer:**
  1. Tabelas com permissão por usuário (histórico, favoritos, modelos) e da empresa (regras de preferência); migrar o que houver no navegador no primeiro acesso.
- **Escopo — NÃO fazer:** não guardar cotação duplicada de `cotacoes_frete`.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/hooks/logistics/useQuotationFlow.tsx`; `src/lib/regrasPreferencia.ts`; `src/components/freight/RegrasPreferencia.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Modelo salvo num navegador aparece em outro
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-076, H1-080, UI-CotacaoFrete-03 → resolvido (E139)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E140 — Fazer o motor comparar custo por km, histórico e frota própria

- **Rastreio:** RTE-047, RTE-160–162, RTE-163 (E2) · H1-082, H1-102 (H1)
- **Onda / ordem:** Onda 7 · depois de E100, E137 · paralelizável com E139, E142, E143, E144
- **Objetivo de negócio:** a escolha considera quanto custa e quem cumpre prazo naquela rota.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-047: Custo/km só no card da RTE; falta comparar entre transportadoras no multicanal [src/lib/rodonaves/custoFrete.ts e RodonavesQuotation.tsx; src/pages/CotacaoMultiCanal.tsx sem distância]
  - RTE-160–162: Várias origens e histórico prontos; falta frota própria no motor (custo/km e capacidade) [src/lib/origemDeDespacho.ts; _shared/motorMulticanal.ts prazo real; motor sem frota]
  - RTE-163: Trigger alimenta o ranking; falta quebra por mês, rota e UF [migration 20260519122701:110 trigger_update_carrier_ranking; tabela só tem period]
  - H1-082: Simula reajuste só sobre a cotação em tela; falta usar o volume histórico (freight_decisions) [PLANO_TRANSPORTADORAS…:2827-2829; src/lib/simuladorReajuste.ts]
  - H1-102: Várias origens e histórico de prazo feitos; falta frota própria competir (custo/km, capacidade) e origens fora do localStorage [docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md:2755-2800; src/lib/origemDeDespacho.ts]
- **Escopo — fazer:**
  1. Custo por km entre transportadoras; ranking por mês e UF; frota própria como opção quando houver custo e capacidade (D38).
  2. Simulador de reajuste usa o volume real de `freight_decisions`.
- **Escopo — NÃO fazer:** não usar distância de provedor pago.
- **Arquivos/objetos esperados:** `supabase/functions/smart-carrier-selection/index.ts`; `src/pages/CotacaoMultiCanal.tsx`; `src/lib/rodonaves/custoFrete.ts`; `supabase/functions/_shared/motorMulticanal.ts`; `src/hooks/logistics/useCarrierRankings.ts`; `src/lib/simuladorReajuste.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: frota própria mais barata e com capacidade é sugerida
  - [ ] Simulador com 10 decisões reais mostra o impacto total
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E140)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E141 — Processar em fila rastreio, comprovante e cotação em lote

- **Rastreio:** RTE-033, RTE-050 (E2)
- **Onda / ordem:** Onda 7 · depois de E114 · paralelizável com E142, E147, E148, E151
- **Objetivo de negócio:** 500 envios não travam o navegador nem estouram a função.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - RTE-033: Sem fila pgmq, worker em lote e limite de tentativas para rastreio, comprovante e conciliação [grep pgmq só acha comentário em RTELoteCotacao.tsx; plano etapa 033 toda aberta]
  - RTE-050: Lote por CSV roda no navegador; falta execução pela fila [RTELoteCotacao.tsx montado em RTEAdvancedQuotation.tsx:756; depende da etapa 033]
- **Escopo — fazer:**
  1. Fila no Postgres com job consumidor, tentativas limitadas e registro do que falhou; mover o lote por CSV da Rodonaves para ela.
- **Escopo — NÃO fazer:** não trocar os jobs que já funcionam.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/functions/rodonaves-api/index.ts`; `src/components/rodonaves/RTELoteCotacao.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Lote de 200 linhas conclui com o navegador fechado
  - [ ] Item que falha 3 vezes vai para a lista de falhas
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: RTE-033, RTE-050 → resolvido (E141)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E142 — Conferir peso cobrado e fechar a fatura por pedido

- **Rastreio:** RTE-102 (E2) · BRP-124 a 128 (E3) · H1-163 (H1)
- **Onda / ordem:** Onda 7 · depois de E086, E089 · paralelizável com E139, E140, E141, E144
- **Objetivo de negócio:** cobrança a mais aparece, e o financeiro recebe a fatura aprovada.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D36 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-102: peso_cobrado_kg é importado mas não é comparado com o declarado e o cubado [src/pages/FaturasTransportadora.tsx:415 grava; src/lib/faturas/fatura.ts:76-112 classifica só por valor]
  - BRP-124 a 128, H1-163: Fatura, vencimento, contestação e dossiê prontos; faltam exportar a aprovada ao Finance, margem por pedido e painel Braspress [FaturasTransportadora.tsx:508; DossieRenegociacao.tsx:42; sem exportação ao Finance (grep)]
- **Escopo — fazer:**
  1. Comparar peso declarado, cubado e cobrado em `FaturasTransportadora.tsx`; margem após frete por pedido.
  2. Exportar a fatura aprovada ao Promo Finance pelo contrato de D36.
- **Escopo — NÃO fazer:** não lançar no financeiro sem aprovação na tela.
- **Arquivos/objetos esperados:** `src/lib/faturas/fatura.ts`; `src/pages/FaturasTransportadora.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: 10 kg declarados e 15 kg cobrados → divergência
  - [ ] Fatura aprovada gera 1 evento
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: fatura de teste com a divergência sinalizada (captura ou log)
  - [ ] Inventário atualizado: RTE-102, BRP-124 a 128, H1-163 → resolvido (E142)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E143 — Acompanhar a contestação até recuperar o valor

- **Rastreio:** RTE-103, 104 (E2) · H1-203 (H1)
- **Onda / ordem:** Onda 7 · depois de E142 · paralelizável com E140, E147, E148, E149
- **Objetivo de negócio:** dinheiro cobrado a mais não é esquecido.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D36 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-103, 104: Contestação por e-mail pronta; faltam prazo, valor recuperado, exportação ao Finance, centro de custo e rateio [src/lib/faturas/fatura.ts:258 montarEmailDeContestacao; grep centro_de_custo vazio]
  - H1-203: Contestação por e-mail e status existem; falta exportar fatura ao Promo Finance, prazo e valor recuperado [FaturasTransportadora.tsx:605-632 mailto e 'contestada'; etapas 103 e 104 abertas no plano]
- **Escopo — fazer:**
  1. Prazo, status e valor recuperado na contestação; centro de custo e rateio na exportação.
- **Escopo — NÃO fazer:** não enviar e-mail automático à transportadora.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/FaturasTransportadora.tsx`; `src/lib/faturas/fatura.ts`; `supabase/functions`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Contestação vencida aparece em destaque
  - [ ] Total recuperado do mês confere com os lançamentos
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: RTE-103, 104, H1-203 → resolvido (E143)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E144 — Abrir e acompanhar processo de indenização

- **Rastreio:** H1-038 (H1) · RTE-173, 174 (E2)
- **Onda / ordem:** Onda 7 · depois de E078, E097 · paralelizável com E140, E142, E147, E148
- **Objetivo de negócio:** nenhum extravio ou avaria fica sem pedido de ressarcimento.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D11 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-038: Só texto de pedido dentro da ocorrência; falta processo próprio com prazo, status, documentos e valor recuperado [ocorrenciasAutomaticas.ts:306-341; acoesDaOcorrencia.ts:95-104; etapa 174 aberta]
  - RTE-173, 174: Reversa abre sozinha no sync; falta rastrear a volta e o processo de indenização com prazo e valor [_shared/logisticaReversa.ts; ocorrenciasAutomaticas.ts:43 só sugere abrir_indenizacao]
- **Escopo — fazer:**
  1. Tabela e tela de processo com prazo, documentos, status, responsável e valor recuperado, criada a partir da ocorrência de extravio ou avaria.
- **Escopo — NÃO fazer:** não enviar pedido automático à transportadora.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/functions/_shared/ocorrenciasAutomaticas.ts`; `src/pages/Ocorrencias.tsx`; `src/pages/LogisticaReversa.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Extravio de teste abre 1 processo com prazo
  - [ ] Processo vencido aparece em destaque
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-038 → resolvido (E144)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E145 — Levar a devolução até o fim, com alçada no estorno

- **Rastreio:** H1-049, H1-047 (H1) · RTE-173, 174 (E2)
- **Onda / ordem:** Onda 7 · depois de E013, E144 · paralelizável com E142, E147, E148, E149
- **Objetivo de negócio:** estorno alto tem segunda aprovação, e a carga de volta é acompanhada.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D11 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-049: Recusa/devolução vinda da transportadora já abre a reversa; ocorrência registrada à mão não abre e a volta não é acompanhada [rodonaves-api/index.ts:4230-4255; braspress-sync/index.ts:260; etapa 173 item 3 aberto]
  - RTE-173, 174: Reversa abre sozinha no sync; falta rastrear a volta e o processo de indenização com prazo e valor [_shared/logisticaReversa.ts; ocorrenciasAutomaticas.ts:43 só sugere abrir_indenizacao]
  - H1-047: Valor é editável, mas sem alçada, aprovação financeira nem ligação com a conciliação [LogisticaReversaFormDialog.tsx:255; LogisticaReversa.tsx:580-589]
- **Escopo — fazer:**
  1. Ocorrência manual de recusa também abre a reversa; registrar e mostrar o rastreio da volta.
  2. Estorno acima do limite de D11 pede segunda aprovação e entra na conciliação.
- **Escopo — NÃO fazer:** não estornar automaticamente.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/LogisticaReversa.tsx`; `supabase/functions/_shared/logisticaReversa.ts`; `src/pages/Ocorrencias.tsx`; `supabase/functions/_shared/ocorrenciasAutomaticas.ts`; `src/components/logistics/LogisticaReversaFormDialog.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Recusa registrada à mão abre 1 reversa
  - [ ] Estorno acima do limite não conclui com 1 aprovação
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-049, RTE-173, 174, H1-047 → resolvido (E145)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E146 — Pôr um responsável em cada ocorrência

- **Rastreio:** H1-036 (H1)
- **Onda / ordem:** Onda 7 · depois de E078 · paralelizável com E142, E147, E148, E149
- **Objetivo de negócio:** todo problema tem dono.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-036: Próximo passo e prazo de resposta já aparecem; falta responsável pela ocorrência (coluna e campo na tela) [src/pages/Ocorrencias.tsx:1295 (ProximoPasso); types.ts: ocorrencias sem coluna de responsável]
- **Escopo — fazer:**
  1. Coluna e campo de responsável em `Ocorrencias.tsx`, com filtro "minhas".
- **Escopo — NÃO fazer:** não distribuir automaticamente.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/Ocorrencias.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Ocorrência sem responsável aparece destacada
  - [ ] Filtro traz só as do usuário
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-036 → resolvido (E146)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E147 — Comparar transportadoras por rota, UF e mês

- **Rastreio:** BRP-092, BRP-178 (E3) · H1-201 (H1) · GMAPS-129 (E1)
- **Onda / ordem:** Onda 7 · depois de E038, E095 · paralelizável com E145, E146, E148, E149
- **Objetivo de negócio:** renegociar com número na mão.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - BRP-092: % no prazo por mês, UF e transportadora existe; falta por rota (não há campo de rota em entregas) [PainelSLA.tsx:526 com src/lib/desempenhoPrazo.ts]
  - BRP-178: O dossiê compara transportadoras por UF com frete gasto; falta preço e prazo RTE x Braspress por rota [src/lib/dossieRenegociacao.ts:122]
  - H1-201: Custo/kg e custo/km só no geral, não por transportadora; valor_frete só entra quando um admin apura o frete final à mão [CustosDashboard.tsx:324-337; frete-final-apurar (migration 20261215160000:490)]
  - GMAPS-129: Painéis OTIF e SLA sem recorte por município ou UF [grep cidade/estado/uf em PainelOTIF.tsx e PainelSLA.tsx: vazio]
- **Escopo — fazer:**
  1. Custo por kg e por km, prazo cumprido e preço por UF e transportadora em custos, OTIF, SLA e dossiê, usando a fórmula única.
- **Escopo — NÃO fazer:** não criar painel novo.
- **Arquivos/objetos esperados:** `src/lib/desempenhoPrazo.ts`; `src/lib/dossieRenegociacao.ts`; `src/lib/custosFrete.ts`; `src/pages/CustosDashboard.tsx`; `src/pages/PainelOTIF.tsx`; `src/pages/PainelSLA.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste com massa conhecida confere os 3 indicadores por UF
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: dossiê com duas transportadoras no mesmo destino (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E147)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E148 — Baixar todos os documentos do envio de uma vez

- **Rastreio:** RTE-185, 186 (E2)
- **Onda / ordem:** Onda 7 · depois de E108 · paralelizável com E146, E147, E149, E150
- **Objetivo de negócio:** resposta ao cliente em um arquivo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - RTE-185, 186: XML do CT-e pronto; falta pacote único do envio (NF-e, CT-e, etiqueta, comprovante) em ZIP e retenção [src/lib/xmlCte.ts; ImportarXmlCte.tsx:60-101 grava envios_transportadora; plano etapa 186 aberta]
- **Escopo — fazer:**
  1. ZIP com nota, conhecimento, etiqueta e comprovante em `ExpeditionDetailsDialog.tsx`; o que faltar é listado.
- **Escopo — NÃO fazer:** não gerar documento fiscal.
- **Arquivos/objetos esperados:** `src/components/shipping/ExpeditionDetailsDialog.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] ZIP de envio completo tem os 4 arquivos
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: baixar 1 pacote real (captura ou log)
  - [ ] Inventário atualizado: RTE-185, 186 → resolvido (E148)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E149 — Reenviar de verdade o pedido de cotação

- **Rastreio:** #42 (A) · 03-20 (B) · H1-095 (H1)
- **Onda / ordem:** Onda 7 · depois de E102 · paralelizável com E146, E147, E148, E151
- **Objetivo de negócio:** transportadora que não respondeu é cobrada pelo sistema.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #42, 03-20, H1-095: Botão virou 'Registrar Acompanhamento' (honesto), mas ainda não existe reenvio real da cotação à transportadora [DashboardCotacoes.tsx:637-662 só grava nota e retry_count; nenhuma edge lê retry_count]
- **Escopo — fazer:**
  1. Ação que reenvia por e-mail pelo mesmo caminho da cotação multicanal e registra a tentativa em `DashboardCotacoes.tsx`.
- **Escopo — NÃO fazer:** não reenviar mais de 1 vez por dia.
- **Arquivos/objetos esperados:** `src/pages/DashboardCotacoes.tsx`; `supabase/functions/carrier-gateway/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Reenvio de teste gera 1 e-mail e 1 registro
  - [ ] Segunda tentativa no dia é recusada
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: #42, 03-20, H1-095 → resolvido (E149)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E150 — Responder quem atende um CEP

- **Rastreio:** H1-069 (H1) · H2-113 (H2) · GMAPS-095 (E1)
- **Onda / ordem:** Onda 7 · depois de E087 · paralelizável com E147, E148, E151, E152
- **Objetivo de negócio:** o vendedor sabe na hora se dá para entregar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-069: Selecionar já abre a transportadora; seguem a exclusão física da rota e o motor sem ler transportadora_rotas [RotasTransportadoras.tsx:71; useTransportadoraRotas.tsx:250; smart-carrier-selection:85 lê só tabelas_frete]
  - H2-113: O mapa agrega por estado; falta buscar por CEP (rotas já têm faixa de CEP) [NexusCoverageMap.tsx:49-67]
  - GMAPS-095: Mostra praças por estado; falta responder 'quem atende este CEP' [src/components/freight/NexusCoverageMap.tsx:49-70 agrega por estado]
- **Escopo — fazer:**
  1. Busca por CEP em `NexusCoverageMap.tsx` usando as faixas de `transportadora_rotas`; o motor passa a respeitar essas faixas.
- **Escopo — NÃO fazer:** não usar serviço pago.
- **Arquivos/objetos esperados:** `src/hooks/logistics/useTransportadoraRotas.tsx`; `src/components/freight/NexusCoverageMap.tsx`; `supabase/functions/smart-carrier-selection/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: CEP dentro e fora da faixa
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: buscar 1 CEP atendido e 1 não atendido (captura ou log)
  - [ ] Inventário atualizado: H1-069, H2-113, GMAPS-095 → resolvido (E150)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
