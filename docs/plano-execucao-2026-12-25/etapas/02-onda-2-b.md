# Onda 2: a tela só mostra o que é verdade

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E045 — Corrigir quais transportadoras têm integração de verdade

- **Rastreio:** DB-NEW-04 (G) · H1-092, H1-064 (H1) · BRP-144 (E3)
- **Onda / ordem:** Onda 2 · depois de E004 · paralelizável com E043, E044, E046, E047
- **Objetivo de negócio:** a tela não oferece "via API" para quem só atende por e-mail.
- **Tipo:** banco (dado) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D16 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - DB-NEW-04: As 5 transportadoras seguem com api_disponivel e homologada = true, inclusive Total Express e Correios sem integração [banco 25/12: 5 de 5 true]
  - H1-092: Tela decide o canal só por api_disponivel, que é true para as 5; quem não tem integração aparece como "API" [src/pages/CotacaoMultiCanal.tsx:789; banco 25/12: 5 de 5 true]
  - BRP-144, H1-064: As 5 linhas de produção seguem api_disponivel=homologada=true; o seed marca API para Correios, Loggi, Azul, Total e Jadlog [fatos do banco 25/12; seed.sql:37-46; adaptador Total Express sem operação (carrierRegistry.ts:488)]
- **Escopo — fazer:**
  1. Atualizar `api_disponivel` e `homologada` das 5 linhas conforme D16 e o `supabase/seed.sql`.
  2. Em `CotacaoMultiCanal.tsx`, decidir o canal também pela existência de adaptador.
- **Escopo — NÃO fazer:** não cadastrar transportadora nova (Braspress é da Onda 6).
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/CotacaoMultiCanal.tsx`; `supabase/seed.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Consulta: só as confirmadas com `api_disponivel = true`
  - [ ] Total Express e Correios aparecem como canal manual na cotação multicanal
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E045)
- **Evidência a anexar no fechamento:** link da PR, aprovação, backup e consultas de antes e depois.
- **Rollback:** restaurar as linhas do backup registrado e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E046 — Fazer o status das integrações refletir um teste real

- **Rastreio:** H2-159 (H2) · H1-124, H1-125 (H1)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E043, E044, E045, E048
- **Objetivo de negócio:** "online" passa a significar que a credencial funciona.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H2-159: Cartão do Supabase fixo em connected; Rodonaves testa com CNPJ test; ping da Lalamove dá ok sem credencial [Configuracoes.tsx:126; useIntegrationValidation.tsx:98; lalamove-tracking ação test]
  - H1-124: Caminhos de quotation e customer corrigidos; 401/404 ainda conta como online [supabase/functions/rodonaves-api/index.ts:1151-1153 e :1225 online: res.status > 0]
  - H1-125: Botão Testar ainda manda cnpjRemetente "test" e a edge exige 11 dígitos: sempre dá erro [src/hooks/security/useIntegrationValidation.tsx:96-98; resolveCnpj em rodonaves-api]
- **Escopo — fazer:**
  1. `Configuracoes.tsx`: medir o Supabase em vez de fixo; `useIntegrationValidation.tsx`: enviar CNPJ válido no teste da Rodonaves.
  2. Edges: 401 e 404 contam como problema; o ping da Lalamove só dá ok com credencial.
- **Escopo — NÃO fazer:** não criar cartão novo.
- **Arquivos/objetos esperados:** `src/hooks/security/useIntegrationValidation.tsx`; `src/pages/Configuracoes.tsx`; `supabase/functions/lalamove-tracking/index.ts`; `supabase/functions/rodonaves-api/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: gateway que responde 401 aparece como "credencial inválida"
  - [ ] Botão Testar da Rodonaves deixa de dar erro de validação
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H2-159, H1-124, H1-125 → resolvido (E046)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E047 — Impedir a auto-cura de inventar data de entrega ou coleta

- **Rastreio:** H1-010, H1-018 (H1) · F28 (D) · H2-090 (H2)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E044, E045, E048, E049
- **Objetivo de negócio:** prazo e OTIF não usam data fabricada.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-010: Usa a data do audit_logs, mas sem registro ainda grava updated_at como data real; marcar como estimada ou não gravar [nexus-auto-healing/index.ts:62-101; webhook corrigido em carrierStatusCanonico.ts:233]
  - H1-018: Auto-cura usa a trilha de auditoria, mas sem linha ainda grava updated_at como data efetiva [nexus-auto-healing/index.ts:55-82 e 118-137, fonte 'updated_at' no fallback]
  - F28: Erros de select (err1/err2) e dos updates são ignorados; sem trilha ainda usa updated_at como data [nexus-auto-healing/index.ts:32,85,114; data vem de audit_logs (:60) e heartbeat falso saiu]
  - H2-090: Reparo de coletas filtra status 'coletada', que não existe no enum: a consulta falha e err2 é ignorado [nexus-auto-healing/index.ts:114-117; enum coleta_status sem coletada; :29-31 requireUser]
- **Escopo — fazer:**
  1. Em `nexus-auto-healing`, sem evento na trilha não gravar data (ou marcar como estimada, sem contar no OTIF).
  2. Trocar o status inexistente `coletada` pelo do enum, tratar os erros de consulta e aceitar só cron ou admin.
- **Escopo — NÃO fazer:** não mudar o horário do cron 110.
- **Arquivos/objetos esperados:** `supabase/functions/nexus-auto-healing/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: entrega sem evento continua sem data efetiva
  - [ ] Teste: erro de consulta devolve falha, não "10/10"
  - [ ] Usuário comum → 403
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E047)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E048 — Só dizer "Excluído!" quando excluiu

- **Rastreio:** H1-003 (H1)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E046, E047, E049, E050
- **Objetivo de negócio:** o operador sabe quando a ação não valeu.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-003: Já trata erro, mas a exclusão não pede count: sem permissão a tela diz 'Excluído!' sem excluir [Envios.tsx:665-682 update deleted_at sem count nem assertGravou]
- **Escopo — fazer:**
  1. Em `Envios.tsx`, pedir a contagem de linhas na exclusão e tratar 0 como falta de permissão, como as outras telas já fazem.
- **Escopo — NÃO fazer:** não mudar a permissão.
- **Arquivos/objetos esperados:** `src/pages/Envios.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: 0 linhas afetadas → mensagem de permissão
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: usuário comum tenta excluir e vê o aviso correto (captura ou log)
  - [ ] Inventário atualizado: H1-003 → resolvido (E048)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E049 — Gravar o histórico do Kanban pelo banco

- **Rastreio:** UI-Despachos-01 (C) · H1-041 (H1)
- **Onda / ordem:** Onda 2 · depois de E004 · paralelizável com E047, E048, E050, E051
- **Objetivo de negócio:** toda mudança de coluna fica registrada, venha de qual tela vier.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - UI-Despachos-01: Falha ao gravar kanban_history só gera log.warn, nos dois fluxos. Gravar por trigger no banco ou avisar o usuário [src/pages/Despachos.tsx:271-280 e 342]
  - H1-041: Falha ao gravar kanban_history só vai para log.warn; KanbanEntregas não grava histórico nenhum [Despachos.tsx:283 e 342; grep kanban_history em KanbanEntregas.tsx = 0]
- **Escopo — fazer:**
  1. Gatilho em `entregas` que grava `kanban_history`; remover a gravação do front em `Despachos.tsx`.
- **Escopo — NÃO fazer:** não duplicar com `eventos_rastreio`.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/Despachos.tsx`; `src/pages/KanbanEntregas.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Mover um cartão em cada tela gera exatamente 1 linha no histórico
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: UI-Despachos-01, H1-041 → resolvido (E049)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E050 — Separar "não achei" de "falhou ao carregar"

- **Rastreio:** UI-RastreamentoPublico-01, UI-AuditTrail-01 (C) · H1-187 (H1) · H2-037 (H2)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E048, E049, E051, E052
- **Objetivo de negócio:** cliente e admin sabem quando é só tentar de novo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - UI-RastreamentoPublico-01: Falha na RPC ainda cai no aviso de código não encontrado; useQuery não lê isError. Mostrar erro de rede com 'Tentar de novo' [src/pages/RastreamentoPublico.tsx:158 só data e isLoading; src/pages/RastreamentoPublico.tsx:604]
  - UI-AuditTrail-01: Erro de carga ainda aparece como 'Nenhum log encontrado'. Ler isError do hook e usar ErrorState [src/components/audit/AuditTrailViewer.tsx:216-221 só isLoading; src/components/audit/AuditTrailViewer.tsx:510]
  - H1-187: Falha técnica ainda cai na mesma tela de código sem resultado; faltam mapa e previsão de chegada [RastreamentoPublico.tsx:160-172 usa só data e isLoading, sem isError]
  - H2-037: Erro de carga ainda aparece como 'Nenhum log encontrado' [AuditTrailViewer.tsx:67-75,507-510 ignora o erro]
- **Escopo — fazer:**
  1. Ler `isError` em `RastreamentoPublico.tsx` e `AuditTrailViewer.tsx` e usar o componente de erro com "Tentar de novo".
- **Escopo — NÃO fazer:** não mexer em mapa ou previsão da página pública.
- **Arquivos/objetos esperados:** `src/pages/RastreamentoPublico.tsx`; `src/components/audit/AuditTrailViewer.tsx`
- **Checklist de conclusão:**
  - [x] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: falha da RPC mostra erro de conexão; código inexistente mostra "não encontrado"
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: as duas telas com a rede cortada mostram o erro (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E050)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.


**Executado (2026-12-29).** Reconferido item por item:

- **UI-AuditTrail-01 / H2-037 — JA ESTAVA RESOLVIDO na main.**
  `AuditTrailViewer.tsx:75` le `isError`, `error` e `refetch`; linha 517 mostra
  `ErrorState` com `onRetry` e a linha 525 condiciona o "Nenhum log encontrado" a
  `!isError`. Nada a fazer; fechado com essa prova.
- **UI-RastreamentoPublico-01 / H1-187 — LACUNA VIVA.** `RastreamentoPublico.tsx`
  desestruturava so `data` e `isLoading`, entao falha da RPC `get_public_tracking`
  caia no mesmo "Código não encontrado" de quem digitou errado.

Correcao: `isError` e `refetch` lidos da `useQuery`; `avisoRastreioPublico` ganhou o
parametro `falhouCarregar` (antes de `habilitado`, para falha tecnica vencer o estado
desconhecido); o botao vira **TENTAR DE NOVO** (`refetch`) quando foi falha, e
**LIMPAR BUSCA** quando foi codigo inexistente.

Provas: `tsc --noEmit` exit 0; `vitest src/lib/rastreioPublico src/components/audit`
**10/10**; `npm run lint:budget` 0 warnings / 0 errors.
### E051 — Não desenhar posição que não se conhece

- **Rastreio:** #46 (A) · UI-MapaRotas-04 (C) · GMAPS-040 (E1) · H1-176, H1-135 (H1) · H2-097 (H2)
- **Onda / ordem:** Onda 2 · depois de E040 · paralelizável com E049, E050, E052, E053
- **Objetivo de negócio:** o mapa não aponta entrega para o centro do estado nem para o oceano.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #46, UI-MapaRotas-04: Entrega sem coordenada ainda vira pino deslocado no centro do estado; só o balão avisa. Não plotar ou usar pino visualmente distinto [src/hooks/logistics/useDeliveryRoutes.tsx:191-201; aviso só no balão em src/pages/MapaRotas.tsx:334]
  - GMAPS-040, H1-176: O balão avisa 'posição aproximada', mas o pino segue desenhado no centro do estado com o mesmo visual do real [src/pages/MapaRotas.tsx:334; src/hooks/logistics/useDeliveryRoutes.tsx:195-200]
  - H1-135: Edge já exige usuário e esconde o erro do parceiro; sem posição a tela ainda usa 0,0 [RastreamentoMotorista.tsx:105-107; lalamove-tracking/index.ts:121,242]
  - H2-097: Balão avisa posição aproximada, mas a entrega sem coordenada ainda vira pino no centro do estado e não há lista [useDeliveryRoutes.tsx:190-202; MapaRotas.tsx:328-334 (#1143)]
- **Escopo — fazer:**
  1. Em `MapaRotas.tsx` e `useDeliveryRoutes.tsx`, listar à parte as entregas sem coordenada; se desenhar, usar pino visualmente distinto.
  2. Em `RastreamentoMotorista.tsx`, sem posição não usar 0,0.
- **Escopo — NÃO fazer:** não geocodificar aqui (Onda 7).
- **Arquivos/objetos esperados:** `src/hooks/logistics/useDeliveryRoutes.tsx`; `src/pages/MapaRotas.tsx`; `src/pages/RastreamentoMotorista.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: entrega sem coordenada não vira pino comum
  - [ ] `grep -n "lat: 0, lng: 0" src/pages/RastreamentoMotorista.tsx` → 0 ocorrências
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: mapa mostra a lista "sem localização" (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E051)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E052 — Mostrar a linha do tempo real também para coleta e usuário comum

- **Rastreio:** 03-06 (B)
- **Onda / ordem:** Onda 2 · depois de E049 · paralelizável com E050, E051, E053, E054
- **Objetivo de negócio:** quem acompanha a carga vê o que aconteceu.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - 03-06: Entrega já tem eventos reais; coleta devolve events: []. E audit_logs só é lido por admin, então usuário comum vê a linha vazia [src/hooks/logistics/useUnifiedTracking.tsx:248-272 e :560; policy "Admins view audit logs"]
- **Escopo — fazer:**
  1. RPC de leitura que devolve só os eventos do envio ou coleta, sem abrir a trilha de auditoria.
  2. `useUnifiedTracking.tsx` usa a RPC e preenche os eventos de coleta.
- **Escopo — NÃO fazer:** não liberar leitura de `audit_logs`.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/hooks/logistics/useUnifiedTracking.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Usuário comum vê os eventos de uma entrega de teste
  - [ ] Coleta de teste mostra a mudança de status
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 03-06 → resolvido (E052)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E053 — Tirar a aba RPA, que é só um aviso

- **Rastreio:** UI-ConfiguracoesFrete-01 (C) · H1-077 (H1)
- **Onda / ordem:** Onda 2 · depois de E001 · paralelizável com E050, E051, E052, E054
- **Objetivo de negócio:** configuração não mostra função que não existe.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D24 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - UI-ConfiguracoesFrete-01: Aba RPA continua sendo só um plano com aviso de não implementada. Implementar retentativa/captura de PDF ou tirar a aba [src/pages/ConfiguracoesFrete.tsx:1238-1248]
  - H1-077: Fluxo RPA (retentativa e captura de PDF) não existe; a tela só avisa que não foi implementado [ConfiguracoesFrete.tsx:1248 'Automação ainda não implementada']
- **Escopo — fazer:**
  1. Remover a aba RPA de `ConfiguracoesFrete.tsx`.
- **Escopo — NÃO fazer:** não construir robô de cotação sem D24 aprovar.
- **Arquivos/objetos esperados:** `src/pages/ConfiguracoesFrete.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -n "RPA" src/pages/ConfiguracoesFrete.tsx` → 0 ocorrências
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: tela sem a aba (captura ou log)
  - [ ] Inventário atualizado: UI-ConfiguracoesFrete-01, H1-077 → resolvido (E053)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E054 — Tirar registros excluídos dos relatórios por e-mail

- **Rastreio:** H1-227, H1-212 (H1)
- **Onda / ordem:** Onda 2 · depois de E038 · paralelizável com E050, E051, E052, E053
- **Objetivo de negócio:** o relatório agendado bate com o painel.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-227: RPC do painel já filtra deleted_at; os relatórios agendados ainda contam entregas e coletas excluídas [20261214123000:39-61 filtra; scheduled-reports/index.ts:298,332,357,387,421,452 sem deleted_at]
  - H1-212: Exclusão já pede confirmação; consultas de entregas e coletas ainda não filtram deleted_at, e o SLA ignora "finalizado" [scheduled-reports/index.ts:298,332,357,387,393,421,452; ScheduledReportsManager.tsx:337]
- **Escopo — fazer:**
  1. Em `scheduled-reports`, filtrar `deleted_at` em entregas e coletas e contar "finalizado" no SLA.
- **Escopo — NÃO fazer:** não mudar horário nem destinatários.
- **Arquivos/objetos esperados:** `supabase/functions/scheduled-reports/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: 1 entrega excluída não entra na contagem
  - [ ] Relatório de teste igual ao painel no mesmo período
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-227, H1-212 → resolvido (E054)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E055 — Verificar a Onda 2 em produção

- **Rastreio:** #11, #12, #44, #46, UI-Index-06 e os demais IDs da onda
- **Onda / ordem:** Onda 2 · depois de E034–E054 · sequencial
- **Objetivo de negócio:** confirmar que não sobrou número ou selo inventado.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** fecha a onda; os IDs são os das etapas E034–E054.
- **Escopo — fazer:**
  1. Percorrer painel inicial, executivo, OTIF, SLA, inteligência de frete, mapas e rastreio público com 0 dados e com a massa piloto.
- **Escopo — NÃO fazer:** não corrigir aqui.
- **Arquivos/objetos esperados:** `src/hooks/logistics/useLogisticsIntelligence.tsx`; `src/pages/PainelSLA.tsx`; `src/components/layout/SystemPulse.tsx`; `src/hooks/logistics/useDeliveryRoutes.tsx`; `src/pages/MapaRotas.tsx`; `src/components/dashboard/LogisticsMapWidget.tsx`
- **Checklist de conclusão:**
  - [ ] Captura de cada tela com 0 dados anexada, sem número fixo
  - [ ] Os greps das etapas da onda repetidos na `main` → 0 ocorrências
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E056 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
