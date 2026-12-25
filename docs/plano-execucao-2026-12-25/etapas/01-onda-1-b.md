# Onda 1: a produção volta a receber correções e só entra, vê e mexe quem pode

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E020 — Corrigir segurança e qualidade do MCP Braspress

- **Rastreio:** BRP-007, BRP-008, BRP-140, BRP-130, BRP-134, BRP-135, BRP-136 a 138, BRP-139, BRP-141, BRP-142 (E3) · H1-165, H1-156 (H1)
- **Onda / ordem:** Onda 1 · depois de E005 · paralelizável com E018, E019, E021, E022
- **Objetivo de negócio:** só quem pode usa a conta, e a resposta não erra CEP nem data.
- **Tipo:** edge function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. No repositório do MCP: exigir autenticação, mascarar CNPJ, tratar CEP e CNPJ como texto, dia em horário de Brasília, limite por segundo e registro de falha.
  2. Conferir documentação e testes; criar a consulta "frete do pedido" lendo o Loggi.
- **Escopo — NÃO fazer:** não mexer neste repositório, exceto o registro do resultado; ⚠ confirmar o endereço do repositório do MCP.
- **Arquivos/objetos esperados:** ⚠ confirmar: repositório do MCP Braspress (fora deste repositório)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Chamada sem autenticação → 401
  - [ ] Teste: CEP 01310100 sai com 8 dígitos
  - [ ] Testes do MCP rodando em CI
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E020)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E021 — Limitar compra e pedido pago de frete a quem tem autorização

- **Rastreio:** H1-141, H1-143 (H1) · F37 (D)
- **Onda / ordem:** Onda 1 · depois de E001 · paralelizável com E017, E020, E024, E025
- **Objetivo de negócio:** pedido pago e coleta real só saem por quem responde por eles.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D31 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Checar papel antes de criar, comprar ou cancelar em `lalamove-api`, Melhor Envio e escrita de coleta em `rodonaves-api`.
  2. Trocar a mensagem crua de `health-all` por erro genérico.
- **Escopo — NÃO fazer:** não mudar cotação nem rastreio, que continuam livres para logado.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-api/index.ts`; `supabase/functions/melhor-envio-api/index.ts`; `src/components/melhorenvio/MECarrinhoPanel.tsx`; `supabase/functions/rodonaves-api/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Usuário sem papel → 403 em cada ação de compra
  - [ ] Cotação com usuário comum → 200
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: H1-141, F37 → resolvido (E021)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E022 — Parar de devolver erro interno de parceiro ao navegador

- **Rastreio:** O-25, A-13, #77 (A) · OBS-D-02 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E001 · paralelizável com E020, E024, E025, E026
- **Objetivo de negócio:** detalhe técnico do parceiro fica no log, não na tela.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - O-25, A-13: Lalamove já esconde o erro do parceiro; Melhor Envio ainda devolve mensagem e corpo crus, e o 500 da Lalamove também [melhor-envio-api/index.ts:401-402,428; lalamove-tracking/index.ts:252-260]
  - #77: B-07 ficou verdadeiro (CORS falha fechado), mas B-06 está RESOLVIDO e ao menos 2 edges devolvem error.message cru. Falta corrigir e reconferir [melhor-envio-api/index.ts:428 e push-send/index.ts:244; _shared/cors.ts sem fallback *]
  - OBS-D-02: Melhor Envio devolve a mensagem interna do erro (`melhor-envio-api/index.ts:428`)
- **Escopo — fazer:**
  1. Usar `_shared/httpError.ts` nas respostas de erro do Melhor Envio e no 500 da Lalamove.
  2. Corrigir em `docs/qa/03-ACHADOS.md` a marcação de B-06.
- **Escopo — NÃO fazer:** não esconder a mensagem útil ao usuário (motivo da recusa traduzido).
- **Arquivos/objetos esperados:** `supabase/functions/melhor-envio-api/index.ts`; `supabase/functions/lalamove-tracking/index.ts`; `supabase/functions/_shared/httpError.ts`; `supabase/functions/push-send/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: erro simulado do parceiro devolve código e mensagem próprios, sem corpo original
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E022)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E023 — Limitar chamadas pelo IP real e avisar quando tentar de novo

- **Rastreio:** 07-09 (B) · F07, F40 (D) · 7.1 (E3) · H2-043 (H2)
- **Onda / ordem:** Onda 1 · depois de E001 · paralelizável com E020, E024, E025, E026
- **Objetivo de negócio:** abuso é contido sem travar quem trabalha.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Em `_shared/rateLimiter.ts`, usar o IP informado pela plataforma, não o que o cliente escreve.
  2. Incluir `Retry-After` nos 429 que faltam e mover o limite de `secure-store` para depois da autenticação.
  3. Ligar ou remover `checkRateLimit` de `useSecurityEvents.ts`, hoje sem chamador.
- **Escopo — NÃO fazer:** não unificar as limpezas de log (é da Onda 3).
- **Arquivos/objetos esperados:** `supabase/functions/_shared/rateLimiter.ts`; `supabase/functions/check-rate-limit/index.ts`; `src/hooks/security/useSecurityEvents.ts`; `supabase/functions/predict-delays/index.ts`; `supabase/functions/validate-login/index.ts`; `supabase/functions/secure-store/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: cabeçalho de IP forjado não troca a contagem
  - [ ] `Retry-After` presente em todo 429 (teste percorre as edges citadas)
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E023)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E024 — Fazer o CI cobrar autenticação em toda edge nova

- **Rastreio:** OLD-1128-17 (F) · H2-040 (H2) · S2 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E001 · paralelizável com E022, E023, E025, E026
- **Objetivo de negócio:** função nova não nasce aberta.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - OLD-1128-17, H2-040: As edges citadas já têm guarda; edge nova fora das listas fixas do contrato ainda passa sem ser cobrada [edgeAuthContract.test.ts:11-72,150-160 percorre só as listas, sem ler o diretório]
  - S2: Edge functions sem conferir quem chama
- **Escopo — fazer:**
  1. Em `edgeAuthContract.test.ts`, ler a pasta `supabase/functions/` em vez de lista fixa, com exceções declaradas e justificadas.
- **Escopo — NÃO fazer:** não alterar a autenticação das edges que já passam.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/edgeAuthContract.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Edge fictícia sem guarda, criada só no teste, faz o teste falhar
  - [ ] Todas as edges atuais passam
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: OLD-1128-17, H2-040, S2 → resolvido (E024)
- **Evidência a anexar no fechamento:** link da PR e log do CI.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E025 — Tornar o teste de permissões capaz de falhar

- **Rastreio:** OLD-1128-04 (F) · H2-050 (H2)
- **Onda / ordem:** Onda 1 · depois de E013, E014 · paralelizável com E023, E024, E026, E027
- **Objetivo de negócio:** regressão de acesso é pega antes de ir para produção.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - OLD-1128-04, H2-050: Teste ainda aceita qualquer 400 (coluna inexistente) e não testa com usuário logado [tests/security/rls-access.spec.ts:137-140]
- **Escopo — fazer:**
  1. Reescrever `tests/security/rls-access.spec.ts` para logar com usuário comum e exigir recusa por permissão, não qualquer 400.
  2. Rodar no `ci-nexus.yml` contra banco local com as migrations.
- **Escopo — NÃO fazer:** não rodar contra produção.
- **Arquivos/objetos esperados:** `tests/security/rls-access.spec.ts`; `.github/workflows/ci-nexus.yml`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Regra aberta de propósito num banco local → teste vermelho
  - [ ] Banco local com as migrations atuais → verde
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: OLD-1128-04, H2-050 → resolvido (E025)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E026 — Publicar a política de conteúdo completa e sem curinga

- **Rastreio:** 07-19 (B) · OLD-1128-08 (F) · H2-045 (H2) · FRONT-172 (E3) · S12 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E001 · paralelizável com E024, E025, E027, E028
- **Objetivo de negócio:** script de fora não roda no sistema.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D34 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - 07-19: script-src sem unsafe e sem domínios do Lovable; falta tirar o curinga *.supabase.co e o unsafe-inline de estilo [index.html:6; PR #1309 aberta trata a CSP no Vercel]
  - OLD-1128-08: script-src ainda aceita qualquer projeto *.supabase.co [index.html:6 (script-src 'self' https://*.supabase.co)]
  - H2-045: gpteng.co e lovable.app saíram; resta o curinga *.supabase.co em script-src [index.html:6]
  - FRONT-172: Hosts Lovable e ipify saíram e unsafe-eval é proibido; falta a CSP completa como header no Vercel. PR #1309 aberta [index.html:6 limpo; vercel.json só envia frame-ancestors 'none']
  - S12: Sem backup próprio; CSP com curinga
- **Escopo — fazer:**
  1. Rebasear a decisão da PR #1309: se ainda aberta, aprovar e mergear; se não, refazer o cabeçalho em `vercel.json`.
  2. Trocar o curinga de Supabase pelo endereço do projeto oficial em `index.html` e `vercel.json`.
- **Escopo — NÃO fazer:** não liberar domínio novo.
- **Arquivos/objetos esperados:** `index.html`; `vercel.json`; `scripts/validate-csp.mjs`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `npm run validate:csp` → sai 0
  - [ ] `grep -c "\*.supabase.co" index.html vercel.json` → 0 em `script-src`
  - [ ] Cabeçalho da produção mostra a política completa
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E026)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E027 — Fazer o detector de segredos olhar arquivos .env

- **Rastreio:** GMAPS-006 (E1) · BRP-004 (E3)
- **Onda / ordem:** Onda 1 · depois de E001 · paralelizável com E025, E026, E028, E029
- **Objetivo de negócio:** chave commitada por engano é barrada.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Tirar o caminho `.env` da exceção em `.gitleaks.toml`.
  2. Rodar o detector no histórico deste repositório e no do MCP Braspress.
- **Escopo — NÃO fazer:** não publicar achado em PR pública; avisar o dono em particular.
- **Arquivos/objetos esperados:** `.gitleaks.toml`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Arquivo `.env` fictício com chave falsa, em branch de teste, faz o `Security Scan` falhar
  - [ ] Resultado da varredura de histórico entregue ao dono
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: GMAPS-006 → resolvido (E027)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E028 — Encerrar a cópia do banco antigo do Lovable

- **Rastreio:** S2-01 (A) · DB-NEW-08 (G)
- **Onda / ordem:** Onda 1 · depois de E004 · paralelizável com E026, E027, E029, E030
- **Objetivo de negócio:** o sistema para de guardar e usar chave de outro banco.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D09 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Desligar os jobs 44 e 45 pelo `cron.unschedule` e provar que não voltam.
  2. Conferir a qual projeto pertence a chave de serviço guardada; se for alheia, trocar antes de apagar.
  3. Remover o schema `audit_tmp` depois de backup.
- **Escopo — NÃO fazer:** não apagar o vault inteiro; não tocar em cron que usa a chave antes da troca.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `scripts/ops/pos_deploy_functions.sql`; `supabase/migrations/20261211094250_cron_predict_delays_service_role_fix.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] `select count(*) from cron.job where jobid in (44,45) and active` → 0
  - [ ] `select count(*) from pg_namespace where nspname='audit_tmp'` → 0
  - [ ] Crons restantes seguem com resposta 200
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: S2-01, DB-NEW-08 → resolvido (E028)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E029 — Decidir e aplicar a visibilidade do repositório

- **Rastreio:** H2-049 (H2) · OLD-0902-01 (F)
- **Onda / ordem:** Onda 1 · depois de E001 · paralelizável com E027, E028, E030, E031
- **Objetivo de negócio:** o código e as auditorias de segurança deixam de ser públicos.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D28 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H2-049, OLD-0902-01: Repositório segue público [AGENTS.md:69 (visibility public)]
- **Escopo — fazer:**
  1. Com D28 = privado: trocar a visibilidade, conferir Actions, Vercel e agentes, e ajustar `github-settings-baseline.json`.
- **Escopo — NÃO fazer:** não apagar histórico; não mexer em permissões de pessoas.
- **Arquivos/objetos esperados:** ⚠ confirmar na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] API do GitHub: `"private": true`
  - [ ] CI e deploy do próximo merge verdes
  - [ ] `settings-guard` verde
  - [ ] Inventário atualizado: H2-049, OLD-0902-01 → resolvido (E029)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E030 — Criar o backup diário do banco de produção

- **Rastreio:** H2-047 (H2) · OLD-1128-16 (F)
- **Onda / ordem:** Onda 1 · depois de E003 · paralelizável com E027, E028, E029, E032
- **Objetivo de negócio:** se o banco se perder, há cópia própria de ontem.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D10 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Workflow agendado que faz dump do projeto oficial, cifra e envia ao destino de D10, com retenção.
  2. Aposentar `scripts/ops/backup_origem.sh`, que copia o banco antigo.
- **Escopo — NÃO fazer:** não guardar dump como artefato do GitHub nem em repositório.
- **Arquivos/objetos esperados:** `scripts/ops/backup_origem.sh`; `.github/workflows`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Primeiro run agendado verde, com tamanho do arquivo registrado
  - [ ] Falha proposital do destino gera aviso
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: H2-047, OLD-1128-16 → resolvido (E030)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E031 — Ensaiar a restauração do backup

- **Rastreio:** H2-048 (H2) · 10-06 (B)
- **Onda / ordem:** Onda 1 · depois de E030 · paralelizável com E027, E028, E029, E032
- **Objetivo de negócio:** provar que dá para voltar a operar.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D10 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H2-048: Teste de restauração nunca foi rodado [docs/pendencias/10-06-restore-drill.md (rodar o drill = decisão do dono)]
  - 10-06: Nenhuma restauração de backup foi testada; não há script, workflow nem registro [docs/RUNBOOK_BACKUP.md seção 3 'NÃO EXISTE HOJE'; ficha 10-06]
- **Escopo — fazer:**
  1. Restaurar o dump num projeto temporário aprovado e comparar contagens das tabelas principais.
  2. Registrar o tempo gasto em `docs/RUNBOOK_BACKUP.md` e apagar o projeto.
- **Escopo — NÃO fazer:** não restaurar sobre produção.
- **Arquivos/objetos esperados:** `docs/RUNBOOK_BACKUP.md`; `docs/DISASTER_RECOVERY.md`
- **Checklist de conclusão:**
  - [ ] Contagem de 10 tabelas igual entre dump e restauração
  - [ ] Tempo de restauração registrado
  - [ ] Projeto temporário removido
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E032 / fechar item / reabrir a etapa de origem)
  - [ ] Inventário atualizado: H2-048, 10-06 → resolvido (E031)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E032 — Permitir encerrar um aparelho ou todas as sessões

- **Rastreio:** 07-05, 01-19 (B) · H2-013, H2-016 (H2)
- **Onda / ordem:** Onda 1 · depois de E011 · paralelizável com E028, E029, E030, E031
- **Objetivo de negócio:** celular perdido ou conta suspeita é cortado na hora.
- **Tipo:** edge function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D05 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - 07-05, H2-013: Encerrar UM aparelho não revoga a sessão dele (falta edge admin); a aba fica só em /seguranca, que é de admin [useDeviceSessions.ts:182-199 só apaga a linha; :229 scope others; Seguranca.tsx:145]
  - H2-016: Não existe ação para derrubar todas as sessões; o playbook manda usar o painel do Supabase [INCIDENT_PLAYBOOK.md:29-33 (force_logout_all não existe); grep em src/supabase = 0]
  - 01-19: RPC force_logout_all e tela de encerramento geral de sessões não existem [docs/INCIDENT_PLAYBOOK.md:29 diz que a RPC não existe; 0 ocorrências em src/ e migrations]
- **Escopo — fazer:**
  1. Edge só para dono da sessão ou admin que revoga um aparelho; ação de admin que encerra todas.
  2. Levar a aba de aparelhos para o perfil de cada pessoa.
  3. Atualizar `INCIDENT_PLAYBOOK.md` com o novo caminho.
- **Escopo — NÃO fazer:** não derrubar sessões durante o teste em produção sem aviso.
- **Arquivos/objetos esperados:** `supabase/functions`; `src/hooks/auth/useDeviceSessions.ts`; `src/pages/Profile.tsx`; `src/pages/Seguranca.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Aparelho encerrado perde o acesso na próxima chamada
  - [ ] Usuário comum não encerra sessão de outro → 403
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E032)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E033 — Verificar a Onda 1 em produção

- **Rastreio:** S1, S5, S6, S8, S10 e os demais IDs da onda
- **Onda / ordem:** Onda 1 · depois de E006–E032 · sequencial
- **Objetivo de negócio:** confirmar que as portas fecharam e o trabalho normal continua.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** fecha a onda; os IDs são os das etapas E006–E032.
- **Escopo — fazer:**
  1. Repetir a medição da E004 e um roteiro com usuário comum: entrar, ver envios, cotar, abrir devolução.
- **Escopo — NÃO fazer:** não corrigir aqui o que falhar: reabrir a etapa de origem.
- **Arquivos/objetos esperados:** nenhum arquivo de código; só este plano (registro do resultado)
- **Checklist de conclusão:**
  - [ ] Todos os IDs do rastreio medidos como fechados
  - [ ] Roteiro do usuário comum sem erro inesperado
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E034 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
