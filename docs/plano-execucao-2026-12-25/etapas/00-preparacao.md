# Preparação: confirmar o ponto de partida antes de mexer em qualquer coisa

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E001 — Reconferir HEAD, PRs abertas e migrations pendentes

- **Rastreio:** A-24 (A) · RTE-189 (E2)
- **Onda / ordem:** Preparação · primeira etapa · sequencial
- **Objetivo de negócio:** ninguém refaz o que já entrou nem trabalha por cima de outro agente.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - A-24: 6 migrations da main não foram aplicadas em produção (cron Braspress, eventos públicos, idempotência, 2 contagens, versões de webhook) [Banco: 374 no histórico contra 380 arquivos no repo]
  - RTE-189: Consultar no GitHub Actions o último run da main e registrar o estado no plano [scripts/ci/github-settings-baseline.json; estado do CI não é legível no repo]
- **Escopo — fazer:**
  1. Comparar o HEAD da `main` com `e7c8a510` e listar os arquivos que mudaram desde então.
  2. Listar as PRs abertas e marcar, no CSV deste plano, as etapas que tocam os mesmos arquivos (em 25/12: #1305, #1309, #1310, #1314, #1315, #1316, #1317, #1318).
  3. Comparar `supabase/migrations/` com `supabase_migrations.schema_migrations` (só SELECT) e anotar as que faltam em produção.
- **Escopo — NÃO fazer:** não atualizar branch de outro agente; não aplicar migration.
- **Arquivos/objetos esperados:** `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] `git log e7c8a510..origin/main --oneline` colado na evidência
  - [ ] Lista de PRs abertas com arquivos em comum registrada no CSV
  - [ ] Diferença entre repositório e histórico de migrations registrada (em 25/12 eram 6 arquivos)
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E002 / fechar item / reabrir a etapa de origem)
  - [ ] Inventário atualizado: RTE-189 → resolvido (E001)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E002 — Confirmar se a produção está recebendo os merges

- **Rastreio:** OBS-1412-01 (documento-mestre/README 14/12)
- **Onda / ordem:** Preparação · depois de E001 · sequencial
- **Objetivo de negócio:** correção mergeada só vale se chegar ao site.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** Em 14/12 todo deploy saía `BLOCKED`. Em 25/12 a API mostrou `READY` em `895f9bac` (24/12) e `BLOCKED` nos dois merges seguintes (#1321 e #1322): a cota estoura e volta, não está parada de vez. `docs/agentes/deploy.md` ainda diz "congelada desde 07/12".
- **Escopo — fazer:**
  1. Listar os últimos 20 deploys de produção do projeto Vercel `loggi-flow-v2-pro` pela API.
  2. Registrar o SHA do último `READY` e quantos `BLOCKED` vieram depois.
- **Escopo — NÃO fazer:** não abrir a URL `*.vercel.app` (exige login do time); não mudar configuração.
- **Arquivos/objetos esperados:** nenhum arquivo de código; só este plano (registro do resultado)
- **Checklist de conclusão:**
  - [ ] SHA do último deploy `READY` de produção registrado
  - [ ] Quantidade de deploys `BLOCKED` nas últimas 72 h registrada
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E003 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E003 — Conferir quais segredos as edge functions têm (só nomes)

- **Rastreio:** RTE-192 (E2) · BRP-006 (E3) · DB-NEW-03 (G) · H2-130 (H2) · OBS-J-03 (documento-mestre/README 14/12)
- **Onda / ordem:** Preparação · depois de E001 · sequencial
- **Objetivo de negócio:** saber o que depende de credencial antes de agendar as etapas que precisam dela.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - RTE-192: Teste com pedido real não feito; a edge está sem credenciais da RTE [fatos do banco: crons rte-sync respondem 503 RTE_NOT_CONFIGURED]
  - BRP-006: Definir os secrets; e o catálogo de secrets não lista BRASPRESS_BASE_URL, USER, PASS nem ENV (o código os exige) [carrierCredentials.ts:26 exige 3 chaves; set_missing_secrets.sh:33 só tem CNPJ_TOMADOR]
  - DB-NEW-03: Produtor pronto e agendado, mas sem chave válida do OpenWeather e com 0 entregas não grava zona [docs/pendencias/05-09-openweather.md:10; banco: risk_zones 0, entregas 0]
  - H2-130: Push só sai do navegador (teste e SLA com o app aberto); nenhuma edge ou cron chama push-send com o app fechado [slaPushEnvio.ts:28; grep push-send em supabase/functions e migrations: sem chamador]
  - OBS-J-03: Secret `ALLOWED_ORIGINS`: se faltar, o navegador perde o acesso às edges
- **Escopo — fazer:**
  1. Rodar o catálogo `scripts/ops/set_missing_secrets.sh` em modo de listagem ou consultar os nomes de secrets pelo painel/API.
  2. Marcar presente ou ausente: Rodonaves, Braspress, OpenWeather, chaves VAPID, Melhor Envio, Lalamove, Zapp.
  3. Incluir `ALLOWED_ORIGINS` na lista de nomes conferidos.
- **Escopo — NÃO fazer:** nunca imprimir valor de segredo; não criar secret nesta etapa.
- **Arquivos/objetos esperados:** `supabase/functions/rodonaves-api/index.ts`; `scripts/ops/set_missing_secrets.sh`; `supabase/functions/sync-risk-zones/index.ts`; `docs/pendencias/05-09-openweather.md`; `supabase/functions/push-send/index.ts`; `src/hooks/notifications/slaPushEnvio.ts`
- **Checklist de conclusão:**
  - [ ] Tabela nome do secret × presente/ausente registrada, sem nenhum valor
  - [ ] Etapas dependentes de secret ausente marcadas como `⛔ bloqueada` no CSV
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E004 / fechar item / reabrir a etapa de origem)
  - [ ] Inventário atualizado: OBS-J-03 → resolvido (E003)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E004 — Medir de novo no banco os itens de acesso, cron e papel

- **Rastreio:** S1, S6, S8, S10 (documento-mestre/README 14/12) · S2-01 (A) · DB-NEW-05, DB-NEW-06 (G)
- **Onda / ordem:** Preparação · depois de E001 · sequencial
- **Objetivo de negócio:** as etapas de banco partem do estado real, não do histórico de migrations.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Consultar, só com SELECT, `pg_policies`, `information_schema.column_privileges`, `cron.job` e `auth.mfa_factors` para os objetos citados nas etapas da Onda 1.
  2. Guardar o resultado em local privado do dono (o repositório é público) e registrar aqui só "aberto" ou "fechado" por ID.
- **Escopo — NÃO fazer:** nenhum INSERT, UPDATE, DELETE ou DDL; não colar definição de policy no repositório público.
- **Arquivos/objetos esperados:** `docs/pendencias/07-01-mfa-2fa.md`; `src/hooks/auth/useAuth.tsx`; `src/lib/routes.ts`
- **Checklist de conclusão:**
  - [ ] Cada ID do rastreio marcado como aberto ou fechado, com data e hora da consulta
  - [ ] Item já fechado por terceiros marcado como "resolvido por terceiros" nas etapas correspondentes
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E005 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E005 — Verificar quem consegue chamar o servidor Braspress

- **Rastreio:** BRP-007, BRP-140 (E3) · H1-156 (H1) · S3 (documento-mestre/README 14/12)
- **Onda / ordem:** Preparação · depois de E001 · sequencial
- **Objetivo de negócio:** saber se a conta de frete da empresa está exposta.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Localizar o repositório e o worker do MCP Braspress e fazer uma chamada sem autenticação.
  2. Registrar só o código HTTP.
- **Escopo — NÃO fazer:** não fazer cotação nem consulta real; não publicar a URL do worker.
- **Arquivos/objetos esperados:** `docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] Código HTTP da chamada sem autenticação registrado (esperado: 401)
  - [ ] Se não for 401, a etapa do MCP Braspress sobe para a frente da fila e o dono é avisado em particular
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E006 / fechar item / reabrir a etapa de origem)
  - [ ] Inventário atualizado: S3 → resolvido (E005)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
