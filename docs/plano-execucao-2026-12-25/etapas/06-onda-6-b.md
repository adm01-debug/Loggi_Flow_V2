# Onda 6: Braspress, Lalamove e Melhor Envio saem do meio do caminho

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E127 — Criar e cancelar pedido Lalamove pela tela

- **Rastreio:** M-08 (A) · H1-023, H1-133, H1-134 (H1) · RTE-121, RTE-127 (E2)
- **Onda / ordem:** Onda 6 · depois de E115, E126 · paralelizável com E121, E123, E124, E134
- **Objetivo de negócio:** moto urgente chamada sem sair do sistema.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D31 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - M-08, H1-134: cancelOrder segue sem chamador: falta botão com confirmação [src/hooks/logistics/useLalamoveOrders.tsx:118; grep em src sem uso fora do hook]
  - H1-023: Coleta do tipo lalamove só rotula; não cria o pedido na Lalamove [PickupDialog.tsx:555; createOrder sem chamador (useLalamoveOrders.tsx:66)]
  - H1-133: createOrder sem botão, sem idempotência; e a edge devolve HTTP 200 com error, que o hook trata como pedido criado [src/hooks/logistics/useLalamoveOrders.tsx:66; lalamove-api/index.ts (rota create_order)]
  - RTE-121: createOrder não tem tela que o chame e lalamove-api cria pedido sem idempotência [src/hooks/logistics/useLalamoveOrders.tsx:66,134; só CotacaoMultiCanal usa o hook, para cotar]
  - RTE-127: cancelOrder sem consumidor na tela; sem recotar motorista lento nem registrar custo [src/hooks/logistics/useLalamoveOrders.tsx:118,136; grep em src só acha o próprio hook]
- **Escopo — fazer:**
  1. Botão na coleta do tipo Lalamove com preço, confirmação e cancelamento, usando `useLalamoveOrders.tsx`.
- **Escopo — NÃO fazer:** não chamar sem confirmação do valor.
- **Arquivos/objetos esperados:** `src/hooks/logistics/useLalamoveOrders.tsx`; `src/components/coletas/PickupDetailsDialog.tsx`; `supabase/functions/lalamove-api/index.ts`; `src/components/coletas/PickupDialog.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: erro do parceiro não mostra sucesso
  - [ ] Clique duplo cria 1 pedido
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: criar e cancelar 1 pedido em sandbox (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E127)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E128 — Trazer posição, motorista e comprovante da Lalamove

- **Rastreio:** RTE-124, RTE-125, RTE-126 (E2)
- **Onda / ordem:** Onda 6 · depois de E126 · paralelizável com E121, E123, E124, E134
- **Objetivo de negócio:** o cliente vê onde está e quem entregou.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - RTE-124: Falta tratar mudança de preço e gravar em eventos_rastreio [supabase/functions/lalamove-webhook/index.ts:246-330: status, posição, motorista, cancelado e expirado]
  - RTE-125: Webhook grava 0,0 sem posição; motorista não vai para a coleta nem para a página pública [supabase/functions/lalamove-webhook/index.ts:257 e :295 usam || 0]
  - RTE-126: Sem foto ou assinatura da Lalamove no Storage nem recebedor preenchido [supabase/functions/lalamove-webhook/index.ts não lê comprovante]
- **Escopo — fazer:**
  1. `lalamove-webhook` grava em `eventos_rastreio`, trata mudança de preço, não grava posição vazia como 0,0 e guarda foto ou assinatura no Storage.
- **Escopo — NÃO fazer:** não expor telefone do motorista na página pública.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-webhook/index.ts`; `src/pages/RastreamentoMotorista.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Evento sem posição não grava coordenada
  - [ ] Comprovante de teste aparece na entrega
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: RTE-124, RTE-125, RTE-126 → resolvido (E128)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E129 — Sugerir veículo, agendar e somar o custo real da Lalamove

- **Rastreio:** RTE-120, RTE-122, 123, RTE-128, RTE-130 (E2) · H1-139 (H1)
- **Onda / ordem:** Onda 6 · depois de E127 · paralelizável com E118, E124, E134, E135
- **Objetivo de negócio:** entrega urgente no veículo certo, com o custo todo.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-120: Sem sugestão de veículo; o padrão é sempre MOTORCYCLE [supabase/functions/lalamove-api/index.ts:145; src/hooks/logistics/useLalamoveOrders.tsx:55]
  - RTE-122, 123: Sem pedido agendado, várias paradas, rota otimizada ou rateio [grep scheduleAt vazio; src/pages/CotacaoMultiCanal.tsx:481 envia só 2 paradas]
  - RTE-128: Sem registro de gorjeta, prioridade e espera nem soma no custo real [grep gorjeta e priority_fee vazio em src e supabase]
  - RTE-130: Sem regra de quando usar Lalamove (urgente, mesma cidade, até X kg) [_shared/regrasPreferencia.ts só trata cliente e produto]
  - H1-139: Agendamento, paradas, veículo, gorjeta, comprovante e regra de uso sem código [supabase/functions/lalamove-api/index.ts: só cotar, criar, consultar e cancelar]
- **Escopo — fazer:**
  1. Veículo por peso e volume; agendamento; várias paradas; gorjeta e espera no custo.
  2. Regra de quando oferecer Lalamove, com raio e peso de D38.
- **Escopo — NÃO fazer:** não otimizar rota com provedor pago.
- **Arquivos/objetos esperados:** `src/hooks/logistics/useLalamoveOrders.tsx`; `supabase/functions/lalamove-api/index.ts`; `src/pages/CotacaoMultiCanal.tsx`; `supabase/functions/smart-carrier-selection/index.ts`; `supabase/functions/_shared/motorMulticanal.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: 30 kg não sugere moto
  - [ ] Pedido de 3 paradas em sandbox
  - [ ] Custo gravado = preço + extras
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E129)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E130 — Guardar compras, estornos e reversas do Melhor Envio

- **Rastreio:** H1-146, H1-149 (H1) · RTE-129, RTE-138, RTE-142 (E2)
- **Onda / ordem:** Onda 6 · depois de E086 · paralelizável com E118, E123, E124, E135
- **Objetivo de negócio:** etiqueta comprada e cancelada entra na conta.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-146: Cancela a etiqueta e não grava o estorno em lugar nenhum [MEEtiquetasPanel.tsx:113; melhor-envio-api:257]
  - H1-149: Compras do ME não são gravadas nem conciliadas [nenhuma escrita de pedido ME no banco (useMelhorEnvio.tsx:149 só chama a API)]
  - RTE-129: Fatura genérica casa por CT-e/NF-e, que a Lalamove não tem; falta casar por orderId [src/pages/FaturasTransportadora.tsx:398-420; itens_fatura sem id de pedido Lalamove]
  - RTE-138: Cancela com confirmação; não registra estorno nem mostra o prazo de cancelamento [src/components/melhorenvio/MEEtiquetasPanel.tsx:111; grep estorno vazio no ME]
  - RTE-142: Sem extrato de compras e estornos, ligação ao pedido ou diferença de peso do ME [grep estorno vazio; nenhuma ação de extrato em melhor-envio-api]
- **Escopo — fazer:**
  1. Gravar compra, cancelamento e estorno ligados à entrega; mostrar o prazo de cancelamento.
  2. Conciliar Lalamove e Melhor Envio pelo número do pedido.
- **Escopo — NÃO fazer:** não importar histórico antigo.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/components/melhorenvio/MEEtiquetasPanel.tsx`; `src/pages/FaturasTransportadora.tsx`; `src/hooks/logistics/useMelhorEnvio.tsx`; `src/lib/faturas/fatura.ts`; `supabase/functions/melhor-envio-api/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Compra e cancelamento em sandbox geram 2 lançamentos
  - [ ] Conciliação casa pelo número do pedido
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E130)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E131 — Completar a compra e a etiqueta no Melhor Envio

- **Rastreio:** H1-143, H1-144, H1-147, H1-148 (H1) · RTE-135, RTE-137, RTE-140, RTE-141 (E2)
- **Onda / ordem:** Onda 6 · depois de E021, E130 · paralelizável com E121, E123, E124, E135
- **Objetivo de negócio:** compra sem saldo, sem nota ou na agência errada é barrada antes de pagar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D31 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-144: Selecionar todas e imprimir em lote funciona; falta ZPL [MEEtiquetasPanel.tsx:77,222; melhor-envio-api imprimirEtiquetas só tem mode]
  - H1-147: Lista agências, mas não guarda agência padrão nem a manda no carrinho [METransportadorasPanel.tsx:30-38; melhor-envio-api:290]
  - H1-148: O carrinho não envia a chave da NF-e [grep invoice/chave_nfe vazio em src/components/melhorenvio]
  - RTE-135: Impressão em lote existe; falta ZPL e etiqueta ligada ao volume [src/components/melhorenvio/MEEtiquetasPanel.tsx:77; grep ZPL vazio]
  - RTE-137: Compra não consulta saldo antes; sem alerta de mínimo nem bloqueio [src/components/melhorenvio/MECarrinhoPanel.tsx:129; saldoUsuario só em MEUsuarioPanel.tsx]
  - RTE-140: Lista agências por UF e cidade; falta agência padrão por serviço e exibir na etiqueta [src/components/melhorenvio/METransportadorasPanel.tsx:19-35; grep agencia_padrao vazio]
  - mais 1 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Conferir saldo e avisar mínimo; exigir a chave da nota; agência padrão por serviço; opção ZPL na impressão.
- **Escopo — NÃO fazer:** não automatizar compra (próxima etapa).
- **Arquivos/objetos esperados:** `src/components/melhorenvio/MECarrinhoPanel.tsx`; `supabase/functions/melhor-envio-api/index.ts`; `src/components/melhorenvio/MEEtiquetasPanel.tsx`; `src/components/melhorenvio/METransportadorasPanel.tsx`; `src/components/melhorenvio/MECartDialog.tsx`; `src/components/melhorenvio/MECartValidation.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: sem saldo ou sem chave a compra não é enviada
  - [ ] Etiqueta ZPL abre no visualizador
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: compra em sandbox com nota e agência (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E131)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E132 — Comprar a etiqueta sozinho no despacho, se autorizado

- **Rastreio:** RTE-134 (E2)
- **Onda / ordem:** Onda 6 · depois de E115, E131 · paralelizável com E121, E123, E124, E135
- **Objetivo de negócio:** menos cliques na expedição, com teto de gasto.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D31 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-134: Carrinho, compra e etiqueta manuais; falta automação, idempotência, flag e guardar o id da etiqueta [src/components/melhorenvio/MECarrinhoPanel.tsx:129 comprarFretes por seleção manual]
- **Escopo — fazer:**
  1. Compra atrás de flag, com chave contra repetição, limite por valor e registro do número da etiqueta.
- **Escopo — NÃO fazer:** não ligar em produção sem D31.
- **Arquivos/objetos esperados:** `src/components/melhorenvio/MECarrinhoPanel.tsx`; `supabase/functions/melhor-envio-api/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Flag desligada → nada comprado
  - [ ] Em sandbox, 1 despacho = 1 etiqueta
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: RTE-134 → resolvido (E132)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E133 — Receber o rastreio do Melhor Envio

- **Rastreio:** H1-145 (H1) · RTE-136 (E2)
- **Onda / ordem:** Onda 6 · depois de E097 · paralelizável com E121, E123, E124, E135
- **Objetivo de negócio:** Correios e Jadlog via Melhor Envio atualizam sozinhos.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D31 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-145: O painel grava client_webhooks (saída), não registra no ME, e nenhuma edge recebe evento do Melhor Envio [MEWebhookPanel.tsx:58; sem function melhor-envio-webhook em supabase/functions]
  - RTE-136: Painel grava webhook de saída; nada recebe evento do ME nem há cron de rastrearEnvios [src/components/melhorenvio/MEWebhookPanel.tsx:25-36 usa client_webhooks]
- **Escopo — fazer:**
  1. Edge com assinatura verificada que grava em `eventos_rastreio`, e job de reserva.
  2. O dono registra o endereço no aplicativo do Melhor Envio.
- **Escopo — NÃO fazer:** não reaproveitar o painel de webhooks de saída.
- **Arquivos/objetos esperados:** `src/components/melhorenvio/MEWebhookPanel.tsx`; `supabase/functions/melhor-envio-api/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Evento assinado de teste atualiza o envio
  - [ ] Assinatura inválida → 401
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-145, RTE-136 → resolvido (E133)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E134 — Ligar a devolução do Melhor Envio à logística reversa

- **Rastreio:** RTE-139 (E2) · H1-050 (H1)
- **Onda / ordem:** Onda 6 · depois de E130, E133 · paralelizável com E127, E128, E129, E135
- **Objetivo de negócio:** devolução tem etiqueta, link para o cliente e acompanhamento.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - RTE-139: Reversa do ME só pelo carrinho; sem ligação com logistica_reversa, link ao cliente ou rastreio da volta [melhor-envio-api/index.ts:179; LogisticaReversa.tsx não usa o Melhor Envio]
  - H1-050: A reversa do ME vai ao carrinho sem gravar vínculo em logistica_reversa [supabase/functions/melhor-envio-api/index.ts:176-180; nenhuma escrita em MECarrinhoPanel.tsx]
- **Escopo — fazer:**
  1. Compra de etiqueta reversa vinculada a `logistica_reversa`, com link e rastreio da volta.
- **Escopo — NÃO fazer:** não enviar mensagem ao cliente sem o canal aprovado.
- **Arquivos/objetos esperados:** `src/components/melhorenvio/MECarrinhoPanel.tsx`; `src/pages/LogisticaReversa.tsx`; `src/hooks/logistics/useLogisticaReversaReal.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Reversa em sandbox mostra etiqueta e status da volta
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: RTE-139, H1-050 → resolvido (E134)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E135 — Manter as demais transportadoras no canal manual até haver contrato

- **Rastreio:** BRP-145, BRP-146 a 150, BRP-143, BRP-151, BRP-152 a 154, BRP-155, BRP-156, BRP-157, BRP-158 a 161, BRP-162, BRP-163 a 165, BRP-166, BRP-167 a 169 (E3) · H1-153, H1-154, H1-152, H1-172 (H1) · RTE-143–152 (E2)
- **Onda / ordem:** Onda 6 · depois de E045 · paralelizável com E131, E132, E133, E134
- **Objetivo de negócio:** ninguém gasta engenharia em integração sem contrato.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D16 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - BRP-145, BRP-151, BRP-157…: Confirmar contrato e acesso à API [nenhum adaptador correios em carrierRegistry.ts:503-510]
  - BRP-146 a 150, H1-153, H1-154: Sem adaptador: preço/prazo, etiqueta, rastro, coleta e faturas dependem do contrato; hoje só via Melhor Envio [nenhum slug correios em DEFAULT_CARRIER_ADAPTERS (carrierRegistry.ts:503)]
  - BRP-143: Dono confirmar transportadoras ativas e volume de cada uma [sem lista registrada no repo]
  - BRP-152 a 154, BRP-155, BRP-156…: Sem adaptador nem tela própria; só começa depois do contrato [nenhum slug Jadlog em carrierRegistry.ts:503-510]
  - BRP-158 a 161: Adaptador depende do acesso; o canal manual genérico (e-mail e leitura por IA) já atende a 161 [carrierRegistry.ts:503-510 sem jamef; CotacaoMultiCanal.tsx:905 envia e-mail]
  - H1-152: Adaptador e operações da Total Express não existem; as 5 transportadoras seguem marcadas como homologadas [plano RTE 143, 144, 146-148 e 150-152 em aberto; banco: api_disponivel = homologada = true]
  - mais 2 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Registrar em ADR o estado de Total Express, Correios, Jadlog, Jamef, Azul Cargo e Loggi: contrato, credencial e volume.
  2. Para cada contrato confirmado, abrir plano próprio usando o contrato de adaptador já existente.
- **Escopo — NÃO fazer:** não escrever adaptador sem credencial de teste.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/carrierRegistry.ts`; `supabase/functions/_shared/carrierAdapter.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] ADR na `main` com as 6 linhas preenchidas
  - [ ] Nenhuma das 6 marcada com API no cadastro sem credencial
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E135)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E136 — Verificar a Onda 6 em produção

- **Rastreio:** BRP-144, H1-160, H1-133, H1-145, #10 e os demais IDs da onda
- **Onda / ordem:** Onda 6 · depois de E117–E135 · sequencial
- **Objetivo de negócio:** confirmar cada parceiro ligado com 1 envio real.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** fecha a onda; os IDs são os das etapas E117–E135.
- **Escopo — fazer:**
  1. Para cada parceiro ativo, seguir 1 envio do preço ao comprovante.
- **Escopo — NÃO fazer:** não corrigir aqui.
- **Arquivos/objetos esperados:** `supabase/seed.sql`; `supabase/migrations/20261218020000_cron_braspress_sync.sql`; `supabase/migrations/20261218021000_get_public_tracking_events.sql`; `supabase/functions/braspress-sync/index.ts`; `src/hooks/logistics/useLalamoveOrders.tsx`; `supabase/functions/lalamove-api/index.ts`
- **Checklist de conclusão:**
  - [ ] Para cada parceiro: ativo com prova ou bloqueado com a decisão que falta
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E137 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
