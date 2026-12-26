# Onda 3: o que deveria rodar sozinho passa a rodar, e alguém fica sabendo quando falha

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E056 — Aplicar as migrations já revisadas que não chegaram à produção

- **Rastreio:** A-24 (A) · FRONT-120, FRONT-123, BRP-088 (E3) · FRONT-123·I (I3) · H1-175 (H1)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E060, E061, E062, E066
- **Objetivo de negócio:** telas prontas deixam de ficar vazias por falta de tabela ou função.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D08 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - A-24: 6 migrations da main não foram aplicadas em produção (cron Braspress, eventos públicos, idempotência, 2 contagens, versões de webhook) [Banco: 374 no histórico contra 380 arquivos no repo]
  - FRONT-120: Migration que guarda a versão de contrato por parceiro está na main, mas não foi aplicada em produção [Banco: 20261223200000_webhook_contrato_versoes não aplicada]
  - FRONT-123, FRONT-123·I: Painel de versões e rejeições por campo está na tela, mas sem dado: a tabela webhook_contract_violations ainda não existe em produção [GestaoWebhooks.tsx (ContractVersionsPanel); useVersoesDeContrato.ts:118; 20261223200000 não aplicada]
  - BRP-088: A página já lê a trilha, mas a RPC get_public_tracking_events não foi aplicada em produção [fatos do banco: 20261218021000 não aplicada]
  - H1-175: Histórico interno já lê eventos_rastreio; a trilha pública depende de RPC ainda não aplicada [rastreioHistoricoService.ts; useRastreioPublicoEventos.ts:4-15; banco: 20261218021000 não aplicada]
- **Escopo — fazer:**
  1. Aplicar, uma a uma e na ordem do nome: `20261218021000_get_public_tracking_events`, `20261218120000_idempotency_status`, `20261218140000_contagem_entregas_por_cliente`, `20261218141000_contagem_coletas_por_fornecedor`, `20261223200000_webhook_contrato_versoes`.
  2. Usar o workflow `aplicar-migration.yml` e conferir o objeto criado após cada uma.
- **Escopo — NÃO fazer:** não aplicar aqui `20261218020000_cron_braspress_sync` (depende de credencial, Onda 6).
- **Arquivos/objetos esperados:** `supabase/migrations/20261218021000_get_public_tracking_events.sql`; `supabase/migrations/20261218120000_idempotency_status.sql`; `supabase/migrations/20261218140000_contagem_entregas_por_cliente.sql`; `supabase/migrations/20261218141000_contagem_coletas_por_fornecedor.sql`; `supabase/migrations/20261223200000_webhook_contrato_versoes.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] As 5 versões presentes em `supabase_migrations.schema_migrations`
  - [ ] RPC pública de eventos responde para um código de teste
  - [ ] Painel de versões de webhook abre sem erro de tabela inexistente
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E056)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E057 — Trazer para o repositório os jobs que só existem no banco

- **Rastreio:** #26, #28 (A) · 09-08 (B) · H2-196 (H2)
- **Onda / ordem:** Onda 3 · depois de E028, E056 · paralelizável com E059, E060, E061, E062
- **Objetivo de negócio:** banco recriado volta com todos os jobs, sem limpeza em dobro.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #26, 09-08: Crons 108 e 109 existem só no banco; no repo o cron.schedule segue comentado. Falta migration idempotente que os agende [20261202140000:127 e 20261202150000:111 comentados; jobs 108/109 ativos no banco]
  - #28: Dois jobs apagam rate_limit_logs às 03:40: 46 (90 dias) e 106 (7 dias). Falta tirar o DELETE do job 46 e deixar só a regra de 7 dias [Banco: crons 46 e 106 ativos, ambos 40 3 * * *]
  - H2-196: Jobs 108/109 fora do repo, retenção dupla 46/106 e crons 44/45 ainda ativos apesar da migration 20261213202200 já registrada [Banco: 44, 45, 46, 106, 108 e 109 ativos; 20261213202200:19 mandava desativar 44/45]
- **Escopo — fazer:**
  1. Migration idempotente que agenda os jobs 108 e 109 como estão em produção.
  2. Tirar do job 46 a limpeza de `rate_limit_logs`, deixando só o job 106 (7 dias).
- **Escopo — NÃO fazer:** não mudar horários.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Banco local criado do zero tem os dois jobs
  - [ ] `select jobname from cron.job where command ilike '%rate_limit_logs%'` → só `cleanup-rate-limit-logs-daily`
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E057)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E058 — Versionar o alerta de rollback que funciona e corrigir a taxa inflada

- **Rastreio:** #25, O-10 (A) · 10-04 (B) · H2-186 (H2)
- **Onda / ordem:** Onda 3 · depois de E057 · paralelizável com E059, E060, E061, E062
- **Objetivo de negócio:** alerta de banco confiável, e tela de saúde sem falso alarme.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #25: get_transaction_health usa now()-stats_reset; com stats_reset NULL a tela /admin/db-health mostra taxa de rollback inflada (0,01 h) [supabase/migrations/20261117120000:584 sem COALESCE; débito herdado em docs/pendencias/_ordem.md]
  - O-10: Última definição no repo volta a chamar RPC com guarda de admin: banco recriado dá forbidden no cron. Produção tem a versão boa; falta versionar [supabase/migrations/20261203170000:114; snapshot 16/12 da produção mede direto do catálogo]
  - 10-04: Alerta roda em produção, mas o agendamento e a função correta não estão no repo; a ficha cita migration 20261202220000 inexistente [Banco: job 108 ativo; ls supabase/migrations sem 20261202220000; ficha 10-04]
  - H2-186: Funciona ao vivo; agendamento comentado no repo e a última definição versionada chama RPC que o cron não pode usar [20261202140000:127 e 20261202150000:111 comentados; jobs 108/109 ativos no banco]
- **Escopo — fazer:**
  1. Migration com a definição de `check_and_alert_rollback_wal` que está em produção.
  2. Em `get_transaction_health`, com `stats_reset` nulo devolver "sem base de comparação".
  3. Corrigir a ficha `10-04-alerta-rollback.md`.
- **Escopo — NÃO fazer:** não mudar limites do alerta.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/features/db-observability/hooks/useTransactionHealth.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] `pg_get_functiondef` igual entre banco local recriado e produção
  - [ ] Com `stats_reset` nulo a tela não mostra porcentagem
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E058)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E059 — Provar que a ferramenta oficial reconhece o histórico de migrations

- **Rastreio:** DB-NEW-07 (G)
- **Onda / ordem:** Onda 3 · depois de E056 · paralelizável com E057, E058, E060, E061
- **Objetivo de negócio:** a próxima migration não quebra por histórico fora do padrão.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - DB-NEW-07: Sufixo ".sql" normalizado, mas version ainda guarda "<timestamp>_<nome>"; falta provar que a CLI (migration list) reconhece [20261214030000 (sufixo); docs/contexto/supabase/migrations.md:302; aplicar-migration.yml:78]
- **Escopo — fazer:**
  1. Rodar `supabase migration list` contra um banco local com o mesmo histórico e registrar a diferença.
  2. Se não reconhecer, descrever aqui a correção para aprovação (não executar).
- **Escopo — NÃO fazer:** não alterar `schema_migrations` em produção.
- **Arquivos/objetos esperados:** `.github/workflows/aplicar-migration.yml`; `docs/pendencias/10-11-schema-migrations-sincronia.md`
- **Checklist de conclusão:**
  - [ ] Saída de `supabase migration list` anexada
  - [ ] Conclusão registrada em `docs/pendencias/10-11-schema-migrations-sincronia.md`
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E060 / fechar item / reabrir a etapa de origem)
  - [ ] Inventário atualizado: DB-NEW-07 → resolvido (E059)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E060 — Cadastrar as credenciais da Rodonaves nas edge functions

- **Rastreio:** RTE-192, RTE-199, 200 (E2) · H1-083, H1-089, H1-103, H1-105, H1-106, H1-107, H1-108 (H1)
- **Onda / ordem:** Onda 3 · depois de E003, E009 · paralelizável com E057, E058, E059, E063
- **Objetivo de negócio:** cotação, prazo, cobertura e rastreio da Rodonaves, já prontos, passam a responder.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D07 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-192: Teste com pedido real não feito; a edge está sem credenciais da RTE [fatos do banco: crons rte-sync respondem 503 RTE_NOT_CONFIGURED]
  - RTE-199, 200: Flags por transportadora prontas; a entrada em fases não começa sem credencial e a revisão de 30 dias depende dela [migration 20261210005000_flags_transportadora.sql; banco com 0 entregas e RTE em 503]
  - H1-083: Código corrigido; em produção a edge não tem credencial da RTE [RodonavesQuotation montado em CotacaoFrete.tsx:282; banco: 503 RTE_NOT_CONFIGURED]
  - H1-089: Payload, envelope e erro visível corrigidos; falta credencial da RTE na edge [src/pages/CotacaoMultiCanal.tsx:618; envelope success/data em rodonaves-api quotation (#1062)]
  - H1-103: As duas falhas foram corrigidas; falta credencial da RTE na edge [rodonaves-quotation.ts:139; success/data no HIT e no MISS do case quotation]
  - H1-105: Prazo agora vem da simulação; falta credencial da RTE na edge [supabase/functions/rodonaves-api/index.ts:2538 prazoPorCotacao; grep 01wapi vazio]
  - mais 3 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Gravar os secrets que `rodonaves-api` lê (nomes no catálogo `scripts/ops/set_missing_secrets.sh`).
- **Escopo — NÃO fazer:** não gravar credencial em tabela nem em código.
- **Arquivos/objetos esperados:** `supabase/functions/rodonaves-api/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Próxima rodada dos jobs 119 a 121 deixa de responder 503 `RTE_NOT_CONFIGURED`
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E061 — Comprovar a Rodonaves com um pedido real

- **Rastreio:** RTE-192, RTE-199, 200 (E2) · H1-083, H1-089, H1-103, H1-105, H1-106, H1-107, H1-108 (H1)
- **Onda / ordem:** Onda 3 · depois de E060 · paralelizável com E057, E058, E059, E063
- **Objetivo de negócio:** o time pode confiar na cotação e no rastreio da principal transportadora.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D07 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - RTE-192: Teste com pedido real não feito; a edge está sem credenciais da RTE [fatos do banco: crons rte-sync respondem 503 RTE_NOT_CONFIGURED]
  - RTE-199, 200: Flags por transportadora prontas; a entrada em fases não começa sem credencial e a revisão de 30 dias depende dela [migration 20261210005000_flags_transportadora.sql; banco com 0 entregas e RTE em 503]
  - H1-083: Código corrigido; em produção a edge não tem credencial da RTE [RodonavesQuotation montado em CotacaoFrete.tsx:282; banco: 503 RTE_NOT_CONFIGURED]
  - H1-089: Payload, envelope e erro visível corrigidos; falta credencial da RTE na edge [src/pages/CotacaoMultiCanal.tsx:618; envelope success/data em rodonaves-api quotation (#1062)]
  - H1-103: As duas falhas foram corrigidas; falta credencial da RTE na edge [rodonaves-quotation.ts:139; success/data no HIT e no MISS do case quotation]
  - H1-105: Prazo agora vem da simulação; falta credencial da RTE na edge [supabase/functions/rodonaves-api/index.ts:2538 prazoPorCotacao; grep 01wapi vazio]
  - mais 3 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Com uma nota real: cotar, ver prazo e cobertura, rastrear e conferir a gravação pelo sync.
  2. Ligar a entrada em fases por flag e marcar a revisão de 30 dias (etapas RTE 199 e 200).
- **Escopo — NÃO fazer:** não criar coleta paga.
- **Arquivos/objetos esperados:** `supabase/functions/rodonaves-api/index.ts`; `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] Cotação devolve valor e prazo na tela
  - [ ] Rastreio mostra os eventos da nota
  - [ ] Linha nova em `eventos_rastreio` criada pelo job
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E062 / fechar item / reabrir a etapa de origem)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E061)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E062 — Ligar o clima com chave válida e conferir as zonas de risco

- **Rastreio:** 03-24, 03-25, 05-09 (B) · GMAPS-111, GMAPS-113, GMAPS-112, GMAPS-120 (E1) · H1-179, H1-178 (H1) · H2-079, H2-081, H2-089, H2-101 (H2) · DB-NEW-03 (G)
- **Onda / ordem:** Onda 3 · depois de E003 · paralelizável com E057, E058, E059, E063
- **Objetivo de negócio:** previsão de atraso e mapa passam a considerar temporal.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D18 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - 03-24, H2-081: Código pronto; falta a chave real para o assistente receber clima [supabase/functions/_shared/weather.ts:69-73; docs/pendencias/10-13-secrets-placeholder.md:24,108]
  - 03-25: Código pronto; falta a chave real para o clima entrar no predict-delays [supabase/functions/_shared/weather.ts:69-73; docs/pendencias/10-13-secrets-placeholder.md:24,108]
  - 05-09, H1-179, H2-089: Produtor, cron e consumidor prontos e a edge já está no config.toml; risk_zones segue com 0 linhas sem a chave real [supabase/config.toml:82; src/pages/MapaRotas.tsx:77; fatos do banco: cron 111, risk_zones 0]
  - GMAPS-111: Escolher Weather API do Google ou OpenWeather; nenhuma das duas tem chave real hoje [docs/pendencias/10-13-secrets-placeholder.md:24]
  - GMAPS-113: Produtor, cron e consumidor prontos e a edge já está no config.toml; risk_zones segue com 0 linhas sem a chave real (congestionamento sem fonte) [supabase/config.toml:82; src/pages/MapaRotas.tsx:77; fatos do banco: cron 111, risk_zones 0]
  - H2-079: Código pronto; falta a chave real para o clima entrar na previsão [supabase/functions/_shared/weather.ts:69-73; docs/pendencias/10-13-secrets-placeholder.md:24,108]
  - mais 5 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Gravar `OPENWEATHER_API_KEY` no secret.
  2. Com zonas gravadas, desenhar a camada a partir de `risk_zones` no mapa e criar aviso quando a rota cruzar uma zona.
- **Escopo — NÃO fazer:** não contratar provedor pago de trânsito (D17).
- **Arquivos/objetos esperados:** `supabase/functions/_shared/weather.ts`; `supabase/functions/sync-risk-zones/index.ts`; `src/components/map/MapboxMap.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Chamada a `get-weather-data` devolve temperatura real
  - [ ] `risk_zones` recebe linha quando houver condição de risco num ponto de teste
  - [ ] Mapa desenha a zona de teste
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E062)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E063 — Rodar "quando o status mudar" no servidor

- **Rastreio:** UI-AutomacaoRegras-01 (C) · H2-136 (H2) · INV-5 (E3)
- **Onda / ordem:** Onda 3 · depois de E001 · paralelizável com E059, E060, E061, E062
- **Objetivo de negócio:** a regra dispara mesmo com todos os navegadores fechados.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - UI-AutomacaoRegras-01, H2-136: on_status_change ainda roda no navegador e só nas telas que chamam useRuleTriggers; levar para o trigger do servidor [supabase/migrations/20261203180000_motor_regras_servidor.sql:274-319 só on_create/on_update]
  - INV-5: Servidor roda on_create/on_update; "Quando status mudar", o padrão do editor, só dispara no navegador aberto [triggers tr_regras_* em triggers.md; useRuleTriggers.ts:27; RuleEditor.tsx:76]
- **Escopo — fazer:**
  1. Estender o gatilho do motor (`20261203180000_motor_regras_servidor.sql`) para mudança de status e desligar a execução no front (`useRuleTriggers.ts`).
- **Escopo — NÃO fazer:** não criar tipo novo de regra.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/migrations/20261203180000_motor_regras_servidor.sql`; `src/hooks/logistics/useRuleTriggers.ts`; `src/components/automation/RuleEditor.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Mudar status por SQL num banco local dispara a regra uma vez
  - [ ] Mudar pela tela não dispara em dobro
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: UI-AutomacaoRegras-01, H2-136, INV-5 → resolvido (E063)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E064 — Fazer a ação "enviar e-mail" das regras funcionar e converter as antigas

- **Rastreio:** H1-239 (H1) · H2-138, H2-139 (H2) · OLD-1128-14 (F)
- **Onda / ordem:** Onda 3 · depois de E063 · paralelizável com E059, E074
- **Objetivo de negócio:** a regra de negócio avisa quem precisa.
- **Tipo:** banco (dado) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-239: on_create/on_update e operadores já na tela; falta o e-mail: navegador leva 401 e o motor do servidor recusa a ação [useBusinessRules.tsx:123-129; resend-email/index.ts:26-34; 20261203180000_motor_regras_servidor.sql:215-219]
  - H2-138: Usuário logado leva 401 em resend-email e o motor do servidor não executa send_email; enfileirar pelo servidor [src/hooks/logistics/useBusinessRuleEngine.tsx:34; supabase/functions/resend-email/index.ts:26-34]
  - H2-139: XP, moedas e WhatsApp já saíram das opções; regras antigas gravadas com operador fora do padrão (equal) precisam ser conferidas e normalizadas [src/hooks/logistics/useBusinessRules.tsx:154-163; motor aceita só 'equals' (migration 20261203180000:73)]
  - OLD-1128-14: send_email é oferecido na tela e sempre falha no motor do servidor; nenhuma migration converte as regras antigas do banco [useBusinessRules.tsx:157-163; 20261203180000_motor_regras_servidor.sql RAISE 'nao executada no servidor']
- **Escopo — fazer:**
  1. O motor do servidor passa a enfileirar o e-mail por `resend-email` com segredo interno; o front deixa de chamar a edge.
  2. Converter em `business_rules` os operadores e ações fora do padrão atual, com backup das linhas.
- **Escopo — NÃO fazer:** não abrir `resend-email` a usuário logado.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/hooks/logistics/useBusinessRuleEngine.tsx`; `supabase/functions/resend-email/index.ts`; `src/hooks/logistics/useBusinessRules.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Regra de teste envia 1 e-mail e registra sucesso
  - [ ] `business_rules` sem operador ou ação fora da lista aceita
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E064)
- **Evidência a anexar no fechamento:** link da PR, aprovação, backup e consultas de antes e depois.
- **Rollback:** restaurar as linhas do backup registrado e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E065 — Disparar os webhooks de saída a partir do servidor

- **Rastreio:** 06-02 (B) · #79 (A)
- **Onda / ordem:** Onda 3 · depois de E063 · paralelizável com E059, E074
- **Objetivo de negócio:** parceiro é avisado também quando a mudança vem de transportadora ou job.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - 06-02: Despacho assinado existe, mas só sai do navegador (Envios, cotação, regras); mudança feita por webhook ou cron não avisa ninguém [freight-webhook-dispatch chamada só por src/lib/webhooksFrete.ts:24]
  - #79: Só o front dispara (Envios, regras e cotação Braspress); mudança vinda de sync ou webhook no servidor não chama o dispatch [freight-webhook-dispatch:84 existe; chamadas só em Envios.tsx:597]
- **Escopo — fazer:**
  1. Gatilho que enfileira a mudança de status e job que chama o despacho assinado já existente em `webhook-status`.
  2. Tirar o disparo do navegador.
- **Escopo — NÃO fazer:** não mudar o formato assinado.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/functions/freight-webhook-dispatch/index.ts`; `src/lib/webhooksFrete.ts`; `supabase/functions/carrier-webhook-receiver/index.ts`; `supabase/functions/_shared/notificarClientesDeStatus.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Mudança feita por job gera 1 entrega em `webhook_deliveries`
  - [ ] Mudança pela tela também gera só 1
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 06-02, #79 → resolvido (E065)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E066 — Tentar de novo os webhooks que falham e alinhar os eventos do Melhor Envio

- **Rastreio:** H1-192 (H1) · UI-GestaoMelhorEnvio-01 (C)
- **Onda / ordem:** Onda 3 · depois de E065 · paralelizável com E068, E069, E070, E072
- **Objetivo de negócio:** aviso não se perde por queda de minutos do parceiro.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-192: Reenvio é manual (redeliver); falta nova tentativa automática e mandar a fase canônica [webhook-status:209; WebhookManager.tsx; notificarClientesDeStatus.ts:36]
  - UI-GestaoMelhorEnvio-01: Já grava em client_webhooks, mas os eventos shipment.* nunca casam com o que webhook-status emite. Alinhar nomes ou emitir shipment.* [src/components/melhorenvio/MEWebhookPanel.tsx:18-22; supabase/functions/webhook-status/index.ts:82-91]
- **Escopo — fazer:**
  1. Nova tentativa automática com espera crescente e limite, enviando também a fase canônica.
  2. Usar no painel do Melhor Envio os nomes de evento que a edge emite.
- **Escopo — NÃO fazer:** não remover o reenvio manual.
- **Arquivos/objetos esperados:** `supabase/functions/webhook-status/index.ts`; `supabase/functions/_shared/notificarClientesDeStatus.ts`; `src/components/melhorenvio/MEWebhookPanel.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Destino que falha 2 vezes recebe na terceira
  - [ ] Evento configurado no painel do Melhor Envio dispara com status correspondente
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-192, UI-GestaoMelhorEnvio-01 → resolvido (E066)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
