# Onda 5: cotar, coletar e rastrear pela Rodonaves funciona nas bordas, e o motor de frete usa dado real

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E108 — Mostrar o comprovante que já foi baixado

- **Rastreio:** H1-110, H1-111 (H1)
- **Onda / ordem:** Onda 5 · depois de E061 · paralelizável com E099, E101, E112
- **Objetivo de negócio:** comprovante a um clique para o cliente.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-110: Sync já grava comprovante_entrega_url; a tela ainda lê ImageBase64 e o spec devolve image [src/components/rodonaves/RTEDeliveryReceipts.tsx:84-88; spec DeliveryReceiptResponse.image; rodonaves-api:2199]
  - H1-111: Baixar por Protocolos funciona; Download em Lote manda body.protocolNumber e cai em local [src/components/rodonaves/RTEDeliveryReceipts.tsx:215 certo e :222 errado; rodonaves-api:1760 lê p.protocols]
- **Escopo — fazer:**
  1. `RTEDeliveryReceipts.tsx` lê o campo que a API devolve e o arquivo já guardado; o lote usa a busca por protocolo que funciona.
- **Escopo — NÃO fazer:** não usar o lote nativo (403).
- **Arquivos/objetos esperados:** `src/components/rodonaves/RTEDeliveryReceipts.tsx`; `supabase/functions/rodonaves-api/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste com resposta gravada abre a imagem
  - [ ] Lote de 3 protocolos baixa 3 arquivos
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: abrir 1 comprovante real (captura ou log)
  - [ ] Inventário atualizado: H1-110, H1-111 → resolvido (E108)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E109 — Gerar o protocolo só da cotação escolhida, no fechamento

- **Rastreio:** RTE-041, RTE-154 (E2) · H1-104, H1-101 (H1)
- **Onda / ordem:** Onda 5 · depois de E061, E080 · paralelizável com E099, E101, E112
- **Objetivo de negócio:** cada pedido fechado tem um protocolo, e só um.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D30 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-041: Falta o gatilho no fechamento do pedido; gera-cotacao está travada como instável na RTE [_shared/cotacaoFechamento.ts valida e grava protocolo; src/lib/rodonaves/capabilities.ts:154 status instavel]
  - RTE-154: Simulação não gera protocolo; falta a cotação definitiva da escolhida no fechamento [supabase/functions/rodonaves-api/index.ts:3543 quotation só simula]
  - H1-104: Validação e gravação do protocolo prontas; botão travado pelo erro da RTE e sem gatilho no fechamento [src/components/rodonaves/RTEAdvancedQuotation.tsx:426 blocked(generate-quotation)]
  - H1-101: Simulação e geração com protocolo existem, e o fechamento é validado; falta amarrar protocolo só à cotação escolhida do pedido fechado [rodonaves-api/index.ts:2325,2437; cotacaoFechamento.ts:1-20; etapa 154 sem marca no plano]
- **Escopo — fazer:**
  1. Ligar a geração à transição definida em D30; manter atrás de flag até a Rodonaves corrigir a instabilidade relatada.
- **Escopo — NÃO fazer:** não gerar protocolo ao simular.
- **Arquivos/objetos esperados:** `src/components/rodonaves/RTEAdvancedQuotation.tsx`; `supabase/functions/rodonaves-api/index.ts`; `src/lib/rodonaves/capabilities.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Fechamento de teste gera 1 protocolo
  - [ ] Simulação não gera nenhum
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E109)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E110 — Descobrir sozinho quando a Rodonaves liberar um serviço

- **Rastreio:** RTE-110, RTE-112 (E2)
- **Onda / ordem:** Onda 5 · depois de E060, E099 · paralelizável com E101, E112
- **Objetivo de negócio:** função bloqueada volta no dia em que for liberada.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - RTE-110: canDispatchCom existe sem consumidor; falta teste diário dos endpoints 403 e aviso quando liberar [src/lib/rodonaves/actionScope.ts:101; grep fora dele e dos testes vazio]
  - RTE-112: Sem cron semanal em /api/objects nem comparação com o retrato anterior [grep api/objects vazio em supabase e src]
- **Escopo — fazer:**
  1. Job diário que testa em leitura os serviços 403 e job semanal que compara a lista de objetos; mudança atualiza a matriz e avisa a equipe.
- **Escopo — NÃO fazer:** não testar serviço que grava.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/functions/rodonaves-api/index.ts`; `src/lib/rodonaves/actionScope.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Mudança simulada de 403 para 200 gera 1 aviso
  - [ ] Job aparece em `cron.job`
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: RTE-110, RTE-112 → resolvido (E110)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E111 — Ligar as funções da Rodonaves conforme a liberação

- **Rastreio:** O-27 (A) · 02-11 (B) · RTE-046, RTE-070, RTE-071, RTE-072, RTE-080, RTE-090, RTE-095, RTE-097, RTE-108, RTE-180, 181, RTE-183, 184 (E2) · H1-115, H1-119, H1-121, H1-122, H1-131 (H1)
- **Onda / ordem:** Onda 5 · depois de E110 · paralelizável com E101, E112
- **Objetivo de negócio:** cadastro, valor cobrado, comprovante em lote e troca eletrônica de arquivos passam a existir.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D14 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - O-27: Cadastro de cliente e endereço na RTE segue 403; tela travada pela matriz [src/lib/rodonaves/capabilities.ts:201-221 bloqueado; RTECustomerManager usa a matriz]
  - 02-11: Ações de cliente seguem 403 na RTE [src/lib/rodonaves/capabilities.ts:201-221 status bloqueado]
  - RTE-046: Fator sai do cadastro; peso-cubado segue 403 e falta reconsulta semanal [supabase/functions/rodonaves-api/index.ts:2485-2527 lê transportadoras.fator_cubagem (#1213)]
  - RTE-070: Lote nativo e ZIP seguem 403; busca um a um (5 em paralelo) funciona por protocolos [supabase/functions/rodonaves-api/index.ts:1759-1840 withFallback e mapWithLimit(5)]
  - RTE-071: Comprovante de ocorrência 403; falta anexar a imagem à ocorrência [src/lib/rodonaves/capabilities.ts:127-133 bloqueado]
  - RTE-072: deliveryInformation 403; destino vem só dos steps e a unidade não aparece no detalhe [supabase/functions/rodonaves-api/index.ts:1731 withFallback para tracking-steps]
  - mais 12 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Para cada serviço liberado, tirar o bloqueio na matriz, ligar a tela já existente e gravar o resultado.
  2. EDI só se D14 confirmar o contrato.
  3. Abrir 1 PR por serviço liberado e registrar aqui.
- **Escopo — NÃO fazer:** não começar serviço ainda em 403.
- **Arquivos/objetos esperados:** `supabase/functions/rodonaves-api/index.ts`; `src/lib/rodonaves/capabilities.ts`; `supabase/functions`; `src/components/rodonaves/RTEDeliveryReceipts.tsx`; `src/components/rodonaves/RTEPickupActions.tsx`; `src/components/rodonaves/RTESelfAttendance.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Cada serviço liberado: chamada real 200 registrada
  - [ ] Cada serviço não liberado: segue marcado como bloqueado com data do último teste
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E111)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E112 — Gerar a etiqueta padrão Rodonaves

- **Rastreio:** RTE-177, 178, RTE-179 (E2) · H1-130 (H1)
- **Onda / ordem:** Onda 5 · depois de E099 · paralelizável com E110, E111, E113, E114
- **Objetivo de negócio:** volume sai etiquetado do sistema, sem retrabalho na filial.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D14 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-177, 178: Sem gerador CODE-128C nem setor e filial na etiqueta [grep code128 só em QRScannerModal.tsx (leitor); malha_cep já guarda setor]
  - RTE-179: Homologar a etiqueta com a RTE; o gerador ainda não existe [plano etapa 179 aberta; sem gerador CODE-128]
  - H1-130: Sem gerador de etiqueta CODE-128 [grep JsBarcode vazio; QRScannerModal.tsx só lê]
- **Escopo — fazer:**
  1. Gerador CODE-128C com remetente, nota e volume; setor e filial vêm da malha.
  2. Enviar amostra para homologação.
- **Escopo — NÃO fazer:** não substituir a etiqueta atual antes da homologação.
- **Arquivos/objetos esperados:** `src/components/shipping`; `supabase/functions/_shared/malhaCep.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Leitura do código de barras devolve os dados de entrada
  - [ ] Homologação da Rodonaves registrada
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: imprimir 1 etiqueta de teste (captura ou log)
  - [ ] Inventário atualizado: RTE-177, 178, RTE-179, H1-130 → resolvido (E112)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E113 — Abrir ocorrência sem repetir, fechar sozinha e contar feriados

- **Rastreio:** H1-034, H1-123 (H1)
- **Onda / ordem:** Onda 5 · depois de E061 · paralelizável com E099, E101, E112
- **Objetivo de negócio:** a fila de problemas mostra só o que está aberto.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-034: O cron da RTE não repete e a Braspress fecha sozinha; faltam dedupe no rodonaves-webhook, fechar a da RTE e definir responsável [rodonaves-api:4204-4212 deduplica; rodonaves-webhook:262 insere direto]
  - H1-123: Execução e gravação automáticas no sync; faltam feriados móveis e do destino [_shared/diasUteis.ts:10-11 só feriados nacionais fixos; supabase/functions/rodonaves-api/index.ts:3025]
- **Escopo — fazer:**
  1. Evitar repetição em `rodonaves-webhook`, fechar a ocorrência quando o envio normaliza (como a Braspress já faz).
  2. Incluir feriados móveis e do destino em `diasUteis.ts`.
- **Escopo — NÃO fazer:** não mudar o prazo de resposta.
- **Arquivos/objetos esperados:** `supabase/functions/rodonaves-webhook/index.ts`; `supabase/functions/rodonaves-api/index.ts`; `supabase/functions/_shared/ocorrenciasAutomaticas.ts`; `supabase/functions/_shared/diasUteis.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Mesmo evento 2 vezes → 1 ocorrência
  - [ ] Teste: Sexta-feira Santa não conta como dia útil
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-034, H1-123 → resolvido (E113)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E114 — Registrar e poder desligar todas as chamadas de transportadora

- **Rastreio:** H1-170, H1-171 (H1) · RTE-194 (E2)
- **Onda / ordem:** Onda 5 · depois de E001 · paralelizável com E099, E101, E112
- **Objetivo de negócio:** dá para ver a falha de ontem e desligar um parceiro com problema.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-170: carrier_api_calls só recebe chamadas do gateway e do braspress-sync; RTE, ME e Lalamove chamadas direto não registram [registrarChamadaDeTransportadora só em carrier-gateway e braspress-sync (grep)]
  - H1-171: Flags carrier:* só valem no gateway e no braspress-sync; as edges diretas de RTE, ME e Lalamove não as consultam [bloqueioDeOperacao só em carrierGateway.ts e braspress-sync (grep)]
  - RTE-194: Painel por operação só cobre gateway e Braspress; falta registrar a RTE, alertar sync parado e marcar no Sentry [useCarrierApiCalls.ts; useSaudeDoSync.ts:38 padrão braspress; _shared sem Sentry]
- **Escopo — fazer:**
  1. `rodonaves-api`, `lalamove-api` e Melhor Envio gravam em `carrier_api_calls` e respeitam `carrier:*`.
  2. Alerta quando o sync parar e marca da transportadora no Sentry.
- **Escopo — NÃO fazer:** não reescrever as edges para dentro do gateway.
- **Arquivos/objetos esperados:** `supabase/functions/rodonaves-api/index.ts`; `supabase/functions/melhor-envio-api/index.ts`; `supabase/functions/lalamove-api/index.ts`; `supabase/functions/_shared/carrierApiCalls.ts`; `src/hooks/logistics/useSaudeDoSync.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] 1 chamada de cada gera 1 linha
  - [ ] Flag desligada → 503 com motivo, sem chamar o parceiro
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-170, H1-171, RTE-194 → resolvido (E114)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E115 — Impedir coleta ou pedido em dobro por clique repetido

- **Rastreio:** RTE-029 (E2) · H1-169 (H1)
- **Onda / ordem:** Onda 5 · depois de E056, E114 · paralelizável com E099, E101, E112
- **Objetivo de negócio:** um clique duplo não gera dois fretes pagos.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - RTE-029: Tela chama rodonaves-api e lalamove-api direto, sem chave; no gateway a repetição dá 409 e não devolve a resposta [carrier-gateway/index.ts:297 usa claimIdempotencyKey; rodonaves-api e lalamove-api sem uso de idempotência]
  - H1-169: Guarda existe só no carrier-gateway; coleta/cotação em rodonaves-api e pedido em lalamove-api, usados pela tela, não têm [carrier-gateway/index.ts:237,296; grep idempot em rodonaves-api e lalamove-api = 0]
- **Escopo — fazer:**
  1. Usar `_shared/carrierIdempotency.ts` nas escritas de `rodonaves-api` e `lalamove-api`; repetição devolve a primeira resposta.
- **Escopo — NÃO fazer:** não aplicar a leituras.
- **Arquivos/objetos esperados:** `supabase/functions/rodonaves-api/index.ts`; `supabase/functions/lalamove-api/index.ts`; `supabase/functions/_shared/carrierIdempotency.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Mesma chave 2 vezes → 1 chamada ao parceiro e a mesma resposta
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: RTE-029, H1-169 → resolvido (E115)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E116 — Verificar a Onda 5 em produção

- **Rastreio:** H1-083, H1-164, #4, RTE-133, H1-169 e os demais IDs da onda
- **Onda / ordem:** Onda 5 · depois de E099–E115 · sequencial
- **Objetivo de negócio:** confirmar cotação, coleta e rastreio com pedido real.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** fecha a onda; os IDs são os das etapas E099–E115.
- **Escopo — fazer:**
  1. Rodar 3 pedidos reais Rodonaves do piloto e comparar preço, prazo e status com o portal da transportadora.
- **Escopo — NÃO fazer:** não corrigir aqui.
- **Arquivos/objetos esperados:** `supabase/functions/rodonaves-api/index.ts`; `supabase/functions/smart-carrier-selection/index.ts`; `supabase/functions/_shared/carrierRegistry.ts`; `src/hooks/logistics/useSmartCarrierSelection.tsx`; `src/components/rodonaves/RTEPickupActions.tsx`; `src/pages/CotacaoMultiCanal.tsx`
- **Checklist de conclusão:**
  - [ ] Diferença de preço cotado × portal registrada para os 3
  - [ ] Status igual ao do portal nos 3
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E117 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
