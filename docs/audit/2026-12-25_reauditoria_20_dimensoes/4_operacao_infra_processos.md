# Parte 4. CI/CD, documentação, infraestrutura, monitoramento e processos

Reauditoria de 25/12/2026, `main` em `e7c8a510`. Resumo, scorecard e roadmap em [README.md](README.md).

Como foi verificado: leitura dos 19 workflows e dos documentos, 4 gates do repositório executados localmente (todos verdes), simulação do circuit breaker e da atomicidade da migration em Postgres 16 local, e estado ao vivo de GitHub, Vercel, Sentry e banco em 25/12 às 07:30 UTC.

---

## 5. CI/CD: 5,0 (peso ×1, era 4,5)

**Por que essa nota.** Os gates ficaram honestos: o Deno reprova de verdade, há checagem de tipos das edges e gates de rollback, SECURITY DEFINER e OpenAPI. A proteção da `main` passou a valer também para admin (conferido: `enforce_admins` ligado, 10 checks). Não é maior porque o caminho até produção continua solto.

**Achados**

- **CRÍTICA. Token da conta Supabase exposto a código de PR no E2E**: detalhe na dimensão 16.
- **ALTA (nº 40 e 41, aberto). Edges publicam sem esperar a CI e sem fila.** `deploy-functions.yml:9-12,23-62`: push direto, sem `concurrency`, sem `timeout-minutes`, sem checagem depois. Foi assim que a quebra dos webhooks foi ao ar.
- **ALTA (nº 10, parcial). Migration pode ser aplicada de qualquer branch.** `aplicar-migration.yml:25-34` não confere a branch. O registro de versões foi corrigido.
- **MÉDIA. A migration perde a atomicidade.** 13 migrations e 20 dos 119 rollbacks trazem `COMMIT` próprio, que encerra a transação do workflow. Reproduzido em Postgres local: tabela criada com registro falhando.
- **MÉDIA. Nenhum gate acusa migration mergeada e não aplicada.** `types-sync.yml:287-294` chama um script que depende de arquivo inexistente e traduz o erro como "sem pendência". Há 3 pendentes agora.
- **MÉDIA. Relatório do Playwright publicado por 7 dias em repositório público** quando o E2E falha, com o trace das requisições (`playwright.config.ts:7,12`, `e2e.yml:58-64`).
- **PARCIAL (nº 43).** 41 de 81 `uses:` com SHA; CLI `latest` em 2 workflows.
- **ABERTO.** Node 22 na CI e 24 na Vercel, sem `.nvmrc`; 0 tag de versão; 8 environments sem nenhuma regra de proteção.

**Checklist.** ✔ lint, tipos, testes e build em PR, testes das edges, deploy automático, `enforce_admins` · parcial: segurança no pipeline (CodeQL só agendado, PR #1315 aberta), migration com gate, rollback, supply chain · ✘ deploy após CI verde, fila e checagem, preview por PR, versão.

**Gaps para 10/10.** Deploy preso à CI verde do mesmo SHA e em fila; trava de branch e aprovação na migration; gate de migration pendente; 81 de 81 actions com SHA; uma suíte por PR no Node da produção.

**Ações corretivas** (todas mexem em CI, então a PR fica aberta para o dono)

1. `[CRÍTICA] [CI/CD] — Deploy de edge depois da CI, em fila e com checagem`
   - Impacto: Alto · Esforço: Médio · Tipo: Config · Arquivos: `deploy-functions.yml`, `ci.yml`
   - Descrição técnica: `workflow_run` com `conclusion == 'success'` na `main`, `concurrency` sem cancelamento, `timeout-minutes: 20`, CLI fixa, chamada final a `/functions/v1/health`; em `ci.yml`, cancelar só em PR.
   - Critério de aceite: SHA com CI vermelha não publica; dois merges seguidos não se sobrepõem.
2. `[ALTA] [CI/CD] — Prender a migration à main e recusar COMMIT interno`
   - Impacto: Alto · Esforço: Baixo · Tipo: Config · Arquivos: `aplicar-migration.yml`, `scripts/ci/check-rollbacks.mjs`
   - Descrição técnica: `if: github.ref == 'refs/heads/main'`, environment `banco-escrita` com revisor, `concurrency`; falhar com `grep -Eqi '^[[:space:]]*(BEGIN|COMMIT)[[:space:]]*;'`.
   - Critério de aceite: disparo de outra branch termina `skipped`.
3. `[ALTA] [CI/CD] — Gate real de migration pendente`
   - Impacto: Alto · Esforço: Médio · Tipo: Código · Arquivos: `scripts/db-audit/`, `types-sync.yml`
   - Descrição técnica: portar `check-migration-drift.mjs`; código inesperado é falha.
   - Critério de aceite: migration pendente há mais de 24 h abre issue atribuída.
4. `[MÉDIA] [CI/CD] — SHA nas actions e versões fixas`
   - Impacto: Médio · Esforço: Baixo · Tipo: Config · Arquivos: 8 workflows, `.nvmrc`, `package.json`
   - Descrição técnica: fixar os 40 `uses:` restantes, Deno e CLI do `toolchain.json`, Node 24.
   - Critério de aceite: 0 `uses:` sem SHA completo.

---

## 7. Documentação: 5,0 (peso ×1, era 4,5)

**Por que essa nota.** Os runbooks admitem o que não existe, o OpenAPI é gerado e cobre 54 das 55 edges e o `AGENTS.md` tem números conferidos por gate. Não é maior porque os documentos de emergência se contradizem e o volume triplicou.

**Achados**

- **ALTA. Os documentos não concordam sobre qual é a produção.** `docs/agentes/deploy.md:7-9` e `AGENTS.md:119-122` dizem que o projeto da Vercel é `loggi-flow-v2-pro` e que `loggi-flow-v2` não existe mais. Conferido em 25/12: o projeto ligado ao repositório e ao domínio de produção é **`loggi-flow-v2`**, no time `promo-brindes-2027`. Já `DISASTER_RECOVERY.md:10,13`, `RUNBOOK_BACKUP.md:9,59` e `INCIDENT_PLAYBOOK.md:7` citam o nome certo com o time errado (`juca1`).
- **MÉDIA.** O playbook manda digitar `APLICAR` para reverter o banco; o workflow exige `REVERTER` (`aplicar-migration.yml:41-44`).
- **MÉDIA.** Perda de dado aceita: 24 h, 2 h ou "o segundo exato", conforme o documento. Prazo de SEV-2: 1 h ou 30 min.
- **PIOROU.** `docs/agentes/github-ci.md` diz 6 workflows (são 19) e 9 checks (são 10); `banco.md` diz 244 migrations (são 380). São 610 `.md`, contra 272.
- **ABERTO.** `CHANGELOG.md:8` parado em 02/09, com 745 commits desde 28/11; `ER_DIAGRAM.md` com 6 entidades de 161 tabelas; contatos de emergência inexistentes; `docs/contexto/` congelado em 16/12 na `main`.

**Checklist.** ✔ regras para agentes, dicionário antigo marcado · parcial: README, onboarding, API, ADR, modelo de dados, runbooks · ✘ changelog.

**Gaps para 10/10.** Emergência com projeto, comando e contato certos, testada em simulado; um RPO; números de `docs/agentes` conferidos por gate; changelog por entrega; documentos datados arquivados.

**Ações corretivas**

1. `[ALTA] [DOCUMENTAÇÃO] — Corrigir os documentos de emergência e de deploy`
   - Impacto: Alto · Esforço: Baixo · Tipo: Documentação · Arquivos: `DISASTER_RECOVERY.md`, `RUNBOOK_BACKUP.md`, `INCIDENT_PLAYBOOK.md`, `INCIDENT_RESPONSE.md`, `SLO.md`, `SRE_HANDBOOK.md`, `AGENTS.md`, `docs/agentes/deploy.md`
   - Descrição técnica: projeto `loggi-flow-v2`, time `promo-brindes-2027`; `REVERTER`; um RPO e um prazo por severidade; contato definido pela direção.
   - Critério de aceite: `grep -rnE 'juca1|loggi-flow-v2-pro|squad-sre@' docs/*.md docs/agentes AGENTS.md` = 0.
2. `[MÉDIA] [DOCUMENTAÇÃO] — Gate de fatos para docs/agentes`
   - Impacto: Médio · Esforço: Baixo · Tipo: Código · Arquivos: `scripts/ci/check-agents-facts.mjs`
   - Descrição técnica: conferir workflows, checks, migrations, edges e Node.
   - Critério de aceite: número errado em `github-ci.md` reprova a CI.
3. `[MÉDIA] [DOCUMENTAÇÃO] — Changelog por entrega e docs/contexto fora da main`
   - Impacto: Médio · Esforço: Baixo · Tipo: Processo · Arquivos: `CHANGELOG.md`, `docs/contexto/`
   - Descrição técnica: gerar a partir dos commits convencionais, em linguagem de quem usa.
   - Critério de aceite: há entrada de dezembro; o contexto vive só na branch própria.

---

## 8. Infraestrutura: 4,0 (peso ×1, era 4,0)

**Por que essa nota.** Melhoraram os headers, o `config.toml` e o arquivamento contínuo do banco (87.952 arquivos, 0 falha). Continua sem ambiente de teste, sem cópia própria e sem restauração testada, e a produção volta a parar por limite de deploys.

**Conferido em 25/12**

- **A produção não está parada desde 07/12**, como `docs/agentes/deploy.md` sugere. O último deploy bom é de 24/12 às 21:17 UTC (`895f9bac`). Mas os dois seguintes, inclusive o HEAD, estão **BLOCKED**: as correções #1321 (cor primária) e #1322 (ficha do envio) não chegaram a quem usa.
- Variáveis da Vercel: segredos de servidor presentes sem uso (dimensão 16) e `VITE_SENTRY_DSN` ausente (dimensão 10).
- Rodonaves sem credencial nas edges (dimensão 11). `docs/pendencias/10-13` lista 13 integrações com valor de exemplo; as outras não foram conferidas.

**Achados**

- **ALTA. A saída por limite de deploys não foi resolvida.** `vercel.json` usa `ignoreCommand`, que evita construir, mas o deploy ainda é criado e conta no limite. Falta `git.deploymentEnabled`.
- **ALTA (nº 11, aberto). Sem cópia própria e sem restauração testada.** O único script é da plataforma antiga (`scripts/ops/backup_origem.sh`), e `RUNBOOK_BACKUP.md` §3 admite que não há teste.
- **ALTA. Sem ambiente de teste**: E2E e testes de acesso usam produção.
- **MÉDIA (nº 47, aberto). Edge removida do repositório não é despublicada** (`deploy-functions.yml:59-61`).
- **MÉDIA (nº 49, aberto). A CI usa credencial total do banco de hora em hora** (`contexto-ia.yml`).
- **MÉDIA. Rollback nunca é executado antes de precisar**: 262 das 380 migrations isentas; vários com `DROP TABLE ... CASCADE`.
- **MÉDIA.** Troca da `service_role` e da senha do Postgres pendente em `docs/agentes/deploy.md`.
- **BAIXA.** `deno.lock` fora do git e `supabase-js` em versão flutuante nas edges.

**Checklist.** ✔ headers, migrations versionadas, SSL no banco · parcial: infraestrutura como código, gestão de segredos · ✘ ambientes separados, backup comprovado, reversibilidade testada, produção igual à `main`.

**Gaps para 10/10.** Produção que acompanha a `main`; cópia diária fora do provedor com restauração mensal medida; ambiente de teste recriável; papel de leitura para a CI; segredos trocados.

**Ações corretivas**

1. `[CRÍTICA] [INFRA] — Parar de gastar o limite da Vercel com branch de agente`
   - Impacto: Alto · Esforço: Baixo · Tipo: Config · Arquivos: `vercel.json`
   - Descrição técnica: `"git": { "deploymentEnabled": { "main": true, "claude/**": false, "dependabot/**": false } }`, incluindo os demais prefixos usados. Se ainda faltar cota, o plano é decisão de custo.
   - Critério de aceite: push em branch de agente não cria deploy; produção `READY` com o SHA da `main`.
2. `[CRÍTICA] [INFRA] — Cópia própria e restauração mensal`
   - Impacto: Alto · Esforço: Médio · Tipo: Config/Processo (local e custo são decisão do dono) · Arquivos: workflow novo, `RUNBOOK_BACKUP.md`
   - Descrição técnica: `pg_dump` diário cifrado em armazenamento privado, nunca como artefato; restauração mensal em Postgres efêmero comparando contagens.
   - Critério de aceite: 7 cópias em 7 dias e restauração com tempo registrado.
3. `[ALTA] [INFRA] — Limpar e trocar segredos`
   - Impacto: Alto · Esforço: Médio · Tipo: Config/Processo (precisa de janela combinada) · Arquivos: variáveis da Vercel, secrets das edges e do GitHub
   - Descrição técnica: apagar da Vercel os segredos de servidor, trocar `service_role` e senha do Postgres.
   - Critério de aceite: a credencial antiga é recusada e crons e edges respondem 200.
4. `[ALTA] [INFRA] — Remover edges órfãs no deploy`
   - Impacto: Médio · Esforço: Baixo · Tipo: Config · Arquivos: `deploy-functions.yml`
   - Descrição técnica: comparar publicadas e diretórios.
   - Critério de aceite: 0 diferença.
5. `[MÉDIA] [INFRA] — Papel só de leitura para a CI`
   - Impacto: Médio · Esforço: Baixo · Tipo: Migration/Config · Arquivos: `contexto-ia.yml`, `types-sync.yml`
   - Descrição técnica: role com SELECT nos catálogos usados.
   - Critério de aceite: INSERT com a credencial da CI é recusado.

---

## 9. Logging e monitoramento: 4,5 (peso ×1, era 3,0)

**Por que essa nota.** O monitoramento parou de mentir, e isso foi conferido no banco: 5 serviços medidos por sonda, alerta de regressão de volta a 6 em 7 dias, 40 crons sem falha em 7 dias e nenhum 401. Não é maior porque falha automática ainda não chega a ninguém.

**Achados**

- **ALTA. Ninguém é avisado.** A sincronização da Rodonaves falha de hora em hora com 503 e nada avisou. As 11.004 notificações do sistema têm 0 leitura. O canal Slack está com valor de exemplo.
- **ALTA (nº 50, parcial). Cron "com sucesso" só mede o envio**: nenhum código lê `net._http_response`.
- **MÉDIA. O log tático da regressão nunca grava**: `db-regression-monitor/index.ts:96-108` usa um tipo que o CHECK recusa e não confere o retorno. O número da consulta perde precisão (`:83`).
- **PARCIAL (nº 52).** 8 pontos ainda registram erro como `{}`, entre eles `new-device-alert:392`, `lalamove-webhook:262` e `predict-delays:407,436`.
- **ABERTO. Sem monitor externo**: o Sentry da empresa não tem monitor para este sistema.
- **BAIXA.** Mascaramento de dado pessoal opcional, usado em 8 edges; sem usuário nem nível nos logs.

**Checklist.** ✔ log estruturado, id de correlação, saúde real · parcial: erro com mensagem e pilha, mascaramento, alerta para pessoa · ✘ nível configurável, monitor externo.

**Gaps para 10/10.** Vigia das respostas dos crons com e-mail; monitor externo; erro sempre com mensagem e pilha; máscara por padrão.

**Ações corretivas**

1. `[ALTA] [MONITORAMENTO] — Vigia de rotinas com aviso a uma pessoa`
   - Impacto: Alto · Esforço: Médio · Tipo: Código/Migration (quem recebe é decisão do dono) · Arquivos: `supabase/functions/cron-watchdog/` (novo)
   - Descrição técnica: a cada 15 min, contar respostas fora de 2xx em `net._http_response`; 3 falhas do mesmo destino em 1 h geram um e-mail, com espera de 6 h.
   - Critério de aceite: job de teste quebrado avisa em até 30 min.
2. `[MÉDIA] [MONITORAMENTO] — Monitor externo de disponibilidade`
   - Impacto: Alto · Esforço: Baixo · Tipo: Config (custo é decisão do dono) · Arquivos: serviço externo, `docs/SLO.md`
   - Descrição técnica: site e `/functions/v1/health` a cada 5 min.
   - Critério de aceite: queda simulada avisa em 10 min.
3. `[MÉDIA] [MONITORAMENTO] — Erro com conteúdo e máscara por padrão`
   - Impacto: Médio · Esforço: Baixo · Tipo: Código · Arquivos: `_shared/logger.ts`, `db-regression-monitor/index.ts`
   - Descrição técnica: serializar `Error` no logger, aplicar `redact` sempre, gravar tipo aceito e `queryid::text`.
   - Critério de aceite: `new Error("x")` gera linha com mensagem e pilha.

---

## 10. Observabilidade: 3,5 (peso ×1, era 3,0)

**Por que essa nota.** O rastreio de navegação entrou, o mesmo identificador liga tela e edge e erros de widget são capturados no código. Nada disso chega a lugar nenhum: **o Sentry está desligado em produção**.

**Achados**

- **ALTA. Sentry sem endereço em produção.** `src/main.tsx:9` só liga com `VITE_SENTRY_DSN`, ausente no projeto da Vercel, e o Sentry da empresa não tem nenhum evento deste sistema em 14 dias (conferido em 25/12). Tela quebrada só é descoberta quando alguém reclama.
- **ABERTO (nº 55).** Sem `release`, sem source map, sem filtro de dado pessoal; `registrar_crash_ui` descarta o detalhe acima de 2.048 caracteres.
- **PARCIAL (nº 57).** Telemetria grava acessos locais: mais de 99% das linhas em 7 dias.
- **PARCIAL.** Volume, erro e tempo medidos só nas transportadoras; metas do `docs/SLO.md` sem alerta.
- **BAIXA.** `ErrorBoundary.tsx:172` diz "Suporte Notificado" sem ter avisado ninguém.

**Checklist.** ✔ painel de saúde, correlação até a edge · parcial: métricas por serviço, experiência real · ✘ captura de erro ativa, source map e versão, metas com alerta.

**Gaps para 10/10.** Erro com arquivo, linha e versão; dado pessoal limpo; p95 e taxa de erro das 55 edges; três metas com alerta.

**Ações corretivas**

1. `[ALTA] [OBSERVABILIDADE] — Ligar o Sentry com versão, source map e máscara`
   - Impacto: Alto · Esforço: Médio · Tipo: Config/Código (dependência nova de build) · Arquivos: variáveis da Vercel, `src/main.tsx`, `vite.config.ts`
   - Descrição técnica: projeto próprio no Sentry, DSN na Vercel, `release` com o SHA, `beforeSend` que mascara e-mail, CPF, telefone e token.
   - Critério de aceite: erro forçado aparece com `src/...:linha` e SHA; 0 `.map` no `dist`.
2. `[MÉDIA] [OBSERVABILIDADE] — Volume, erro e p95 por edge`
   - Impacto: Alto · Esforço: Médio · Tipo: Código/Migration · Arquivos: `_shared/observability.ts` (novo)
   - Descrição técnica: gravar 100% dos erros e amostra dos sucessos, por 30 dias.
   - Critério de aceite: uma consulta mostra as 55 edges com total, erro e p95 de 24 h.
3. `[MÉDIA] [OBSERVABILIDADE] — Telemetria sem ambiente local`
   - Impacto: Médio · Esforço: Baixo · Tipo: Código · Arquivos: `src/lib/telemetria.ts`, `usePerformanceMonitor.ts`
   - Descrição técnica: não enviar de `localhost`; `durationThreshold: 40`; CLS por sessão.
   - Critério de aceite: 0 linha local em 24 h.

---

## 13. Operacionalidade: 4,5 (peso ×1, era 3,5)

**Por que essa nota.** Dá para desligar uma transportadora pela tela de administração, há caminho oficial para reverter o banco e a cotação avisa por canal quando algo falha. Não é maior porque a chave vale na tela e não no servidor, e o disjuntor não protege.

**Achados**

- **ALTA. O disjuntor do gateway nunca abre.** O adaptador captura toda exceção e devolve um envelope (`_shared/carrierAdapter.ts:270-308`); o disjuntor vê sucesso (`carrierGateway.ts:260-263`). O teste usa um disjuntor falso que já nasce aberto.
- **MÉDIA. Nas integrações diretas ele abre por engano**: sucesso não zera a contagem. Reproduzido: 300 sucessos com 3 falhas espaçadas bloqueiam a transportadora por 60 s. CEP errado também conta.
- **PARCIAL (nº 46 e 60). Chave de desligar ignorada no servidor**: `lalamove-api`, `melhor-envio-api` e `evolution-whatsapp` não leem flag.
- **MÉDIA. Gravação de cotação pode se repetir até 3 vezes** (`CircuitBreaker.ts:34-45`, `logisticsService.ts:112`).
- **ABERTO.** Sem voltar edge por versão; aba antiga quebra após deploy; sem plantão nem contato real.

**Checklist.** ✔ degradação visível · parcial: desligar integração, repetição segura, rollback do front e do banco · ✘ disjuntor eficaz, rollback de edge, troca de versão sem quebra, plantão.

**Gaps para 10/10.** Chave respeitada no servidor; disjuntor que abre quando, e só quando, a transportadora cai; volta de edge por versão; simulado por trimestre.

**Ações corretivas**

1. `[ALTA] [OPERACIONALIDADE] — Disjuntor que reflete a transportadora`
   - Impacto: Alto · Esforço: Médio · Tipo: Código · Arquivos: `_shared/circuitBreaker.ts`, `_shared/carrierGateway.ts`, `rodonaves-api/index.ts`
   - Descrição técnica: zerar a contagem em sucesso; função `contaComoFalha(resultado)` para envelope com erro repetível, 5xx e 429; erro do usuário não conta.
   - Critério de aceite: 3 envelopes de 503 abrem; 300 sucessos com 3 falhas mantêm fechado; 10 respostas 400 mantêm fechado.
2. `[ALTA] [OPERACIONALIDADE] — Chave de desligar no servidor`
   - Impacto: Alto · Esforço: Baixo · Tipo: Código · Arquivos: as 3 edges citadas e `rodonaves-api`
   - Descrição técnica: ler a flag no início, com cache de 60 s, e responder 503 com código estável.
   - Critério de aceite: flag desligada devolve 503 sem chamada externa.
3. `[MÉDIA] [OPERACIONALIDADE] — Voltar edge por versão e não repetir escrita`
   - Impacto: Médio · Esforço: Baixo · Tipo: Config/Código · Arquivos: `deploy-functions.yml`, `BaseService.ts`
   - Descrição técnica: entrada `ref` validada como SHA da `main`; 0 repetição em INSERT.
   - Critério de aceite: volta de uma edge em menos de 5 min; insert que falha é chamado uma vez.

---

## 20. Operações e processos: 4,5 (peso ×1, era 5,0)

**Por que essa nota.** A disciplina de escrita é boa: 665 de 745 commits desde 28/11 por PR, fichas com evidência, inventário semanal. Cai meio ponto porque mudança com efeito em produção entra sem prova de efeito (Z-1, Z-2, webhooks), incidentes ficam sem análise e aviso de falha não tem dono.

**Achados**

- **ALTA. Volume acima da capacidade de conferir.** 745 commits em 27 dias, 107 num só dia. Três correções desta amostra foram dadas como feitas sem efeito real.
- **ALTA (nº 42, aberto). Aviso cobre 3 de 19 workflows** e ignora `cancelled` (`notifica-falha-main.yml:12-15,30`). Conferido em 25/12: 5 issues automáticas abertas sem responsável (#1251, #149, #148, #117, #35), entre elas a do `types-sync`, que apontava as migrations pendentes.
- **MÉDIA. Três incidentes de dezembro sem análise**: tela branca (#585), 503 em 14/12 e bloqueio de deploys. `SRE_HANDBOOK.md:26` exige em 48 h.
- **MÉDIA.** 174 fichas de pendência; levantamento de 14/12 contava 1.330 itens abertos, 239 do dono, sem prazo.
- **PARCIAL (nº 45).** Alertas do CodeQL: de 14 para 3, ainda sem triagem registrada.
- **ABERTO.** Revisão não obrigatória, padrão de commit não conferido, Dependabot sem agrupamento (8 PRs abertas), 0 tag.

**Checklist.** ✔ fluxo por PR, inventário periódico · parcial: commits, aviso de falha, pendências com dono · ✘ revisão, análise de incidente, lote pequeno até produção.

**Gaps para 10/10.** Prova de efeito em toda mudança de banco e edge; análise em 48 h; aviso para todo workflow crítico, com responsável; decisões da direção com prazo.

**Ações corretivas**

1. `[ALTA] [PROCESSOS] — "Pronto" só com prova em produção`
   - Impacto: Alto · Esforço: Baixo · Tipo: Processo · Arquivos: `AGENTS.md`, `.github/pull_request_template.md`
   - Descrição técnica: PR de permissão ou de edge só fecha com a consulta ou a chamada que mostra o efeito, colada na PR.
   - Critério de aceite: o modelo de PR tem o campo e as próximas PRs de banco o preenchem.
2. `[ALTA] [PROCESSOS] — Aviso para todos os workflows críticos`
   - Impacto: Alto · Esforço: Baixo · Tipo: Config · Arquivos: `notifica-falha-main.yml`
   - Descrição técnica: incluir CI Nexus, Security, `types-sync` e migration; tratar `cancelled` e `timed_out`; atribuir a uma pessoa.
   - Critério de aceite: execução cancelada na `main` abre issue atribuída.
3. `[MÉDIA] [PROCESSOS] — Análise dos três incidentes`
   - Impacto: Médio · Esforço: Baixo · Tipo: Processo · Arquivos: `docs/postmortems/` (novo)
   - Descrição técnica: linha do tempo, causa, o que evitaria, ação com dono.
   - Critério de aceite: três arquivos publicados.
4. `[BAIXA] [PROCESSOS] — Commit conferido, Dependabot agrupado e versão`
   - Impacto: Médio · Esforço: Baixo · Tipo: Config · Arquivos: `.husky/commit-msg`, `.github/dependabot.yml`
   - Descrição técnica: commitlint no título da PR, grupos por ecossistema, tag por publicação.
   - Critério de aceite: no máximo 3 PRs de dependência por semana.
