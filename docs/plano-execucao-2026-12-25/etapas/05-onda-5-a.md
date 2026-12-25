# Onda 5: cotar, coletar e rastrear pela Rodonaves funciona nas bordas, e o motor de frete usa dado real

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E099 — Enviar à Rodonaves um pedido único de liberação, listas e correções

- **Rastreio:** RTE-109, RTE-111, RTE-114, RTE-188, RTE-191, RTE-098, RTE-115, 116 (E2) · H1-132 (H1)
- **Onda / ordem:** Onda 5 · depois de E001 · paralelizável com E100, E101, E102, E103
- **Objetivo de negócio:** uma só conversa destrava 14 itens bloqueados.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D14 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-109: Pedido formal de escopo não registrado no repositório [plano etapa 109 com 3 itens abertos]
  - RTE-111: Sem gerente de conta, suporte técnico e SLA da RTE no documento [docs/agentes/integracoes.md:45 lista só edges e secrets]
  - RTE-114: Bugs da RTE (gera-primeira-cotacao 500, transp-digital 500) sem registro de envio [src/lib/rodonaves/capabilities.ts:161 anota HTTP 500; plano etapa 114 aberta]
  - H1-132: Pedido formal de escopo não registrado [plano etapa 109 aberta]
  - RTE-188: Só o spec de tracking está versionado; faltam os outros e a pasta docs/integracoes/rodonaves [docs/rodonaves_tracking_openapi_v1.27.3.json; docs/integracoes/rodonaves não existe]
  - RTE-191: Contrato confere só o spec de tracking; cotação, coleta, cliente e malha sem spec [tests/contracts/rodonaves-openapi.spec.ts:19 SPEC_TRACKING; 24 specs rodonaves-*]
  - mais 2 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Montar em `docs/integracoes/rodonaves/` o pedido: serviços com 403, tabela oficial de eventos e status de coleta, especificações e os dois erros 500.
  2. O dono envia; registrar data, contatos e resposta.
  3. Registrar em ADR que portal por cookie, DataStudio e PIX não serão usados, se D14 confirmar.
- **Escopo — NÃO fazer:** não incluir credencial no texto; não enviar em nome do dono.
- **Arquivos/objetos esperados:** `docs/agentes/integracoes.md`; `docs/adr`; `docs/integracoes`; `tests/contracts/rodonaves-openapi.spec.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Arquivo do pedido na `main`
  - [ ] Data de envio e contato registrados
  - [ ] ADR criada
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E099)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E100 — Mandar ao motor de frete os dados que a cotação real exige

- **Rastreio:** BRP-175, BRP-176 (E3) · H1-164 (H1)
- **Onda / ordem:** Onda 5 · depois de E060 · paralelizável com E099, E101, E112
- **Objetivo de negócio:** a recomendação compara preço de API, não só tabela.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - BRP-175, H1-164: Motor chama o gateway sem cepOrigem, CNPJs nem cubagem e lê campos fora do retorno da Braspress: cai sempre na tabela [smart-carrier-selection corpoDaCotacao só tem cepDestino, pesoKg e valorNf]
  - BRP-176: Adaptador barra FOB e peso aéreo; o motor só filtra peso e prazo da tabela, sem malha nem motivo da API [supabase/functions/smart-carrier-selection/index.ts:268-271; carrierRegistry.ts:336-346]
- **Escopo — fazer:**
  1. `smart-carrier-selection` envia CEP de origem, CNPJs e cubagem ao gateway e lê os campos que o adaptador devolve.
  2. Mostrar por que uma transportadora ficou de fora.
- **Escopo — NÃO fazer:** não mudar pesos da pontuação.
- **Arquivos/objetos esperados:** `supabase/functions/smart-carrier-selection/index.ts`; `supabase/functions/_shared/carrierRegistry.ts`; `src/hooks/logistics/useSmartCarrierSelection.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: adaptador simulado recebe os 4 dados obrigatórios
  - [ ] Resultado marca a origem do preço: API ou tabela
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: BRP-175, BRP-176, H1-164 → resolvido (E100)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E101 — Cotar o Melhor Envio com as medidas e o valor digitados

- **Rastreio:** #10 (A) · H1-091, H1-142 (H1) · RTE-133, RTE-159 (E2)
- **Onda / ordem:** Onda 5 · depois de E001 · paralelizável com E099, E100, E102, E103
- **Objetivo de negócio:** o preço cotado é o da caixa real, não de 20×20×20.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #10, H1-091: cotarMelhorEnvio ignora medidasCm e o nº de volumes; sempre manda 1 caixa 20x20x20 [src/pages/CotacaoMultiCanal.tsx:659]
  - RTE-133: Multicanal ainda cota 20x20x20 mesmo com medidasCm no formulário; seguro fixo de 100 [src/pages/CotacaoMultiCanal.tsx:659; src/components/melhorenvio/MECotacaoPanel.tsx:60,83]
  - RTE-159: Erros visíveis e Lalamove geocodificada; restam ME 20x20x20 e custo/km [src/pages/CotacaoMultiCanal.tsx:1622 falhas por canal, :481 geocode, :659 caixa fixa]
  - H1-142: Seguro é editável, mas nasce em 100 fixo; falta partir do valor da nota [MECotacaoPanel.tsx:60,83,218-220]
- **Escopo — fazer:**
  1. Em `CotacaoMultiCanal.tsx`, passar `medidasCm`, volumes e valor da nota; em `MECotacaoPanel.tsx`, seguro nasce do valor da nota.
- **Escopo — NÃO fazer:** não mudar a compra de etiqueta.
- **Arquivos/objetos esperados:** `src/pages/CotacaoMultiCanal.tsx`; `src/components/melhorenvio/MECotacaoPanel.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -n "width: 20, height: 20" src/pages/CotacaoMultiCanal.tsx` → 0 ocorrências
  - [ ] Teste confere o corpo enviado
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: cotar 40×30×20 e ver a mesma medida na chamada (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E101)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E102 — Preparar a entrada de cotação por parceiro e o WhatsApp da transportadora

- **Rastreio:** #38 (A) · H1-071, H1-094, H1-166, H1-093 (H1) · F29, F05 (D) · BRP-171 (E3)
- **Onda / ordem:** Onda 5 · depois de E019 · paralelizável com E099, E101, E112
- **Objetivo de negócio:** pedido de cotação chega ao número certo da transportadora.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D16 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - #38, H1-071: Fallback busca coluna inexistente contato_whatsapp; trocar por whatsapp_operacional normalizado em E.164 [supabase/functions/nexus-webhook-receiver/index.ts:357]
  - F29, H1-094: Falta transportadora que envie cotação assinada; antes, corrigir a coluna contato_whatsapp [supabase/functions/nexus-webhook-receiver/index.ts:357 ainda usa a coluna inexistente]
  - H1-166: Mapa corrigido; falta um parceiro configurado enviando eventos assinados [carrierStatusCanonico.ts:233 (saiu para entrega = em_rota) usado em carrier-webhook-receiver:27]
  - F05: Receptor pronto com HMAC, mas nenhuma transportadora parceira envia webhook [carrier-webhook-receiver/index.ts exige CARRIER_WEBHOOK_SECRET; freight_webhooks 0 linhas]
  - H1-093: Milhar e auth corrigidos; erro de normalização ainda dispara WhatsApp a todos que ativaram o aviso [_shared/number.ts:7,28; normalize-freight-response/index.ts:23,197-240]
  - BRP-171: Regex primeiro e IA de reserva ok; provedor e modelo OpenAI fixos no código [supabase/functions/normalize-freight-response/index.ts:145-153]
- **Escopo — fazer:**
  1. Trocar a coluna inexistente por `whatsapp_operacional` em formato internacional.
  2. Provedor e modelo de IA de reserva vêm de configuração, não fixos no código.
  3. Ligar um parceiro só quando D16 indicar quem envia resposta assinada.
- **Escopo — NÃO fazer:** não inventar parceiro para teste em produção.
- **Arquivos/objetos esperados:** `supabase/functions/nexus-webhook-receiver/index.ts`; `supabase/functions/carrier-webhook-receiver/index.ts`; `supabase/functions/normalize-freight-response/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -rn "contato_whatsapp" supabase/functions` → 0 ocorrências
  - [ ] Webhook assinado de teste, em banco local, grava 1 cotação
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E102)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E103 — Enviar volumes e fator corretos na cotação Rodonaves

- **Rastreio:** H1-074, H1-230 (H1) · RTE-046 (E2)
- **Onda / ordem:** Onda 5 · depois de E061 · paralelizável com E099, E101, E112
- **Objetivo de negócio:** cotação e fatura da Rodonaves passam a bater.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-074: Braspress recebe as medidas; na Rodonaves a tela mede comprimento/largura/altura mas não envia packs na cotação [RodonavesQuotation.tsx:60-68 (sem packs) e :107-126; CotacaoMultiCanal.tsx:545-559]
  - H1-230: O código já lê transportadoras.fator_cubagem; falta o valor contratado da RTE no cadastro [rodonaves-api:2481-2497 (#1213)]
  - RTE-046: Fator sai do cadastro; peso-cubado segue 403 e falta reconsulta semanal [supabase/functions/rodonaves-api/index.ts:2485-2527 lê transportadoras.fator_cubagem (#1213)]
- **Escopo — fazer:**
  1. Enviar `Packs` com as medidas já digitadas em `RodonavesQuotation.tsx`.
  2. Gravar no cadastro o fator de cubagem do contrato (D38).
- **Escopo — NÃO fazer:** não usar o serviço de peso cubado, que ainda responde 403.
- **Arquivos/objetos esperados:** `supabase/functions/rodonaves-api/index.ts`; `src/components/freight/RodonavesQuotation.tsx`; `src/hooks/logistics/useRodonavesTracking.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste confere `Packs` no corpo
  - [ ] Cotação de caixa grande e leve usa peso cubado
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-074, H1-230 → resolvido (E103)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E104 — Carregar as tabelas oficiais de códigos e cidades

- **Rastreio:** RTE-013–023, RTE-042 (E2) · 1.1–1.2, BRP-014 a 015 (E3)
- **Onda / ordem:** Onda 5 · depois de E099 · paralelizável com E101, E112
- **Objetivo de negócio:** evento de transportadora vira status certo, e CEP não some por falta de cidade.
- **Tipo:** banco (dado) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D14 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-013–023: Tabelas existem e são usadas; falta carga: 113 códigos Proceda, StepCodes e 670+ CityIds [migrations 20261207210000 a 20261207224000; codigos_rastreio com 26 códigos e rte_city_ids com 3]
  - RTE-042: CityId resolvido e 99999 barrado; falta registrar o CEP sem CityId para tratamento (DDL) [supabase/functions/rodonaves-api/index.ts:2333-2410 cache rte_city_ids; rodonaves-quotation.ts:50 recusa 99999]
  - 1.1–1.2: Pedir à RTE a tabela oficial de EventCode/Proceda e conferir os 26 códigos cadastrados [spec tracking 1.27.3 traz eventCode como texto livre, sem enum]
  - BRP-014 a 015: 015 feita (modal, tipo, cubagem, limite por modal); falta carregar o dicionário Braspress em codigos_rastreio [migration 20261213140000; codigos_rastreio só é gravada por rodonaves-api:4064]
- **Escopo — fazer:**
  1. Carga idempotente dos códigos de evento, etapas e cidades recebidos da Rodonaves e, quando houver resposta real, da Braspress.
  2. Registrar CEP sem cidade para tratamento.
- **Escopo — NÃO fazer:** não inventar código: só o que constar da lista oficial.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/migrations/20261207223000_rte_city_ids.sql`; `supabase/migrations/20261207213000_codigos_rastreio.sql`; `supabase/functions/rodonaves-api/index.ts`; `supabase/functions/_shared/rodonaves-events.ts`; `supabase/functions/_shared/braspressTracking.ts`; `supabase/functions/_shared/carrierDicionarioCodigos.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Contagem carregada = contagem da lista oficial
  - [ ] CEP sem cidade gera registro, não erro silencioso
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E104)
- **Evidência a anexar no fechamento:** link da PR, aprovação, backup e consultas de antes e depois.
- **Rollback:** restaurar as linhas do backup registrado e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E105 — Corrigir os campos da tela Coletas Avançadas

- **Rastreio:** #31 (A) · RTE-075, RTE-082 (E2) · H1-113, H1-117 (H1)
- **Onda / ordem:** Onda 5 · depois de E061 · paralelizável com E099, E101, E112
- **Objetivo de negócio:** reagendar, cancelar e ver datas deixam de falhar sempre.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #31: Em Coletas Avançadas o Executar segue enviando {protocol, action, newDate}; a edge lê pickupId/writeoffId [src/components/rodonaves/RTEAdvancedPickup.tsx:108; edge lê pickupId (:2832); RTEPickupActions já envia certo]
  - RTE-075: Datas por endereço enviam senderZipCode/weight e a edge lê cep/city; falta hasScheduledPickup [src/components/rodonaves/RTEAdvancedPickup.tsx:100-104 x rodonaves-api:2763-2780]
  - RTE-082: Diálogo com motivo pronto; Coletas Avançadas ainda manda campos trocados e a reposição automática está desligada [RTEPickupOcorrenciaDialog.tsx; src/components/rodonaves/RTEAdvancedPickup.tsx:108]
  - H1-113: Por protocolo funciona; por endereço os campos enviados não são os que a edge lê [src/components/rodonaves/RTEAdvancedPickup.tsx:100-104 senderZipCode/recipientZipCode x cep/city na edge]
  - H1-117: Correto no detalhe da coleta; a aba Gerenciar de Coletas Avançadas segue com campos trocados [src/components/rodonaves/RTEPickupActions.tsx:245 corpo certo]
- **Escopo — fazer:**
  1. Em `RTEAdvancedPickup.tsx`, enviar os nomes que `rodonaves-api` lê (`pickupId`, `writeoffId`, `cep`, `city`), como o detalhe da coleta já faz.
- **Escopo — NÃO fazer:** não duplicar a lógica: reusar o hook do detalhe.
- **Arquivos/objetos esperados:** `src/components/rodonaves/RTEAdvancedPickup.tsx`; `supabase/functions/rodonaves-api/index.ts`; `src/components/rodonaves/RTEPickupActions.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste confere os campos das 3 ações
  - [ ] `grep -n "senderZipCode" src/components/rodonaves/RTEAdvancedPickup.tsx` → 0 ocorrências
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: consultar datas por endereço devolve lista (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E105)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E106 — Só recarregar depois da resposta e desligar botão sem permissão da Rodonaves

- **Rastreio:** #4, A-20 (A) · H1-116, H1-118, H1-126, H1-115, H1-121 (H1) · UI-GestaoRodonaves-02 (C) · RTE-095 (E2)
- **Onda / ordem:** Onda 5 · depois de E105 · paralelizável com E099, E101, E112
- **Objetivo de negócio:** a tela não mostra coleta cancelada antes da confirmação.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #4: Diálogo existe; onActionComplete ainda roda antes da resposta da RTE em cancelar e reagendar [src/components/rodonaves/RTEPickupActions.tsx:84-91 confirm() antes de cancelar]
  - H1-116: Diálogo de confirmação existe; faltam motivo obrigatório, flag, status em coletas e aguardar a resposta [src/components/rodonaves/RTEPickupActions.tsx:77-94]
  - H1-118: Decisão registrada de não usar; os botões Reenviar Express e Coleta Automática seguem na tela [src/components/rodonaves/RTEAdvancedPickup.tsx:80 e :91; plano etapas 083 e 084 (não expor)]
  - H1-126: Hook barra ação sem escopo com aviso; falta desabilitar botões em coleta, pedidos e autoatendimento [useRodonavesTracking.tsx:206 canDispatch; src/components/rodonaves/RTEAdvancedPickup.tsx]
  - A-20: onActionComplete roda logo após disparar a mutation (cancelar, reagendar, criar por cotação); levar ao onSuccess [src/components/rodonaves/RTEPickupActions.tsx:91,106,143]
  - UI-GestaoRodonaves-02: onActionComplete ainda roda logo após mutate: cancelar, reagendar e criar recarregam a lista antes da resposta. Chamar no onSuccess [src/components/rodonaves/RTEPickupActions.tsx:90-91, 101-106, 137-143]
  - mais 3 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Mover `onActionComplete` para o sucesso da chamada e exigir motivo no cancelamento.
  2. Consultar a matriz de capacidades e desabilitar com explicação as ações que a Rodonaves bloqueia.
  3. Remover Reenviar Express e Coleta Automática, já decididos como não usar.
- **Escopo — NÃO fazer:** não chamar endpoint bloqueado para testar.
- **Arquivos/objetos esperados:** `src/components/rodonaves/RTEPickupActions.tsx`; `src/components/rodonaves/RTESelfAttendance.tsx`; `src/components/rodonaves/RTEAdvancedPickup.tsx`; `src/hooks/logistics/useRodonavesTracking.tsx`; `supabase/functions/rodonaves-api/index.ts`; `src/components/rodonaves/RTEOrdersPanel.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: falha da Rodonaves não recarrega nem mostra sucesso
  - [ ] Botões bloqueados aparecem desabilitados com o motivo
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: tela de coleta sem os dois botões removidos (captura ou log)
  - [ ] Inventário atualizado: #4, H1-116, H1-118, H1-126, A-20, UI-GestaoRodonaves-02 → resolvido (E106)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E107 — Gravar toda coleta Rodonaves e traduzir o status

- **Rastreio:** RTE-076, RTE-079 (E2) · H1-112, H1-114 (H1)
- **Onda / ordem:** Onda 5 · depois de E104, E106 · paralelizável com E101, E112
- **Objetivo de negócio:** a coleta pedida aparece na lista e muda de status sozinha.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D14 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-076: No detalhe da coleta há flag e gravação; a aba Coleta das cotações avançadas cria sem flag e sem coletaId [RTEPickupActions.tsx:59; rodonaves-api:2010]
  - RTE-079: Cron consulta e grava motorista e placa; falta atualizar o status da coleta [_shared/coletasConsultaRte.ts; supabase/functions/rodonaves-api/index.ts:1951 consultarColetasDoDia]
  - H1-112: Valida antes de enviar; a coleta manual não manda coletaId, então nada vai para coletas, e não tem flag [src/components/rodonaves/RTEAdvancedPickup.tsx:51-75 validarColetaManual, corpo sem coletaId]
  - H1-114: Cron consulta a cada 3 h; falta traduzir para o status de coletas [supabase/functions/rodonaves-api/index.ts:1951; _shared/coletasConsultaRte.ts]
- **Escopo — fazer:**
  1. Exigir `coletaId` e flag nas duas telas que criam coleta sem registro.
  2. O job converte o status da Rodonaves para o da coleta com a tabela oficial.
- **Escopo — NÃO fazer:** não criar coleta real em teste automatizado.
- **Arquivos/objetos esperados:** `supabase/functions/rodonaves-api/index.ts`; `src/components/rodonaves/RTEAdvancedQuotation.tsx`; `src/components/rodonaves/RTEPickupActions.tsx`; `supabase/functions/_shared/coletasConsultaRte.ts`; `src/components/rodonaves/RTEAdvancedPickup.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Criar coleta pela aba avançada grava em `coletas_transportadora`
  - [ ] Retorno simulado atualiza o status
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E107)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
