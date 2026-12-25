# Fechamento: documentação verdadeira, inventário zerado e prova do que foi entregue

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E191 — Corrigir os documentos de segurança e LGPD

- **Rastreio:** #63, O-16, #70 (A) · INV-13 (E3)
- **Onda / ordem:** Fechamento · depois de E033, E190 · sequencial
- **Objetivo de negócio:** documento de segurança não promete o que não existe.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #63: Relatório ainda diz 10/10 e sem falhas críticas ou altas, com itens S1/S6/S10 abertos [docs/SECURITY_AUDIT_REPORT.md:13-15]
  - O-16, INV-13: Retratos antigos foram arquivados; restam selos 10/10 no relatório de segurança, no onboarding e no playbook [SECURITY_AUDIT_REPORT.md:13; ONBOARDING.md:1; INCIDENT_PLAYBOOK.md:3; #1248]
  - #70: Playbook ainda diz que error_events.user_id é NOT NULL; nenhuma edge grava nessa tabela [INCIDENT_PLAYBOOK.md:21; grep error_events em supabase/functions = 0]
- **Escopo — fazer:**
  1. Tirar os selos 10/10 e "sem falhas críticas" de `SECURITY_AUDIT_REPORT.md`, `ONBOARDING.md` e `INCIDENT_PLAYBOOK.md`; corrigir a nota sobre `error_events.user_id`.
- **Escopo — NÃO fazer:** não descrever falha ainda aberta em repositório público.
- **Arquivos/objetos esperados:** `docs/SECURITY_AUDIT_REPORT.md`; `docs/INCIDENT_PLAYBOOK.md`; `docs/ONBOARDING.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -rn "10/10" docs/SECURITY_AUDIT_REPORT.md docs/ONBOARDING.md docs/INCIDENT_PLAYBOOK.md` → 0 ocorrências
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E191)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E192 — Corrigir as regras de negócio e as referências para agentes

- **Rastreio:** #64, #65, #71, A-23 (A) · _linha-de-base, _regras-de-negocio, _ordem (B) · OBS-D-07 (documento-mestre/README 14/12)
- **Onda / ordem:** Fechamento · depois de E098 · sequencial
- **Objetivo de negócio:** agente não erra por ler regra velha.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #64: integracoes.md ainda diz que deploy-functions é manual e merge não publica; o workflow publica em push na main [docs/agentes/integracoes.md:75 contra deploy-functions.yml:8-11; playbook e AGENTS.md já corrigidos]
  - #65: Flags corrigidas; doc ainda diz que só entregas usa version (coletas e transportadoras usam) e que não existe hook com sufixo Real [docs/agentes/regras-dominio.md:36 e :54; useLogisticaReversaReal.tsx existe; Transportadoras.tsx:393]
  - #71: Diz que fretes_internos não tem deleted_at, que MFA é obrigatório e que o Bitrix24 está ativo; os três são falsos hoje [docs/pendencias/_regras-de-negocio.md:14-15,36; types.ts fretes_internos.deleted_at; banco: 0 fatores MFA]
  - A-23: Doc ainda diz que coletas e transportadoras não mandam a versão; as duas já mandam [docs/agentes/regras-dominio.md:36-38 contra PickupDialog.tsx:295 e Transportadoras.tsx:393]
  - _linha-de-base: Piso ainda lista Bitrix24 e OCR de comprovante como funcionando [docs/pendencias/_linha-de-base.md:14; ocr-receipt-processor devolve implemented:false]
  - _regras-de-negocio: Seguem erradas: fretes_internos sem deleted_at, MFA obrigatório e user_ranks legível por anon [_regras-de-negocio.md:14,42,44; useDeletedRecords.ts:14-21 usa deleted_at; banco: 0 fatores MFA]
  - mais 2 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. `regras-dominio.md` (versão em coletas e transportadoras), `_regras-de-negocio.md` (MFA, `deleted_at`, `user_ranks`), `integracoes.md` (deploy automático), `_linha-de-base.md` e `_ordem.md`.
  2. Trocar em `docs/agentes/integracoes.md` o A-Ticket pelo canal real.
- **Escopo — NÃO fazer:** não reescrever o documento inteiro.
- **Arquivos/objetos esperados:** `docs/agentes/regras-dominio.md`; `docs/pendencias/_regras-de-negocio.md`; `docs/agentes/integracoes.md`; `docs/pendencias/_linha-de-base.md`; `docs/pendencias/_ordem.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Cada afirmação trocada cita arquivo ou consulta
  - [ ] `node scripts/ci/check-doc-paths.mjs` → sai 0
  - [ ] `grep -n "ATICKET" docs/agentes/integracoes.md` → 0 ocorrências
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E192)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E193 — Atualizar ou arquivar os retratos antigos

- **Rastreio:** #72, #78, A-11 (A) · GMAPS-009 (E1) · PRD-1 (E3)
- **Onda / ordem:** Fechamento · depois de E190 · sequencial
- **Objetivo de negócio:** só existe um retrato do sistema, e ele é atual.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #72, GMAPS-009: Linhas 341 e 374 ainda marcam Mapbox ✅ e get-mapbox-token implantada; só o topo avisa que o documento é histórico [ESTADO_ATUAL.md:3-11 (aviso de histórico) e :341,374]
  - PRD-1: docs/prod-readiness.md ainda diz 61 rotas; a lista real e testada está em rotasComElemento.ts [docs/prod-readiness.md:9; src/lib/rotasComElemento.ts:116-261]
  - #78: Documento parado em 14/11 (43 funções, 61 rotas, 28 crons, Bitrix24). Refazer a medição ou arquivar em docs/audit/historico [docs/prod-readiness.md:3,24-33; hoje há 56 pastas de edge e 380 migrations]
  - A-11: Linha do Mapbox segue afirmando que o token está presente no ambiente (o arquivo já se declara histórico) [ESTADO_ATUAL.md:374; aviso de histórico em :3-10]
- **Escopo — fazer:**
  1. Arquivar `prod-readiness.md` e `ESTADO_ATUAL.md` em `docs/audit/historico/` ou refazer a medição.
- **Escopo — NÃO fazer:** não apagar histórico.
- **Arquivos/objetos esperados:** `ESTADO_ATUAL.md`; `docs/prod-readiness.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Nenhum dos dois na raiz ou em `docs/` com número de novembro
  - [ ] Links para eles corrigidos
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E193)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E194 — Corrigir arquitetura, disponibilidade e desastre

- **Rastreio:** O-12, O-14, O-19, O-20 (A) · OBS-J-01 (documento-mestre/README 14/12)
- **Onda / ordem:** Fechamento · depois de E031, E178 · sequencial
- **Objetivo de negócio:** em emergência, o plano bate com a realidade.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - O-12: SLO.md ainda cita o cron 55, removido; a sonda real é o job 107 (health-probe a cada 5 min) [docs/SLO.md:11; docs/pendencias/_ordem.md: 20261202210000 remove job 55]
  - O-14: Nível 3 foi corrigido, mas o nível 1 do C4 ainda desenha o Bitrix24, já descomissionado, e não mostra o barramento de eventos [docs/ARCHITECTURE_C4.md:10,18 (Bitrix24) e seção Level 3 com KanbanEntregas]
  - O-19: RPO continua '< 2 horas' no SLO e 24 h no plano de desastre. Falta alinhar os dois ao backup diário real [docs/SLO.md (tabela Integridade, RPO < 2 horas); docs/DISASTER_RECOVERY.md:5 (24 hours)]
  - O-20: ADR-0001 ainda declara Lovable Cloud como backend; falta marcar como substituída e apontar Supabase Cloud + Vercel [docs/adr/0001-stack-choice.md, seções Decision e Consequences]
  - OBS-J-01: Dois ADRs com o número 0017
- **Escopo — fazer:**
  1. SLO sem o cron 55; perda máxima de dado igual em `SLO.md` e `DISASTER_RECOVERY.md`; C4 sem Bitrix24 e com o barramento; ADR-0001 marcada como substituída.
  2. Renumerar um dos dois ADRs 0017 e corrigir os links.
- **Escopo — NÃO fazer:** não prometer meta sem medição.
- **Arquivos/objetos esperados:** `docs/SLO.md`; `docs/ARCHITECTURE_C4.md`; `docs/DISASTER_RECOVERY.md`; `docs/adr/0001-stack-choice.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Mesmo RPO nos dois documentos
  - [ ] `grep -in "bitrix" docs/ARCHITECTURE_C4.md` → 0 ocorrências
  - [ ] `ls docs/adr | cut -c1-4 | sort | uniq -d` → vazio
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E194)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E195 — Encerrar o Bitrix24 nos documentos e planos

- **Rastreio:** O-17 (A) · H1-243 (H1) · H2-210, H2-211 (H2)
- **Onda / ordem:** Fechamento · depois de E009 · sequencial
- **Objetivo de negócio:** ninguém volta a investir no que foi desligado.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - O-17: Seção Bitrix24 com IDs 1502/1690, URL e item do checklist continua no documento [docs/INTEGRACAO_CONFIG.md:149-171,181]
  - H1-243: Tela, menu, cartão e botão removidos; resta a seção Bitrix em INTEGRACAO_CONFIG.md (token antigo: ver 05-14) [c252a24f; docs/INTEGRACAO_CONFIG.md:149-171]
  - H2-210: Chaves e alerta saíram; IDs de SPA seguem em INTEGRACAO_CONFIG e o Bitrix ainda aparece em C4, prod-readiness e runbook de backup [INTEGRACAO_CONFIG.md:160-161; ARCHITECTURE_C4.md:10; prod-readiness.md:20; RUNBOOK_BACKUP.md:60]
  - H2-211: Nenhuma etapa Bitrix foi marcada como cancelada nos 4 planos; MELHORIAS ainda a dá como ✅ [PLANO_TRANSPORTADORAS…:2897; PLANO_BRASPRESS…:276,576; PLANO_FRONTEND…:274; PLANO_MELHORIAS_2026.md:31]
- **Escopo — fazer:**
  1. Remover a seção de `INTEGRACAO_CONFIG.md` e do runbook; marcar como canceladas as etapas Bitrix dos 4 planos e de `MELHORIAS.md`.
- **Escopo — NÃO fazer:** não apagar a decisão registrada.
- **Arquivos/objetos esperados:** `docs/INTEGRACAO_CONFIG.md`; `docs/ARCHITECTURE_C4.md`; `docs/prod-readiness.md`; `docs/RUNBOOK_BACKUP.md`; `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md`; `docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -rin "bitrix" docs/INTEGRACAO_CONFIG.md docs/RUNBOOK_BACKUP.md` → 0 ocorrências
  - [ ] Etapas Bitrix marcadas como canceladas nos 4 planos
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E195)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E196 — Corrigir README, changelog e inventário de funcionalidades

- **Rastreio:** OLD-README-01, OLD-CHANGELOG-01 (F) · INV-10, INV-3 (E3)
- **Onda / ordem:** Fechamento · depois de E190 · sequencial
- **Objetivo de negócio:** quem chega entende o que o sistema faz hoje.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - OLD-README-01: Badge e links já apontam para Loggi_Flow_V2; README ainda promete coletas e dashboard em tempo real [README.md:3 correto; README.md:15,31]
  - OLD-CHANGELOG-01: Changelog parado em 1.1.0 (02/09) e package.json em 0.0.0 [CHANGELOG.md:8; package.json:4]
  - INV-10: Inventário ainda liga ConciliacaoFinanceira a useLogisticsCosts [docs/INVENTARIO_FUNCIONALIDADES.md:113]
  - INV-3: Doc ainda diz 'Gemini 2.0 Flash'; o código usa gemini-3.6-flash. Corrigir a linha [docs/INVENTARIO_FUNCIONALIDADES.md:56 x supabase/functions/ai-logistics-assistant/index.ts:273]
- **Escopo — fazer:**
  1. README sem "tempo real" onde não há; changelog com as ondas entregues; inventário com o hook e o modelo de IA corretos.
- **Escopo — NÃO fazer:** não anunciar função bloqueada.
- **Arquivos/objetos esperados:** `docs/INVENTARIO_FUNCIONALIDADES.md`; `README.md`; `CHANGELOG.md`; `package.json`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Cada função citada no README tem rota em `src/App.tsx`
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E196)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E197 — Reconciliar o inventário: todo ID com destino final

- **Rastreio:** todos os 726 IDs abertos do inventário · OBS-PLANOS
- **Onda / ordem:** Fechamento · depois de E033, E055, E077, E098, E116, E136, E164, E190 · sequencial
- **Objetivo de negócio:** nada da auditoria fica esquecido.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** 726 linhas abertas no inventário em 25/12.
- **Escopo — fazer:**
  1. Percorrer a `matriz_rastreabilidade.md` e marcar cada ID como resolvido, bloqueado (com a decisão) ou descartado (com o motivo).
- **Escopo — NÃO fazer:** não marcar como resolvido sem prova.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] `matriz_rastreabilidade.md` sem ID aberto, parcial ou não verificado
  - [ ] Contagem por estado publicada
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E198 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E198 — Reauditar só os itens tocados pelo plano

- **Rastreio:** OBS-DOC-MESTRE (documento-mestre/README 14/12)
- **Onda / ordem:** Fechamento · depois de E197 · sequencial
- **Objetivo de negócio:** prova independente de que o que foi marcado está de pé.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - OBS-DOC-MESTRE: Auditoria-mestre de 05/12 e consolidado de 14/12 precisam do estado final
- **Escopo — fazer:**
  1. Outro agente confere, por amostra de 20% de cada onda e 100% dos R3, a evidência contra código, banco e produção.
- **Escopo — NÃO fazer:** não auditar área não tocada.
- **Arquivos/objetos esperados:** nenhum arquivo de código; só este plano (registro do resultado)
- **Checklist de conclusão:**
  - [ ] Lista de IDs conferidos com resultado
  - [ ] IDs reprovados reabertos na etapa de origem
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E199 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E199 — Publicar o relatório final de cobertura

- **Rastreio:** OBS-DOC-MESTRE (documento-mestre/README 14/12)
- **Onda / ordem:** Fechamento · depois de E198 · sequencial
- **Objetivo de negócio:** o dono vê o que mudou no negócio e o que falta decidir.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - OBS-DOC-MESTRE: Auditoria-mestre de 05/12 e consolidado de 14/12 precisam do estado final
- **Escopo — fazer:**
  1. Relatório de 1 página: entregue por onda, bloqueado por decisão, descartado e próximos passos.
- **Escopo — NÃO fazer:** não listar detalhe técnico.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/` (registro)
- **Checklist de conclusão:**
  - [ ] Relatório na `main`, com números iguais aos do inventário
  - [ ] PR mergeada na `main`, checks verdes
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E200 — Arquivar os planos concluídos e deixar uma fila só

- **Rastreio:** OBS-PLANOS, OBS-DOC-MESTRE (documento-mestre/README 14/12)
- **Onda / ordem:** Fechamento · depois de E199 · sequencial
- **Objetivo de negócio:** os próximos agentes trabalham numa lista única.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - OBS-PLANOS: 5 planos antigos no repositório com etapas repetidas e abertas
  - OBS-DOC-MESTRE: Auditoria-mestre de 05/12 e consolidado de 14/12 precisam do estado final
- **Escopo — fazer:**
  1. Mover para `docs/audit/historico/` os planos sem etapa aberta e apontar, em `docs/pendencias/_ordem.md`, a fila que restou.
- **Escopo — NÃO fazer:** não apagar plano com etapa aberta.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/` (registro)
- **Checklist de conclusão:**
  - [ ] `_ordem.md` lista só o que segue aberto, com a decisão que falta em cada um
  - [ ] PR mergeada na `main`, checks verdes
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
