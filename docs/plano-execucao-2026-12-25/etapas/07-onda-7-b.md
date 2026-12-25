# Onda 7: cadastros, financeiro, devolução e mapa ganham o que falta para o dia a dia

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E151 — Reagendar coleta e mover box arrastando, também pelo teclado

- **Rastreio:** RTE-086 (E2) · H1-024 (H1) · INV-12 (E3)
- **Onda / ordem:** Onda 7 · depois de E080 · paralelizável com E149, E150, E152, E153
- **Objetivo de negócio:** reprogramar o dia fica mais rápido e acessível.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - RTE-086: Agenda mostra carga e excedente do dia; falta arrastar para reagendar [src/pages/CalendarioLogistico.tsx:31,206 usa agendaDeColetas; sem drag]
  - H1-024: Capacidade por dia já aparece; falta arrastar para reagendar [CalendarioLogistico.tsx:66-77 e 224-226; grep dnd/draggable na página = 0]
  - INV-12: Cartão de entrega ainda arrasta com draggable nativo, sem teclado (o Kanban já usa dnd-kit) [GestaoBox.tsx:79-81]
- **Escopo — fazer:**
  1. Usar `@dnd-kit`, já adotado no Kanban, em `CalendarioLogistico.tsx` e `GestaoBox.tsx`, com confirmação ao reagendar.
- **Escopo — NÃO fazer:** não reagendar na transportadora sem confirmação.
- **Arquivos/objetos esperados:** `src/pages/CalendarioLogistico.tsx`; `src/pages/GestaoBox.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste de teclado move um item em cada tela
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: arrastar 1 coleta para outro dia (captura ou log)
  - [ ] Inventário atualizado: RTE-086, H1-024, INV-12 → resolvido (E151)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E152 — Pagar XP por coleta, entrega e frete concluídos

- **Rastreio:** H1-029, H1-235 (H1) · #36 (A) · H2-115, H2-117 (H2)
- **Onda / ordem:** Onda 7 · depois de E015, E078 · paralelizável com E149, E150, E151, E153
- **Objetivo de negócio:** a promessa "+XP" do aviso passa a ser verdade.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D13 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H1-029: Notificação anuncia "+XP", mas nenhum trigger credita XP ao concluir frete interno [20260831120100:5 dropou frete_interno_xp_trigger; triggers.md: só notify_frete_interno_concluido]
  - H1-235: Nenhum trigger credita XP em coleta, entrega ou frete interno; os três foram removidos e não voltaram [20260831120100:3-5 dropa os triggers; triggers.md (16/12) não tem nenhum de XP]
  - #36: Gatilho de XP do frete interno foi apagado e não recriado; a notificação ainda promete '+N XP' que ninguém credita [20260831120100_drop_legacy_objects_d2.sql:5; 20261118220000_fix_notif_type_enum_cast.sql:65]
  - H2-115: Nenhum gatilho credita XP por coleta, entrega ou frete interno desde 31/08 [20260831120100_drop_legacy_objects_d2.sql:3-8; add_user_xp só credita o próprio usuário]
  - H2-117: A regra de nível existe, mas só o tour de boas-vindas dá XP: os gatilhos de coleta/entrega foram apagados [20260831120100_drop_legacy_objects_d2.sql:6-7; useOnboarding.tsx:195]
- **Escopo — fazer:**
  1. Gatilhos no servidor com os valores de D13, 1 vez por evento, para quem executou.
- **Escopo — NÃO fazer:** não pagar retroativo.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/migrations/20261215180000_gamificacao_xp_so_do_proprio_usuario.sql`; `src/pages/FretesInternos.tsx`; `src/hooks/ui/useOnboarding.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Concluir 1 coleta credita 1 vez
  - [ ] Reabrir e concluir não credita de novo
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E152)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E153 — Administrar prêmios e estoque da loja

- **Rastreio:** H2-124 (H2)
- **Onda / ordem:** Onda 7 · depois de E015 · paralelizável com E151, E152, E154, E155
- **Objetivo de negócio:** o admin troca os prêmios sem pedir mudança no código.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D13 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H2-124: Baixa da entrega do prêmio existe; falta cadastro/edição de catálogo e estoque [RewardDeliveryManager.tsx em LojaRecompensas.tsx:49; useRewardDeliveries.ts:92; reward_items só é lido]
- **Escopo — fazer:**
  1. Tela de admin para criar, editar e desativar prêmio e estoque.
- **Escopo — NÃO fazer:** não apagar prêmio já resgatado.
- **Arquivos/objetos esperados:** `src/pages/LojaRecompensas.tsx`; `src/components/rewards/RewardDeliveryManager.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Prêmio sem estoque não pode ser resgatado
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: criar e desativar 1 prêmio (captura ou log)
  - [ ] Inventário atualizado: H2-124 → resolvido (E153)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E154 — Guardar a coordenada de clientes, fornecedores e coletas

- **Rastreio:** GMAPS-022–026, GMAPS-027–029 (E1) · H1-055, H1-060 (H1) · H2-106 (H2)
- **Onda / ordem:** Onda 7 · depois de E078 · paralelizável com E148, E151, E153, E157
- **Objetivo de negócio:** o mapa para de procurar o mesmo endereço toda vez.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - GMAPS-022–026: Clientes, fornecedores e coletas sem latitude/longitude; sem geo_cache nem custo de frete interno [grep geo_cache/postgis nas migrations: 0; só entregas grava latitude (useDeliveryRoutes.tsx:97-110)]
  - GMAPS-027–029: Sem revalidação de coordenada, RLS e tipos: as tabelas de base ainda não existem [Etapas 012-026 sem migration (grep: 0 ocorrências)]
  - H1-055: clientes não tem colunas de coordenada nem geocodificação no cadastro [grep geo_cache/postgis nas migrations: 0; só entregas grava latitude (useDeliveryRoutes.tsx:97-110)]
  - H1-060: Coleta não guarda coordenada do endereço [grep geo_cache/postgis nas migrations: 0; só entregas grava latitude (useDeliveryRoutes.tsx:97-110)]
  - H2-106: Faltam colunas de coordenada e geocodificação ao salvar cliente, fornecedor e coleta [grep geo_cache/postgis nas migrations: 0; só entregas grava latitude (useDeliveryRoutes.tsx:97-110)]
- **Escopo — fazer:**
  1. Colunas de latitude, longitude, precisão e data, com a permissão atual das tabelas.
- **Escopo — NÃO fazer:** não geocodificar nesta etapa.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/functions/geocode-address/index.ts`; `src/integrations/supabase/types.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Colunas nos tipos gerados e permissões iguais às de antes
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E154)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E155 — Procurar endereço e CEP uma vez só, no servidor

- **Rastreio:** GMAPS-015, GMAPS-030, GMAPS-038 (E1) · H2-098 (H2)
- **Onda / ordem:** Onda 7 · depois de E023, E154 · paralelizável com E151, E152, E153, E157
- **Objetivo de negócio:** mapa rápido para todos, inclusive para o operador.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - GMAPS-015: geocode-address já exige usuário, CORS e corpo válido; falta limite de chamadas e o gateway único de mapas [supabase/functions/geocode-address/index.ts:165-168 (requireUser), sem checkRateLimit]
  - GMAPS-030: Geocodificação em lote ainda roda no navegador ao abrir o mapa; operador não consegue gravar (UPDATE só admin) e repete a consulta [src/hooks/logistics/useDeliveryRoutes.tsx:209-215,303-307,97-118; fato do banco: UPDATE em entregas só admin]
  - H2-098: Já exige login; falta limite, confiança real e geocodificar uma vez no servidor (hoje roda no navegador e só admin grava) [geocode-address/index.ts:165,116; useDeliveryRoutes.tsx:97-118,307]
  - GMAPS-038: CEP ainda é consultado do navegador no ViaCEP (já liberado na CSP); mover para o servidor com cache [src/components/melhorenvio/MECepAutoFill.tsx:27; src/lib/rodonaves/cepLookup.ts:10]
- **Escopo — fazer:**
  1. `geocode-address` grava no cadastro ao salvar, com limite de chamadas; job para os pendentes; CEP consultado pelo servidor com cache.
  2. Tirar a busca em lote de `useDeliveryRoutes.tsx`.
- **Escopo — NÃO fazer:** não usar provedor pago.
- **Arquivos/objetos esperados:** `supabase/functions/geocode-address/index.ts`; `src/hooks/logistics/useDeliveryRoutes.tsx`; `src/lib/rodonaves/cepLookup.ts`; `src/components/melhorenvio/MECepAutoFill.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Abrir o mapa 2 vezes não gera chamada nova
  - [ ] `grep -rn "viacep" src` → 0 chamadas diretas
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E155)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E156 — Mostrar endereço impreciso e deixar corrigir no mapa

- **Rastreio:** #45 (A) · GMAPS-032, GMAPS-034, GMAPS-039 (E1) · H2-107 (H2)
- **Onda / ordem:** Onda 7 · depois de E051, E155 · paralelizável com E152, E153, E157, E158
- **Objetivo de negócio:** endereço errado é achado antes da entrega.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #45: Confiança ainda é a popularidade OSM ou 0.4 fixo; calcular pela precisão do resultado (rua/número/CEP) [supabase/functions/geocode-address/index.ts:63 (importance do OSM) e :116 (0.4 fixo)]
  - GMAPS-032: Sem geocodificação reversa nem pino arrastável [supabase/functions/geocode-address/index.ts só faz endereço -> coordenada]
  - GMAPS-034: Sem selo de precisão do endereço na tela; a confiança do geocoder não mede precisão [supabase/functions/geocode-address/index.ts:63 (importance do OSM) e :116 (0.4 fixo)]
  - GMAPS-039: Não há tela com os endereços que o geocoder não localizou [nenhuma rota em src/lib/rotasComElemento.ts:116-261]
  - H2-107: Não dá para corrigir o local arrastando o pino; falta geocodificação reversa [geocode-address/index.ts só faz endereço -> coordenada; grep reverse: vazio]
- **Escopo — fazer:**
  1. Selo de precisão pelo tipo de resultado (rua, número, CEP); lista dos não localizados; pino arrastável que grava a correção.
- **Escopo — NÃO fazer:** não bloquear o despacho por precisão.
- **Arquivos/objetos esperados:** `supabase/functions/geocode-address/index.ts`; `src/pages/MapaRotas.tsx`; `src/hooks/integrations/useGeocoding.tsx`; `src/pages`; `src/hooks/logistics/useDeliveryRoutes.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: resultado só de cidade aparece como impreciso
  - [ ] Arrastar o pino grava e persiste
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: corrigir 1 endereço de teste (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E156)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E157 — Abrir o endereço no Maps ou no Waze

- **Rastreio:** GMAPS-085 (E1)
- **Onda / ordem:** Onda 7 · depois de E001 · paralelizável com E155, E156, E158, E159
- **Objetivo de negócio:** o motorista navega sem digitar endereço.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - GMAPS-085: Nenhum link para abrir o endereço no Google Maps/Waze do celular (grátis, sem chave) [grep google.com/maps|waze em src: vazio]
- **Escopo — fazer:**
  1. Link em Envios, Coletas e tela do motorista, com coordenada quando houver.
- **Escopo — NÃO fazer:** não usar chave de API.
- **Arquivos/objetos esperados:** `src/pages/Envios.tsx`; `src/pages/Coletas.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste confere o endereço codificado no link
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: abrir pelo celular e chegar ao ponto (captura ou log)
  - [ ] Inventário atualizado: GMAPS-085 → resolvido (E157)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E158 — Pôr mapa na página pública de rastreio

- **Rastreio:** GMAPS-101 (E1) · H2-112 (H2)
- **Onda / ordem:** Onda 7 · depois de E056, E155 · paralelizável com E156, E157, E160, E161
- **Objetivo de negócio:** o cliente vê onde está a carga.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - GMAPS-101, H2-112: Página pública só tem status e data prevista; dá para pôr mapa gratuito (MapLibre) com a última posição; ETA ao vivo exige rotas [src/pages/RastreamentoPublico.tsx:472-483; sem MapboxMap no arquivo]
- **Escopo — fazer:**
  1. Mapa gratuito com a última posição conhecida e a data; sem posição, só a linha do tempo.
- **Escopo — NÃO fazer:** não mostrar endereço completo, telefone nem horário estimado inventado.
- **Arquivos/objetos esperados:** `src/pages/RastreamentoPublico.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Resposta pública não contém dado pessoal além do já exibido
  - [ ] Sem posição não aparece mapa
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: abrir 1 código de teste sem login (captura ou log)
  - [ ] Inventário atualizado: GMAPS-101, H2-112 → resolvido (E158)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E159 — Deixar o cliente confirmar o endereço por um link

- **Rastreio:** GMAPS-108 (E1) · H1-193 (H1) · RTE-167, 168 (E2)
- **Onda / ordem:** Onda 7 · depois de E076, E156 · paralelizável com E152, E153, E157, E163
- **Objetivo de negócio:** menos entrega perdida por endereço errado.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D19 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - GMAPS-108: Não há link para o cliente confirmar ou corrigir o endereço [nenhuma rota pública além de /rastrear em src/lib/rotasComElemento.ts:230-238]
  - H1-193: Não há link para o cliente confirmar ou ajustar o endereço [etapa 108 (Google Maps) e etapa 167 (transportadoras) sem nenhum item marcado]
  - RTE-167, 168: Sem confirmação de endereço por mensagem com resposta e sem bot de status por CNPJ/NF [whatsapp-notification e evolution-whatsapp sem tratamento de resposta ou bot]
- **Escopo — fazer:**
  1. Página com link de uso único e validade; correção fica pendente de aceite do operador.
  2. Consulta de status por mensagem fica para depois do canal de D19.
- **Escopo — NÃO fazer:** não expor outros pedidos do cliente.
- **Arquivos/objetos esperados:** `src/pages/RastreamentoPublico.tsx`; `src/lib/rotasComElemento.ts`; `supabase/functions`; `supabase/functions/whatsapp-notification/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Link usado ou vencido → recusado
  - [ ] Correção aparece para o operador aceitar
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: GMAPS-108, H1-193, RTE-167, 168 → resolvido (E159)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E160 — Calcular o custo do frete interno e o modal pela distância

- **Rastreio:** GMAPS-096, GMAPS-093 (E1) · H1-030 (H1)
- **Onda / ordem:** Onda 7 · depois de E154 · paralelizável com E153, E157, E158, E163
- **Objetivo de negócio:** dá para comparar frota própria com transportadora.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - GMAPS-096, H1-030: Frete interno não tem custo por km; dá para calcular em linha reta quando houver coordenadas [grep custo_km em src e migrations: vazio]
  - GMAPS-093: Não há regra de modal por distância (tabela nem motor) [smart-carrier-selection/index.ts:43,100 usa só estado e peso]
- **Escopo — fazer:**
  1. Custo por km e faixas de modal de D38 em tabela; cálculo em linha reta, dito na tela.
- **Escopo — NÃO fazer:** não apresentar linha reta como rota real.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/FretesInternos.tsx`; `supabase/functions/smart-carrier-selection/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Teste: 100 km × custo cadastrado = valor na tela
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: GMAPS-096, H1-030, GMAPS-093 → resolvido (E160)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E161 — Registrar a decisão sobre frota própria e localização do motorista

- **Rastreio:** GMAPS-071, GMAPS-078–080, GMAPS-081, GMAPS-088, GMAPS-146, GMAPS-089 (E1) · H1-183 (H1) · OBS-J-02 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 7 · depois de E001 · paralelizável com E153, E157, E158, E163
- **Objetivo de negócio:** ninguém coleta localização de pessoa sem base legal.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D21 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - GMAPS-071: Não existem tabelas veiculos, roteiros e roteiro_paradas [grep em supabase/migrations: 0 ocorrências]
  - GMAPS-078–080: Sem tela de planejar roteiro nem planejado x realizado; dá para começar por ordenação manual de paradas [nenhuma rota de roteiro em src/lib/rotasComElemento.ts:116-261]
  - GMAPS-081: Não há página do motorista enviando GPS do celular [grep getCurrentPosition/watchPosition em src: vazio]
  - GMAPS-088: Sem cerca de chegada; depende do GPS do motorista (081) [grep watchPosition em src: vazio]
  - H1-183: Não há watchPosition em src/: a tela do motorista lê coletas, mas não envia posição. Criar captura de GPS com consentimento [grep watchPosition em src/ vazio; src/pages/RastreamentoMotorista.tsx:55]
  - GMAPS-146: LGPD_COMPLIANCE.md não trata a localização do motorista (base legal, retenção) e lgpd-erase-user não toca nela [docs/LGPD_COMPLIANCE.md:47 só cita telas; lgpd-erase-user/index.ts:70,109,145]
  - mais 2 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. ADR com a resposta de D21, base legal e prazo de guarda.
  2. Se sim, abrir plano próprio: veículos, roteiro, página do motorista e local do comprovante.
  3. Registrar no ADR que a página do motorista exige mudar a política de localização em `vercel.json`.
- **Escopo — NÃO fazer:** não implementar captura de localização nesta etapa.
- **Arquivos/objetos esperados:** `src/pages/RastreamentoMotorista.tsx`; `src/lib/rotasComElemento.ts`; `docs/LGPD_COMPLIANCE.md`; `supabase/functions/lgpd-erase-user/index.ts`; `src/components/shipping/DeliveryReceiptUpload.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] ADR na `main` com os 4 temas
  - [ ] `docs/LGPD_COMPLIANCE.md` cita a localização do motorista
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E161)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E162 — Registrar a decisão sobre mapas e rotas pagos

- **Rastreio:** GMAPS-001, GMAPS-002–005, GMAPS-010, GMAPS-017, GMAPS-031, GMAPS-033, GMAPS-035–037, GMAPS-041–044, GMAPS-047–050, GMAPS-082–083, GMAPS-084, 086, 087, GMAPS-090, GMAPS-094, GMAPS-099, GMAPS-100, GMAPS-102–106, GMAPS-109–110, GMAPS-114–118, GMAPS-121–122, GMAPS-124–128, GMAPS-131, GMAPS-132–134, GMAPS-135–140, GMAPS-149–150, GMAPS-061–069, GMAPS-072–077, GMAPS-092, GMAPS-097–098, GMAPS-130, GMAPS-008, GMAPS-012, GMAPS-013–014, GMAPS-016, GMAPS-051–060, GMAPS-045 (E1) · H2-104, H2-103 (H2) · H1-100, H1-182 (H1)
- **Onda / ordem:** Onda 7 · depois de E001 · paralelizável com E152, E153, E157, E158
- **Objetivo de negócio:** o plano de 150 etapas de mapa para de parecer atraso.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D17 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - GMAPS-001: Sem conta Google Cloud com faturamento [Nenhum uso do Google Maps em src/ ou supabase/functions; docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md:10-12]
  - GMAPS-002–005: Sem chaves, cotas e alertas por API; dependem da conta (etapa 001) [Nenhum uso do Google Maps em src/ ou supabase/functions; docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md:10-12]
  - GMAPS-010: Sem volume medido nem teto de custo definido [Nenhum uso do Google Maps em src/ ou supabase/functions; docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md:10-12]
  - GMAPS-017: Guarda automática de custo depende da conta e do medidor [Nenhum uso do Google Maps em src/ ou supabase/functions; docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md:10-12]
  - GMAPS-031: Geocoding do Google no gateway depende da chave [Nenhum uso do Google Maps em src/ ou supabase/functions; docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md:10-12]
  - GMAPS-033: Address Validation depende da conta e do custo [Nenhum uso do Google Maps em src/ ou supabase/functions; docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md:10-12]
  - mais 32 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. ADR com a decisão, o custo consultado na data e o que segue gratuito.
  2. Marcar no plano Google Maps cada grupo como adiado ou aprovado; se aprovado, começar por troca de provedor, medidor de uso e teto.
- **Escopo — NÃO fazer:** não abrir conta nem gerar chave.
- **Arquivos/objetos esperados:** `docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md`; `src/components/map/MapboxMap.tsx`; `supabase/functions/smart-carrier-selection/index.ts`; `src/lib/maps/contrato.ts`; `docs/adr`; `supabase/functions/geocode-address/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] ADR na `main`
  - [ ] Plano Google Maps com 0 etapas sem marca
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E162)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E163 — Deixar o mapa seguro, leve e com plano para queda

- **Rastreio:** GMAPS-145, GMAPS-141–144, GMAPS-147, GMAPS-148 (E1) · H2-178 (H2) · S2-08 (A)
- **Onda / ordem:** Onda 7 · depois de E040 · paralelizável com E158, E159, E160, E161
- **Objetivo de negócio:** arrastar o mapa não volta a página, e queda do mapa não para a operação.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - GMAPS-145: Quem monta popup já escapa, mas criarMarcadorEntrega aceita HTML cru e não há teste contra injeção no popup [src/components/map/mapboxMarkers.ts:114-115; RastreamentoRealTime.tsx:203-246; MapaRotas.tsx:332-333]
  - H2-178: MapaRotas e RastreamentoRealTime usam MapboxMap sem data-no-swipe; pôr o atributo no contêiner do MapboxMap [MapaUtilizavel só em LogisticsMapWidget.tsx:715 e RastreamentoMotorista.tsx:191; MapboxMap.tsx:552]
  - S2-08: Protegidos o mapa do painel e o do motorista; faltam MapaRotas e RastreamentoRealTime [MapaUtilizavel.tsx:32; MapaRotas.tsx:392 e RastreamentoRealTime.tsx:555 usam MapboxMap sem ele]
  - GMAPS-141–144: Há teste do contrato/licença e do geocoder; faltam E2E do mapa e medição de uso/custo [src/lib/maps/contrato.test.ts; geocode-address/contract.test.ts; tests/e2e sem mapa]
  - GMAPS-147: Mapa sob demanda, mas o teto do bundle subiu para 9 MB e o tempo de abertura do mapa não é medido [.github/workflows/ci.yml:117-123 (teto 9216 KB)]
  - GMAPS-148: Sem guia para queda do mapa ou do geocoder [docs/INCIDENT_PLAYBOOK.md: grep mapa/geocod/nominatim vazio]
- **Escopo — fazer:**
  1. `mapboxMarkers.ts` escapa todo texto do balão, com teste; `data-no-swipe` no contêiner de `MapboxMap.tsx`.
  2. E2E que abre o mapa, medição do tempo de abertura e guia de queda no playbook.
- **Escopo — NÃO fazer:** não trocar de biblioteca.
- **Arquivos/objetos esperados:** `src/components/map/MapboxMap.tsx`; `src/components/map/mapboxMarkers.ts`; `src/components/map/mapboxMarkers.test.ts`; `src/components/common/MapaUtilizavel.tsx`; `src/pages/MapaRotas.tsx`; `src/pages/RastreamentoRealTime.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: texto com marcação HTML aparece como texto
  - [ ] E2E do mapa verde no CI
  - [ ] Guia de queda no `INCIDENT_PLAYBOOK.md`
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: arrastar o mapa no celular não muda de tela (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E163)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E164 — Verificar a Onda 7 em produção

- **Rastreio:** RTE-043, RTE-102, #36, H2-112, H1-038 e os demais IDs da onda
- **Onda / ordem:** Onda 7 · depois de E137–E163 · sequencial
- **Objetivo de negócio:** confirmar com operador, financeiro e cliente de teste.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** fecha a onda; os IDs são os das etapas E137–E163.
- **Escopo — fazer:**
  1. Roteiro: cotar com caixa cadastrada, conferir fatura, abrir indenização, corrigir endereço e ver o rastreio público.
- **Escopo — NÃO fazer:** não corrigir aqui.
- **Arquivos/objetos esperados:** `src/lib/rodonaves/origens.ts`; `src/components/rodonaves/RTEOrigemSelector.tsx`; `src/lib/faturas/fatura.ts`; `src/pages/FaturasTransportadora.tsx`; `src/pages/FretesInternos.tsx`; `src/pages/RastreamentoPublico.tsx`
- **Checklist de conclusão:**
  - [ ] Os 5 passos concluídos com evidência
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E165 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
