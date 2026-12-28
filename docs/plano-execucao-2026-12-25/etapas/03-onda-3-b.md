# Onda 3: o que deveria rodar sozinho passa a rodar, e alguém fica sabendo quando falha

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E067 — Mandar aviso no celular mesmo com o sistema fechado

- **Rastreio:** O-01 (A) · 05-06 (B) · F35 (D) · H2-130 (H2)
- **Onda / ordem:** Onda 3 · depois de E003, E063 · paralelizável com E068, E069, E070, E072
- **Objetivo de negócio:** quem está na rua recebe o alerta de atraso.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D39 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - O-01, 05-06: Push só sai do navegador com o app aberto e para o próprio usuário (SLA); nenhum evento de servidor chama push-send [src/hooks/notifications/slaPushEnvio.ts:28; SLAMonitorProvider em src/components/LazyProviders.tsx:29 (#1149)]
  - F35: Nenhum evento de servidor chama push-send; auth ainda cria o client com o JWT do usuário no lugar da apikey (risco de 401) [src/hooks/notifications/slaPushEnvio.ts:28]
  - H2-130: Push só sai do navegador (teste e SLA com o app aberto); nenhuma edge ou cron chama push-send com o app fechado [slaPushEnvio.ts:28; grep push-send em supabase/functions e migrations: sem chamador]
- **Escopo — fazer:**
  1. Corrigir a autenticação do cliente em `push-send` e chamá-la pelo servidor nos eventos escolhidos em D39.
- **Escopo — NÃO fazer:** não enviar dado pessoal do cliente no texto.
- **Arquivos/objetos esperados:** `supabase/functions/push-send/index.ts`; `src/hooks/notifications/slaPushEnvio.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Evento de teste gerado por job chega a um aparelho com o app fechado
  - [ ] Usuário sem inscrição não gera erro
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E067)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E068 — Respeitar as preferências de aviso no banco e confirmar exclusão no sino

- **Rastreio:** 06-07 (B) · H2-129, H2-127 (H2)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E062, E066, E067, E073
- **Objetivo de negócio:** quem desligou um aviso para de recebê-lo, e ninguém apaga por engano.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - 06-07, H2-129: Opção desligada só esconde no sino; as funções notify_* do banco seguem gravando a notificação sem olhar a preferência [supabase/migrations/20261118220000_fix_notif_type_enum_cast.sql:8-98]
  - H2-127: A página confirma, mas o sino do cabeçalho apaga em 1 clique; a exclusão é definitiva [src/pages/Notificacoes.tsx:357 (confirma); src/components/notifications/UserNotificationCenter.tsx:205]
- **Escopo — fazer:**
  1. As funções `notify_*` consultam a preferência antes de gravar.
  2. `UserNotificationCenter.tsx` pede confirmação ou oferece desfazer.
- **Escopo — NÃO fazer:** não apagar avisos antigos.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/hooks/notifications/useNotificationPreferences.tsx`; `src/components/notifications/UserNotificationCenter.tsx`; `src/hooks/notifications/useNotifications.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Tipo desligado não grava linha nova
  - [ ] Teste de componente cobre a confirmação
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 06-07, H2-129, H2-127 → resolvido (E068)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E069 — Salvar o alerta de custo como foi configurado

- **Rastreio:** H1-208 (H1) · H2-062 (H2) · UI-AlertasCusto-01 (C)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E066, E067, E073, E074
- **Objetivo de negócio:** o alerta que a pessoa cria é o que o sistema guarda.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-208: Tipo vira sempre global, nome e UF de origem são descartados e o valor vai para limite_mensal [AlertasCusto.tsx:183-200 tipoMap e createAlerta]
  - H2-062: Alerta salvo não é o configurado: tipo, nome e origem se perdem [AlertasCusto.tsx:183-200]
  - UI-AlertasCusto-01: Nome, estado de origem e tipo (máximo/mínimo/variação) seguem descartados: tudo vira 'global'. Criar colunas ou reduzir o formulário [src/pages/AlertasCusto.tsx:185-200; types.ts:117-130 não tem nome nem estado_origem]
- **Escopo — fazer:**
  1. Colunas para nome, UF de origem e tipo; `AlertasCusto.tsx` e `useCostAlerts.tsx` gravam e leem os campos.
- **Escopo — NÃO fazer:** não mudar o cálculo.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/AlertasCusto.tsx`; `src/hooks/logistics/useCostAlerts.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Salvar e reabrir o alerta traz os mesmos nome, UF, tipo e valor
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-208, H2-062, UI-AlertasCusto-01 → resolvido (E069)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E070 — Avaliar os alertas de custo no servidor

- **Rastreio:** H1-209 (H1) · H2-063 (H2)
- **Onda / ordem:** Onda 3 · depois de E069 · paralelizável com E066, E067, E073, E074
- **Objetivo de negócio:** o aviso de frete caro chega sem ninguém abrir a tela.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-209, H2-063: Conta e notificação de custo rodam no navegador, só com a tela aberta; falta função no servidor com cron [useCostAlerts.tsx:339 é o único INSERT em notificacoes_custo; triggers.md só tem auditoria nela]
- **Escopo — fazer:**
  1. Função e job que avaliam os alertas e gravam a notificação uma vez por ocorrência; retirar a avaliação do navegador.
- **Escopo — NÃO fazer:** não criar canal novo.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/hooks/logistics/useCostAlerts.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Custo acima do limite num banco local gera 1 aviso
  - [ ] Segunda rodada não repete
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-209, H2-063 → resolvido (E070)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E071 — Avisar sozinho quando a coleta não aconteceu

- **Rastreio:** H1-025 (H1)
- **Onda / ordem:** Onda 3 · depois de E067 · paralelizável com E059, E074
- **Objetivo de negócio:** a expedição fica sabendo no mesmo dia.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-025: Regra, banner e botão existem; o aviso só sai se alguém clicar, sem agendamento, e falta o telefone da expedição [Coletas.tsx:350,593-617; whatsapp-notification/index.ts:845-860]
- **Escopo — fazer:**
  1. Job diário que usa a regra já pronta e chama o aviso interno para o número de D38.
- **Escopo — NÃO fazer:** não avisar o fornecedor.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/functions/whatsapp-notification/index.ts`; `src/pages/Coletas.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Coleta vencida de teste gera 1 aviso
  - [ ] Coleta realizada não gera
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-025 → resolvido (E071)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E072 — Atualizar a lista de coletas na hora

- **Rastreio:** O-21 (A) · INV-1, INV-9 (E3) · H1-022 (H1) · H2-073 (H2)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E073, E074, E075, E076
- **Objetivo de negócio:** duas pessoas não trabalham na mesma coleta sem saber.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - O-21: Tela atualiza por polling de 60 s; coletas segue fora da publicação supabase_realtime [Coletas.tsx:342-346 onPoll; useRealtime.tsx:81-90; banco: coletas FORA]
  - INV-1: Já atualiza sozinha por polling de 60 s; falta evento em tempo real [Coletas.tsx:342-346; banco: coletas fora da publicação]
  - H1-022: Polling de 60 s funciona; falta incluir coletas em supabase_realtime [useRealtime.tsx:81-90; banco: coletas FORA]
  - H2-073: entregas tem realtime; coletas só polling de 60 s [useRealtime.tsx:81-93; banco: coletas FORA da publicação]
  - INV-9: Realtime de coletas não funciona: a tabela está fora da publication supabase_realtime; coletas só atualizam pelo refetch [src/pages/Index.tsx:138-139; banco: publication tem entregas, sem coletas]
- **Escopo — fazer:**
  1. Incluir `coletas` em `supabase_realtime` e usar o canal já previsto em `useRealtime.tsx`; manter a consulta de 60 s como reserva.
- **Escopo — NÃO fazer:** não publicar outras tabelas.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/hooks/data/useRealtime.tsx`; `src/pages/Index.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] `select 1 from pg_publication_tables where tablename='coletas'` → 1 linha
  - [ ] Mudança numa aba aparece na outra em até 5 s
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E072)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E073 — Registrar toda falha de integração num lugar só

- **Rastreio:** DB-NEW-02 (G) · H2-190, H2-091 (H2) · 10-03 (B) · O-30 (A)
- **Onda / ordem:** Onda 3 · depois de E022 · paralelizável com E069, E070, E072, E074
- **Objetivo de negócio:** falha de parceiro deixa rastro com motivo legível.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - DB-NEW-02: Sem 500 nas últimas 24 h, mas o log ainda grava String(err), que vira "[object Object]" em erro do Postgres [fatos do banco 25/12 (0 respostas 500); supabase/functions/_shared/httpError.ts:22]
  - H2-190: Chamadas às transportadoras ficam em carrier_api_calls; falha das demais integrações não, e o playbook erra: user_id aceita nulo [_shared/carrierApiCalls.ts:11; INCIDENT_PLAYBOOK.md:21; types.ts error_events.user_id nullable]
  - 10-03: Nenhuma edge grava falha de integração em error_events e o playbook ainda diz user_id NOT NULL (o tipo gerado aceita nulo) [grep error_events em supabase/functions = 0; INCIDENT_PLAYBOOK.md:21; types.ts:2419-2436 user_id null]
  - O-30: Falha de entrada não é gravada em rodonaves-webhook e lalamove-webhook; idempotência é testada só pelo fonte; lint de _blank não pega JSX (QA 29/11) [webhook_inbound_failures só em carrier e nexus; tests/contracts/webhook-idempotencia.spec.ts usa readFileSync]
  - H2-091: Colunas corretas; falta conferir o erro do insert do log tático e do insert das notificações [db-regression-monitor/index.ts:97 insert sem ler error]
- **Escopo — fazer:**
  1. `_shared/httpError.ts`: ler mensagem e código do erro do Postgres.
  2. Gravar em `error_events` as falhas das integrações sem registro e em `webhook_inbound_failures` as dos webhooks Rodonaves e Lalamove.
  3. Conferir o erro dos inserts do monitor de regressão.
- **Escopo — NÃO fazer:** não gravar corpo com dado pessoal.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/logger.ts`; `supabase/functions/_shared/httpError.ts`; `supabase/functions/rodonaves-webhook/index.ts`; `supabase/functions/lalamove-webhook/index.ts`; `tests/contracts/webhook-idempotencia.spec.ts`; `eslint.config.js`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Erro simulado do Postgres não aparece como `[object Object]`
  - [ ] Webhook inválido de teste gera 1 linha de falha
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E073)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E074 — Corrigir o disjuntor que soma falhas antigas

- **Rastreio:** #29 (A) · 07-10 (B)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E072, E073, E075, E076
- **Objetivo de negócio:** uma transportadora boa não é desligada por falhas espalhadas no dia.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #29, 07-10: Sucesso em CLOSED não zera failures (falhas espaçadas somam e abrem o circuito) e o estado vive em memória, por instância da edge [_shared/circuitBreaker.ts:53-56 só zera se state != CLOSED; Map em memória na linha 24]
- **Escopo — fazer:**
  1. Zerar a contagem no sucesso em `_shared/circuitBreaker.ts`; registrar no playbook que o estado vale por instância.
- **Escopo — NÃO fazer:** não criar armazenamento compartilhado.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/circuitBreaker.ts`; `supabase/functions/_shared/circuitBreaker.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: falha, sucesso, falha não abre o circuito
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: #29, 07-10 → resolvido (E074)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E075 — Validar o webhook genérico com o contrato padrão e definir o fim da v1

- **Rastreio:** FRONT-038, FRONT-124 (E3) · FRONT-038·I (I1) · FRONT-124·I (I3)
- **Onda / ordem:** Onda 3 · depois de E056 · paralelizável com E069, E070, E072, E074
- **Objetivo de negócio:** parceiro recebe o motivo exato quando manda dado errado.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D37 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - FRONT-038, FRONT-038·I: Handler ainda usa requireString e devolve 400; falta withContract + webhookGuard (já existem) com 422 e reescrever o spec que trava o fonte [carrier-webhook-receiver/index.ts:331-357; _shared/contracts/webhookGuard.ts existe; plano etapa 038 bloqueada]
  - FRONT-124, FRONT-124·I: v1 e v2 já convivem; desligar a v1 só depois de 30 dias sem parceiro nela, e a medição depende da migration não aplicada [Etapas 116-122 na main (#1290); plano etapa 124 sem marca de concluída]
- **Escopo — fazer:**
  1. Migrar `carrier-webhook-receiver` para `withContract` e `webhookGuard` com 422 e reescrever o teste que trava o texto do arquivo.
  2. Medir uso da v1 por 30 dias e registrar a data de desligamento de D37.
- **Escopo — NÃO fazer:** não desligar a v1 nesta etapa.
- **Arquivos/objetos esperados:** `supabase/functions/carrier-webhook-receiver/index.ts`; `tests/contracts/carrier-webhook-entrada-persistente.spec.ts`; `supabase/functions/_shared/contracts/webhookV2.ts`; `supabase/functions/_shared/contracts/version.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Corpo sem campo obrigatório → 422 com o campo
  - [ ] Webhook v1 válido segue aceito
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E075)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E076 — Avisar o cliente final e a equipe pelo canal aprovado

- **Rastreio:** H1-190, H1-191 (H1) · H2-132, H2-133 (H2) · 05-05 (B) · 2.7 (E3) · F31 (D) · RTE-166 (E2) · GMAPS-107 (E1)
- **Onda / ordem:** Onda 3 · depois de E003 · paralelizável com E069, E070, E072, E074
- **Objetivo de negócio:** o cliente para de ligar para perguntar onde está o pedido.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D19 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-190, H2-132: Gatilho e edge corrigidos; o envio não sai: canal do Zapp sem URL/segredo válidos e porta não atende cliente [config.toml:88-89; docs/integracoes/whatsapp-fora-do-zapp.md:85-92 (medido 21/12)]
  - 05-05: Aviso ao cliente falha fechado: falta contrato do Zapp para cliente final e a flag client_whatsapp_notices_enabled [avisoAoCliente.ts:1-16; auth corrigida: config.toml:85-89 e migration 20261203230000:45]
  - 2.7: Tela já chama o hook; o envio ao cliente segue travado por flag e contrato do Zapp [AvisarClienteWhatsApp.tsx:31 montado em Envios.tsx; avisoAoCliente.ts:1-16 falha fechado]
  - H1-191: Aviso de reagendamento pronto com teto de 3; o envio ao cliente segue travado por flag/contrato e faltam credenciais RTE [whatsapp-notification/index.ts:862-870; avisoAoCliente.ts:1-16; banco: RTE 503]
  - F31: Autenticação do trigger corrigida; falha ainda devolve o erro interno em detail, e envio real nunca foi provado (0 clientes, 0 entregas) [config.toml:88-89 verify_jwt=false; migration 20261203230000:46 x-internal-secret]
  - RTE-166: Cliente já é avisado de atraso e reagendamento; falta preferência de canal [supabase/functions/rodonaves-api/index.ts:3025 avisarPrazoDoEnvio (#1137); grep canal_preferido vazio]
  - mais 2 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Com o contrato de D19 no Zapp, gravar os secrets, ligar `client_whatsapp_notices_enabled` e cadastrar os destinos internos dos alertas.
  2. Trocar em `notify-client-status` o detalhe técnico do erro por mensagem genérica.
- **Escopo — NÃO fazer:** não usar link direto do WhatsApp nem número pessoal.
- **Arquivos/objetos esperados:** `supabase/functions/notify-client-status/index.ts`; `supabase/functions/whatsapp-notification/index.ts`; `supabase/functions/_shared/avisoAoCliente.ts`; `src/components/envios/AvisarClienteWhatsApp.tsx`; `supabase/functions/rodonaves-api/index.ts`; `supabase/functions/_shared/prazoDoCliente.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Mudança de status de um cliente de teste entrega 1 mensagem
  - [ ] Repetição no mesmo dia não duplica
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E076)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E077 — Verificar a Onda 3 em produção

- **Rastreio:** A-24, #26, #79, 05-09, H2-063 e os demais IDs da onda
- **Onda / ordem:** Onda 3 · depois de E056–E076 · sequencial
- **Objetivo de negócio:** confirmar que jobs e avisos trabalham sozinhos por 24 h.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** fecha a onda; os IDs são os das etapas E056–E076.
- **Escopo — fazer:**
  1. Consultar `cron.job_run_details` e `net._http_response` das últimas 24 h.
- **Escopo — NÃO fazer:** não corrigir aqui.
- **Arquivos/objetos esperados:** `supabase/functions/freight-webhook-dispatch/index.ts`; `src/lib/webhooksFrete.ts`; `supabase/functions/_shared/notificarClientesDeStatus.ts`; `supabase/functions/_shared/weather.ts`; `supabase/functions/sync-risk-zones/index.ts`; `src/hooks/logistics/useCostAlerts.tsx`
- **Checklist de conclusão:**
  - [ ] Nenhum job com falha nas últimas 24 h
  - [ ] 0 respostas 4xx ou 5xx de job, fora bloqueio por decisão registrada
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E078 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
