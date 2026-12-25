# Onda 6: Braspress, Lalamove e Melhor Envio saem do meio do caminho

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E117 — Cadastrar a Braspress e suas chaves de liga e desliga

- **Rastreio:** BRP-010, BRP-012, BRP-017, BRP-041 a 042 (E3) · H1-157, H1-159 (H1)
- **Onda / ordem:** Onda 6 · depois de E045 · paralelizável com E125, E127, E128, E131
- **Objetivo de negócio:** a transportadora aparece na cotação e pode ser desligada se falhar.
- **Tipo:** banco (dado) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D15 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - BRP-010, H1-157: Inserir a Braspress em transportadoras (CNPJ real, codigo_integracao=braspress); sem a linha o sync dá 409 e a cotação não grava [migration 20261207221000 só faz UPDATE por nome; braspress-sync:406 TRANSPORTADORA_NAO_CADASTRADA]
  - BRP-012: Sem linha Braspress nem campos de SAC/ocorrências; e-mail ao SAC abre sem destinatário [_shared/contatoSac.ts:139 (mailto sem destinatário fixo)]
  - BRP-017: Gateway e sync respeitam carrier:braspress, mas as linhas não foram criadas em feature_flags: não há o que desligar na tela [braspress-sync:377-378; migration 20261210005000 não tem braspress]
  - BRP-041 a 042, H1-159: Cotação pronta na tela, mas só grava se a Braspress vier na busca (cadastro) e só responde com credencial [src/pages/CotacaoMultiCanal.tsx:524 cotarBraspress; :442 só grava se achar a transportadora na busca]
- **Escopo — fazer:**
  1. Inserir a Braspress em `transportadoras` com CNPJ real, código de integração e contatos do SAC (D15).
  2. Criar as linhas `carrier:braspress*` em `feature_flags`.
- **Escopo — NÃO fazer:** não marcar como homologada antes do teste.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/CotacaoMultiCanal.tsx`; `src/lib/braspress/cotacaoBraspress.ts`; `supabase/functions/_shared/contatoSac.ts`; `src/pages/TransportadorasForm.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] `select count(*) from transportadoras where codigo_integracao='braspress'` → 1
  - [ ] Desligar a flag impede a cotação
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E117)
- **Evidência a anexar no fechamento:** link da PR, aprovação, backup e consultas de antes e depois.
- **Rollback:** restaurar as linhas do backup registrado e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E118 — Cadastrar a credencial da Braspress e completar o catálogo

- **Rastreio:** BRP-001, BRP-004, BRP-005, BRP-006, BRP-022, BRP-065, BRP-189 a 200 (E3)
- **Onda / ordem:** Onda 6 · depois de E003, E009, E117 · paralelizável com E124, E125, E126, E127
- **Objetivo de negócio:** cotação e rastreio Braspress, já prontos, passam a responder.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D15 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - BRP-005: Falta usuário/senha de homologação; o adaptador já aceita BRASPRESS_ENV=hml [supabase/functions/_shared/carrierRegistry.ts:222-249]
  - BRP-006: Definir os secrets; e o catálogo de secrets não lista BRASPRESS_BASE_URL, USER, PASS nem ENV (o código os exige) [carrierCredentials.ts:26 exige 3 chaves; set_missing_secrets.sh:33 só tem CNPJ_TOMADOR]
  - BRP-022: Testar em homologação CEP/CNPJ como texto e como número e registrar no ADR [depende da credencial de homologação (BRP-005)]
  - BRP-065: Regra CIF/FOB pronta; falta o secret BRASPRESS_CNPJ_TOMADOR e coluna de consignatário (DDL) [carrierRastreioSync.ts:59-73; braspress-sync:437]
  - BRP-189 a 200: Testes unitários e de contrato existem; faltam ensaio em homologação, uso real, E2E e revisão de 30 dias [tests/contracts/braspress-*.spec.ts (6 arquivos); nenhum E2E Braspress]
- **Escopo — fazer:**
  1. Incluir em `scripts/ops/set_missing_secrets.sh` os nomes que `carrierCredentials.ts` exige.
  2. Gravar os secrets de homologação e depois os de produção; testar CEP e CNPJ com zero à esquerda e registrar no ADR 0017.
- **Escopo — NÃO fazer:** não gravar valor no catálogo.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/carrierRegistry.ts`; `scripts/ops/set_missing_secrets.sh`; `supabase/functions/_shared/carrierRastreioSync.ts`; `tests/contracts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Cotação em homologação devolve valor
  - [ ] Senha antiga responde 401
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E118)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E119 — Ligar o rastreio automático da Braspress

- **Rastreio:** BRP-071 a 086 (E3) · H1-160 (H1)
- **Onda / ordem:** Onda 6 · depois de E118 · paralelizável com E123, E124, E134, E135
- **Objetivo de negócio:** o status Braspress muda sem ninguém consultar o site.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D15 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - BRP-071 a 086: Sync pronto; faltam aplicar o cron, carga inicial, alerta de descrição sem fase e frete sem pedido; nada cria o envio sozinho [fatos do banco: 20261218020000 não aplicada, sem cron Braspress; envio só nasce no ImportarXmlCte.tsx:101]
  - H1-160: Falta aplicar o cron e a RPC pública, criar o envio sozinho e fechar a entrega quando a Braspress entrega [fatos do banco: 20261218020000 e 021000 não aplicadas; braspress-sync não atualiza entregas]
- **Escopo — fazer:**
  1. Aplicar `20261218020000_cron_braspress_sync.sql`.
  2. Criar o envio em `envios_transportadora` no despacho, fazer a carga dos envios em aberto e avisar quando vier descrição sem fase.
- **Escopo — NÃO fazer:** não consultar entregas finalizadas há mais de 7 dias.
- **Arquivos/objetos esperados:** `supabase/migrations/20261218020000_cron_braspress_sync.sql`; `supabase/functions/braspress-sync/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Job ativo com última execução sem erro
  - [ ] 1 nota real com eventos em `eventos_rastreio`
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: BRP-071 a 086, H1-160 → resolvido (E119)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E120 — Fechar a entrega quando a Braspress entrega

- **Rastreio:** BRP-177, BRP-180 a 181, BRP-183 a 188 (E3)
- **Onda / ordem:** Onda 6 · depois de E097, E119 · paralelizável com E121, E123, E124, E134
- **Objetivo de negócio:** o cliente é avisado e o prazo da Braspress entra na conta.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - BRP-177: A nota usa entregas reais, mas o sync Braspress não fecha a entrega, então o % no prazo dela fica vazio [smart-carrier-selection:225-250; braspress-sync só atualiza envios_transportadora (:606)]
  - BRP-180 a 181: O aviso dispara no UPDATE de entregas.status, que o sync Braspress não faz: nenhum marco Braspress avisa o cliente [trigger entregas_notify_client_status (20261203230000); braspress-sync:606 só grava envios_transportadora]
  - BRP-183 a 188: Resumo diário e simulador prontos; faltam assistente ler eventos_rastreio, gatilhos de rastreio, webhook ao cliente e histórico [scheduled-reports:416; SimuladorReajuste.tsx; ai-logistics-assistant sem eventos_rastreio]
- **Escopo — fazer:**
  1. `braspress-sync` atualiza `entregas.status` pelas transições válidas, o que dispara aviso, webhook e OTIF.
- **Escopo — NÃO fazer:** não voltar status de entrega já finalizada.
- **Arquivos/objetos esperados:** `supabase/functions/braspress-sync/index.ts`; `supabase/functions/_shared/carrierStatusCanonico.ts`; `supabase/functions/ai-logistics-assistant/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Evento de entrega simulado finaliza a entrega uma vez
  - [ ] Nota da Braspress em `% no prazo` deixa de ser vazia
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: BRP-177, BRP-180 a 181, BRP-183 a 188 → resolvido (E120)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E121 — Guardar a cotação Braspress completa, com validade

- **Rastreio:** BRP-043, BRP-050 (E3)
- **Onda / ordem:** Onda 6 · depois de E118 · paralelizável com E120, E124, E125, E127
- **Objetivo de negócio:** dá para provar o preço prometido.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - BRP-043: Grava valor, prazo e observação em cotacoes_multicanal; falta payload enviado, resposta crua e id da cotação [a tela grava em cotacoes_multicanal; payload]
  - BRP-050: A validade é lida da resposta e descartada: não vai ao banco nem à tela, nem assume 23h59 de Brasília [src/lib/braspress/cotacaoBraspress.ts:269 lê; cotarBraspress não repassa ao registro]
- **Escopo — fazer:**
  1. Colunas para pedido enviado, resposta, número e validade em `cotacoes_multicanal`; sem validade na resposta, assumir o fim do dia em Brasília e dizer isso na tela.
- **Escopo — NÃO fazer:** não guardar credencial na resposta.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/CotacaoMultiCanal.tsx`; `src/lib/braspress/cotacaoBraspress.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Cotação de teste gravada com os 4 campos
  - [ ] Cotação vencida aparece como vencida
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: BRP-043, BRP-050 → resolvido (E121)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E122 — Recotar, reaproveitar e cotar em lote na Braspress

- **Rastreio:** BRP-044 a 049, BRP-051, BRP-052 a 054 (E3)
- **Onda / ordem:** Onda 6 · depois de E121 · paralelizável com E124, E134, E135
- **Objetivo de negócio:** cotação rápida, sem repetir chamada, e refeita se venceu.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - BRP-044 a 049: 044-046 e 049 prontas; faltam sugerir aéreo pelo prazo (047) e usar caixas cadastradas (048); fator de cubagem fixo no front [src/pages/CotacaoMultiCanal.tsx:532-566; cotacaoBraspress.ts:27 (300/167 fixos)]
  - BRP-051: carrier-gateway não tem cache: repetir a mesma cotação no dia chama a API de novo [grep de cache vazio em carrier-gateway e _shared/carrierGateway.ts]
  - BRP-052 a 054: Faltam recotar no fechamento, previsão por dias úteis e cotação em lote para Braspress [cotacaoFechamento.ts só é usado por rodonaves-api; diasUteis.ts não entra na cotação]
- **Escopo — fazer:**
  1. Reuso da mesma cotação no dia em `carrier-gateway`; recotar no fechamento quando vencida; lote por seleção; sugerir aéreo quando o prazo exigir.
- **Escopo — NÃO fazer:** não passar do limite por minuto já configurado.
- **Arquivos/objetos esperados:** `src/pages/CotacaoMultiCanal.tsx`; `src/lib/braspress/cotacaoBraspress.ts`; `supabase/functions/carrier-gateway/index.ts`; `supabase/functions/_shared/cotacaoFechamento.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Segunda cotação igual não chama a API
  - [ ] Fechar com cotação vencida dispara nova cotação
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: BRP-044 a 049, BRP-051, BRP-052 a 054 → resolvido (E122)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E123 — Comparar o preço da API com a tabela e apontar frete fora da curva

- **Rastreio:** BRP-055, BRP-057 a 062 (E3)
- **Onda / ordem:** Onda 6 · depois de E121 · paralelizável com E120, E124, E125, E126
- **Objetivo de negócio:** cobrança acima do combinado aparece antes da fatura.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - BRP-055: freight-quote-for-gifts leva frete à venda, mas sem Braspress [supabase/functions/freight-quote-for-gifts sem referência a braspress (grep)]
  - BRP-057 a 062: Só o alerta de frete alto existe; faltam API x tabela, recalcular tabela, CEP fora da malha, custo/kg na opção e frete mínimo [src/lib/freteSobreNf.ts com AlertasCusto.tsx; demais sem código]
- **Escopo — fazer:**
  1. Mostrar API × tabela, custo por kg e frete mínimo na opção; sinalizar CEP fora da malha.
  2. Incluir a Braspress em `freight-quote-for-gifts`.
- **Escopo — NÃO fazer:** não alterar tabela automaticamente.
- **Arquivos/objetos esperados:** `supabase/functions/freight-quote-for-gifts/contrato.ts`; `src/lib/braspress/cotacaoBraspress.ts`; `src/pages/CotacaoMultiCanal.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: diferença acima de 10% aparece sinalizada
  - [ ] Cotação para venda inclui a Braspress quando ativa
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: BRP-055, BRP-057 a 062 → resolvido (E123)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E124 — Levar à filial Braspress todas as perguntas de uma vez e ligar o que ela responder

- **Rastreio:** BRP-009, BRP-070, BRP-106, BRP-107, BRP-108 a 114, BRP-115, BRP-116, BRP-122, BRP-123, BRP-173, BRP-094 a 098, BRP-100 a 103 (E3) · H1-162, H1-161 (H1)
- **Onda / ordem:** Onda 6 · depois de E001 · paralelizável com E122, E123, E125, E126
- **Objetivo de negócio:** coleta, etiqueta, comprovante e fatura Braspress deixam de ser suposição.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D15 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - BRP-009: Confirmar com a Braspress o CNPJ tomador da credencial e a filial de atendimento [ADR 0017; sem registro da confirmação no repo]
  - BRP-070: Confirmar com a Braspress qual número de pedido ela grava [plano Braspress, Fase 5: 070 pendente de resposta]
  - BRP-106: Perguntar se há API/EDI de comprovante [sem resposta registrada no plano]
  - BRP-107: Confirmar canal e horário de corte da coleta [sem regra registrada no plano]
  - BRP-108 a 114: 108, 110 e 112 prontas e o calendário já lista coletas; faltam envio automático (109), confirmação (111) e decisão do portal (114) [_shared/pedidoColeta.ts; PedidoDeColeta.tsx; CalendarioLogistico.tsx:67-77]
  - BRP-115: Pedir a API de coleta à Braspress [sem resposta registrada no plano]
  - mais 7 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Escrever o roteiro único: tomador, filial, número do pedido, canal e corte da coleta, API de coleta, etiqueta, comprovante, EDI e caixa do SAC.
  2. Registrar as respostas no ADR 0017 e abrir, para cada resposta positiva, a PR que liga o envio automático do pedido de coleta ou a leitura do SAC.
- **Escopo — NÃO fazer:** não enviar em nome do dono; não automatizar o portal sem D15.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/pedidoColeta.ts`; `supabase/functions/_shared/contatoSac.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Roteiro na `main` e data de envio registrada
  - [ ] Cada uma das 9 perguntas com resposta ou "sem resposta em <data>"
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E124)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E125 — Alinhar a Lalamove ao contrato v3

- **Rastreio:** F20, F22 (D) · H1-136 (H1) · OBS-D-01 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 6 · depois de E021 · paralelizável com E118, E121, E123, E124
- **Objetivo de negócio:** recusa da Lalamove não vira "pedido criado".
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - F20: Falta alinhar o contrato v3 (header Market, corpo data, cancelamento) e não devolver HTTP 200 quando a Lalamove recusa pedido [requireUser em lalamove-api:98; X-LLM-Country segue em :61, lalamove-tracking:104 usa Market]
  - F22: Conferir no painel/doc Lalamove v3 se a assinatura vem no header ou no corpo; se for no corpo, todo evento leva 401 [lalamove-webhook:64 lê x-lalamove-signature; corpo inválido já dá 401/400 (:96)]
  - H1-136: Conferir no painel/doc Lalamove v3 onde vem a assinatura; JSON inválido já responde 400 [supabase/functions/lalamove-webhook/index.ts:64 e :96]
  - OBS-D-01: Lalamove: paradas ausentes derrubam a cotação com erro genérico (`lalamove-api/index.ts:147`)
- **Escopo — fazer:**
  1. Conferir na documentação oficial cabeçalho de mercado, corpo e cancelamento, e onde vem a assinatura do webhook.
  2. Recusa do parceiro devolve erro HTTP com motivo.
  3. Validar `stops` antes de montar o pedido em `lalamove-api/index.ts`.
- **Escopo — NÃO fazer:** não criar pedido real no teste.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-webhook/index.ts`; `supabase/functions/lalamove-api/index.ts`; `supabase/functions/lalamove-api/parse.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: recusa simulada → status de erro e mensagem
  - [ ] Webhook assinado como na documentação é aceito; assinatura errada → 401
  - [ ] Teste: cotação sem paradas → 422 com o campo que falta
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E125)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E126 — Guardar cada pedido Lalamove

- **Rastreio:** H1-137, H1-140 (H1) · RTE-117 (E2)
- **Onda / ordem:** Onda 6 · depois de E125 · paralelizável com E118, E123, E124, E134
- **Objetivo de negócio:** pedido, preço e motorista ficam ligados à entrega.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-137: Pedido só vira linha em rastreamento_historico com 0,0; falta tabela própria com valor, entrega e motorista [src/hooks/logistics/useLalamoveOrders.tsx:80-88; lalamove_orders removida em 20260831120100:15]
  - H1-140: Sem valor do pedido gravado não há o que conciliar [src/hooks/logistics/useLalamoveOrders.tsx:80-88 não grava preço; não existe lalamove_orders]
  - RTE-117: Pedido Lalamove não é gravado em envios_transportadora (quotationId, orderId, preço, paradas) [supabase/functions/lalamove-webhook/index.ts:246-300 grava só em rastreamento_historico]
- **Escopo — fazer:**
  1. Gravar em `envios_transportadora` cotação, pedido, preço, paradas e motorista; tela lê de lá.
- **Escopo — NÃO fazer:** não criar tabela paralela se `envios_transportadora` bastar.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/hooks/logistics/useLalamoveOrders.tsx`; `supabase/functions/lalamove-api/index.ts`; `supabase/functions/lalamove-webhook/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Pedido de teste em sandbox grava 1 linha ligada à entrega
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-137, H1-140, RTE-117 → resolvido (E126)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
