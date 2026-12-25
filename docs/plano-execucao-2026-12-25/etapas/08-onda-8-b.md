# Onda 8: base estável: sessão, celular, LGPD, testes, monitoramento e limpeza

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E178 — Avisar alguém quando o site cair

- **Rastreio:** 01-21, 10-01 (B) · H2-179, H2-188 (H2)
- **Onda / ordem:** Onda 8 · depois de E006 · paralelizável com E176, E177, E179, E180
- **Objetivo de negócio:** a queda é descoberta por nós, não pelo cliente.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D26 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - 01-21: Nenhum monitor externo vigia o site; ninguém é avisado se o app cair [docs/SLO.md:10 'SEM MEDIÇÃO HOJE'; ficha 01-21]
  - H2-179: Sem monitor externo, ninguém é avisado se o site cair; SLO.md ainda cita o cron 55 removido [docs/SLO.md:10-12]
  - H2-188: Metas de disponibilidade existem só no papel: sem medição de uptime, orçamento de erro ou alerta [docs/SLO.md seção 'O que é medido de fato']
  - 10-01: Uptime sem monitor externo; SLO.md:11 ainda cita cron 55 [docs/SLO.md:9,45 'sem monitor externo'; SLO.md:11]
- **Escopo — fazer:**
  1. Criar o monitor no serviço de D26 para o site e a sonda `health-probe`.
  2. Atualizar `docs/SLO.md` com a medição real no lugar do cron 55.
- **Escopo — NÃO fazer:** não expor endpoint novo.
- **Arquivos/objetos esperados:** `docs/SLO.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Queda simulada numa URL de teste gera aviso em até 5 min
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E178)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E179 — Criar um ambiente de testes separado

- **Rastreio:** 10-07 (B)
- **Onda / ordem:** Onda 8 · depois de E056 · paralelizável com E177, E178, E180, E181
- **Objetivo de negócio:** teste para de tocar no banco de produção.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** G · **Aprovação humana:** sim
- **Decisão pendente:** D27 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - 10-07: Não existe ambiente de homologação; preview e testes E2E usam o banco de produção [AGENTS.md 'Não há staging'; e2e.yml usa SUPABASE_PROJECT_REF jvfhclubfpxrtrrazrgr]
- **Escopo — fazer:**
  1. Segundo projeto Supabase com as migrations e massa fictícia; preview e E2E apontam para ele.
- **Escopo — NÃO fazer:** não copiar dado pessoal da produção.
- **Arquivos/objetos esperados:** `.github/workflows/e2e.yml`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] E2E verde contra o ambiente novo
  - [ ] Variáveis de preview não contêm o endereço da produção
  - [ ] Inventário atualizado: 10-07 → resolvido (E179)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E180 — Resolver a leitura automática de comprovante

- **Rastreio:** H1-008 (H1) · RTE-067 (E2) · F32 (D) · H2-088 (H2)
- **Onda / ordem:** Onda 8 · depois de E108 · paralelizável com E178, E179, E181, E182
- **Objetivo de negócio:** a conferência é automática, ou assumidamente manual.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D20 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Em qualquer caso, conferir na edge se o arquivo pertence a quem pede.
  2. Com D20 = manual: retirar a promessa e manter a revisão. Com D20 = pagar: ligar o provedor com teto de gasto.
- **Escopo — NÃO fazer:** não enviar comprovante a serviço externo sem D20.
- **Arquivos/objetos esperados:** `supabase/functions/ocr-receipt-processor/index.ts`; `supabase/functions/rodonaves-api/index.ts`; `src/lib/ocrComprovante.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Arquivo de outro usuário → 403
  - [ ] `ocr_status` só com valores previstos na decisão
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E180)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E181 — Encerrar as ideias em aberto: API para parceiros e reorganização do código

- **Rastreio:** 01-07 (B) · D03 (D) · 6.4 (E3) · H2-198 (H2) · OLD-ADR-0008 (F)
- **Onda / ordem:** Onda 8 · depois de E001 · paralelizável com E179, E180, E182, E183
- **Objetivo de negócio:** duas obras grandes deixam de rondar o plano.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D25 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - 01-07: Não existe edge public-api; criar API pública depende de decisão [ls supabase/functions sem public-api; PLANO_MELHORIAS_2026.md:87-88]
  - D03: Edge public-api não existe [ls supabase/functions sem public-api; ficha 01-07]
  - 6.4, H2-198: Só existe documentação interna, para admin; API pública para parceiros não existe e depende de decisão [rotasComElemento.ts:198 /documentacao-api tipo admin; ficha 01-07; docs/api/openapi.yaml interno]
  - OLD-ADR-0008: src/features tem só 4 domínios; o resto continua em pastas genéricas [ls src/features: db-observability, incidents, preferences, telemetria]
- **Escopo — fazer:**
  1. ADR dizendo se haverá API pública.
  2. Atualizar a ADR-0008: pastas por área só para código novo, sem migração geral, ou o que D25 definir.
- **Escopo — NÃO fazer:** não criar API nem mover pastas.
- **Arquivos/objetos esperados:** `supabase/functions`; `src/pages/APIDocumentation.tsx`; `docs/api/openapi.yaml`; `src/features`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] As duas ADRs na `main` com estado definido
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E181)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E182 — Aprovar e mergear as melhorias de CI que já têm PR

- **Rastreio:** FRONT-110, FRONT-111, FRONT-160, 5.3, FRONT-170, FRONT-181, FRONT-182, FRONT-190 (E3) · FRONT-110·I, FRONT-160·I, FRONT-182·I (I3) · 11-05 (B)
- **Onda / ordem:** Onda 8 · depois de E001 · paralelizável com E178, E180, E181, E184
- **Objetivo de negócio:** defeito de contrato, acessibilidade e peso é barrado antes de entrar.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D34 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - FRONT-110, FRONT-110·I: test:contracts só cobre o gerador do relatório; falta job 'Contract Tests' próprio e obrigatório. PR #1317 aberta [package.json:30; ci.yml sem job de contratos; vitest.config.ts:44 já mede _shared/**]
  - FRONT-111: deno check e deno test já bloqueiam; falta deno lint e subir de Deno v1.x para 2.x. PR #1305 aberta [ci-nexus.yml: setup-deno v1.x, passos deno check e deno test sem || true]
  - FRONT-160, FRONT-160·I: Nenhum teste de acessibilidade automático roda; falta @axe-core/playwright com spec e job. PR #1310 aberta [package.json sem axe; tests/e2e sem a11y.spec.ts]
  - 5.3: Medir contraste com axe em navegador, nos temas claro e escuro; PR #1310 traz a checagem [9726c4be trocou text-white/20-40 por text-muted-foreground; sem medição de razão]
  - FRONT-170: Sem pacote size-limit e check-circular fora do CI; só há o teto de 9 MB somado em ci.yml. PR #1314 aberta [package.json:47 check-circular; grep em workflows = 0; .size-limit.json não existe]
  - 11-05: check-circular não roda em nenhum workflow da main; PR #1314 aberta trata disso [package.json:47; grep madge em .github/workflows = 0]
  - mais 3 lacunas: ver os demais IDs do Rastreio no anexo
- **Escopo — fazer:**
  1. Pôr na ordem as PRs #1305, #1310, #1314, #1315, #1316, #1317 e #1318, pedir aprovação única ao dono e mergear uma a uma, com a CI verde entre elas.
- **Escopo — NÃO fazer:** não refazer o que já está nas PRs; não escrever na branch de outro agente: se houver conflito, o autor da PR resolve.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `package.json`; `.github/workflows/ci-nexus.yml`; `scripts/ci/github-settings-baseline.json`; `tests/e2e`; `.github/workflows/e2e.yml`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] As 7 PRs mergeadas ou fechadas com motivo
  - [ ] `Contract Tests` na lista de checks obrigatórios e no baseline
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E182)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E183 — Travar o deploy das funções e a branch principal

- **Rastreio:** FRONT-183, FRONT-184, FRONT-185 (E3) · OBS-D-05 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 8 · depois de E182 · paralelizável com E180, E181, E184, E185
- **Objetivo de negócio:** função com teste vermelho não vai para produção.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D34 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - FRONT-183: Entrada via env e setup-cli por SHA prontos; CLI segue latest e o deploy não espera testes nem environment com aprovação [deploy-functions.yml: version: latest; job deploy sem needs nem environment]
  - FRONT-184: 40 usos de action por tag em 8 workflows e sha_pinning_required false; falta fixar por SHA e religar o baseline [grep 'uses: .*@v' = 40 linhas; github-settings-baseline.json:47]
  - FRONT-185: main aceita merge sem revisão e com branch desatualizada (strict false, reviews null) [scripts/ci/github-settings-baseline.json:16-21]
  - OBS-D-05: Deploy das funções usa a ferramenta em versão `latest` (`deploy-functions.yml:41`)
- **Escopo — fazer:**
  1. `deploy-functions.yml` espera os testes e, se D34 pedir, aprovação; versão fixa da CLI.
  2. Actions por SHA e `strict` conforme D34, com o baseline atualizado.
- **Escopo — NÃO fazer:** não exigir revisor humano se D34 disser que não.
- **Arquivos/objetos esperados:** `scripts/ci/github-settings-baseline.json`; `.github/workflows/deploy-functions.yml`; `.github/workflows`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Teste vermelho de propósito impede o deploy
  - [ ] `grep -rnE "uses: .*@v[0-9]" .github/workflows` → 0 ocorrências
  - [ ] `grep -n "version: latest" .github/workflows/deploy-functions.yml` → 0 ocorrências
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E183)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E184 — Ligar o erro do navegador à linha do código

- **Rastreio:** FRONT-174 (E3) · H2-189 (H2)
- **Onda / ordem:** Onda 8 · depois de E006 · paralelizável com E182, E183, E185, E186
- **Objetivo de negócio:** erro em produção é corrigido em minutos.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D26 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - FRONT-174: Build não envia sourcemap nem release ao Sentry; falta @sentry/vite-plugin com sourcemap oculto [package.json:93 só @sentry/react; vite.config.ts sem sentry]
  - H2-189: Widget já envia ao Sentry; faltam release e mapa de código no build [src/components/common/WidgetErrorBoundary.tsx:41; src/main.tsx:11-22 sem release]
- **Escopo — fazer:**
  1. `@sentry/vite-plugin` com mapa oculto e versão; token só no build da Vercel.
- **Escopo — NÃO fazer:** não publicar os arquivos de mapa.
- **Arquivos/objetos esperados:** `vite.config.ts`; `src/main.tsx`; `package.json`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Erro de teste aparece no Sentry com arquivo, linha e versão
  - [ ] `.map` não acessível pelo site
  - [ ] Inventário atualizado: FRONT-174, H2-189 → resolvido (E184)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E185 — Avisar também quando a CI da main é cancelada ou estoura o tempo

- **Rastreio:** OLD-1128-13 (F) · H2-200 (H2)
- **Onda / ordem:** Onda 8 · depois de E182 · paralelizável com E183, E184, E186, E187
- **Objetivo de negócio:** a `main` não fica sem prova de que está boa.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - OLD-1128-13, H2-200: Aviso só dispara com conclusion == 'failure'; falta incluir cancelled e timed_out (sem gritar no cancelamento por push novo) [notifica-falha-main.yml: if conclusion == 'failure']
- **Escopo — fazer:**
  1. Incluir `timed_out` e `cancelled` sem run seguinte em `notifica-falha-main.yml`.
- **Escopo — NÃO fazer:** não avisar cancelamento por push novo.
- **Arquivos/objetos esperados:** `.github/workflows/notifica-falha-main.yml`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Run com tempo estourado de propósito gera aviso
  - [ ] Cancelamento por push novo não gera
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: OLD-1128-13, H2-200 → resolvido (E185)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E186 — Testar as regras que mexem com dinheiro, XP e escolha de frete

- **Rastreio:** OLD-1128-10 (F) · H2-152 (H2) · #67 (A) · 09-13 (B) · RTE-193 (E2)
- **Onda / ordem:** Onda 8 · depois de E015, E095 · paralelizável com E184, E185, E187, E188
- **Objetivo de negócio:** mudança futura não quebra essas regras em silêncio.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - OLD-1128-10, H2-152: Há teste do cálculo de tabela e do SQL do OTIF; falta testar o XP (add_user_xp) no servidor e a escolha da transportadora com caso real [custo-tabela.spec e dashboard-metrics-otif.spec existem; add_user_xp só mockada; sem supabase/tests]
  - #67, 09-13: entregas usam cliente_id de um profile (FK é clientes); business_rules e ip_access_rules inserem colunas inexistentes (rule_type, ip_address) [supabase/seed.sql:77,96,104; types.ts: business_rules sem rule_type, ip_access_rules tem ip_pattern]
  - RTE-193: E2E cobre cotação, envios, rastreio público e kanban; faltam despacho, central, ocorrência e comprovante [tests/e2e/business-journeys.spec.ts:22,95,122,150]
- **Escopo — fazer:**
  1. Corrigir `supabase/seed.sql` para as colunas e chaves reais.
  2. Testes de XP no servidor e escolha de transportadora; E2E de despacho, central, ocorrência e comprovante.
- **Escopo — NÃO fazer:** não usar banco de produção.
- **Arquivos/objetos esperados:** `tests/contracts`; `supabase/functions/smart-carrier-selection/index_test.ts`; `supabase/seed.sql`; `tests/e2e/business-journeys.spec.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Banco local com o seed aplicado sem erro
  - [ ] Testes novos verdes no CI
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E186)
- **Evidência a anexar no fechamento:** link da PR e log do CI.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E187 — Padronizar imports e corrigir o gerador de contexto

- **Rastreio:** FRONT-186 (E3) · #66 (A) · OBS-D-04 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 8 · depois de E001 · paralelizável com E185, E186, E188, E189
- **Objetivo de negócio:** agente que lê o contexto encontra as transições de status certas.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - FRONT-186: no-console e exhaustive-deps já valem (teto de avisos 0); falta a regra import/order [eslint.config.js:205; aef88982 zerou supressões; grep import/order = 0]
  - #66: Gerador não reconhece statusTransitions.ts nem os triggers e segue publicando 'nenhum mapa de transições foi encontrado' [docs/contexto/regras/11-GLOSSARIO-E-LACUNAS.md:421-422; scripts/regras_negocio/generate.py:1562]
  - OBS-D-04: Sete versões da biblioteca do Supabase nas edges (56 imports em 25/12)
- **Escopo — fazer:**
  1. Regra `import/order` com correção automática em PR só dela.
  2. Gerador passa a ler `statusTransitions.ts` e os gatilhos.
  3. Fixar uma versão só da biblioteca do Supabase em `supabase/functions/import_map.json`.
- **Escopo — NÃO fazer:** não reordenar junto com outra mudança.
- **Arquivos/objetos esperados:** `eslint.config.js`; `package.json`; `scripts/regras_negocio/generate.py`; `scripts/regras_negocio/test_generate.py`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `npm run lint` → 0 avisos
  - [ ] Contexto gerado lista as transições de entrega e coleta
  - [ ] `grep -rhoE "supabase-js@[0-9.]+" supabase/functions | sort -u | wc -l` → 1
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: FRONT-186, #66, OBS-D-04 → resolvido (E187)
- **Evidência a anexar no fechamento:** link da PR e log do CI.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E188 — Medir com carga real o que hoje não dá para medir

- **Rastreio:** REL-3, PER-5 (E3) · H2-085 (H2) · UX-167 (E1)
- **Onda / ordem:** Onda 8 · depois de E084 · paralelizável com E185, E186, E187, E189
- **Objetivo de negócio:** velocidade e uso em campo com número, não opinião.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D30 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - REL-3: Rodar Lighthouse na produção e registrar a nota; não há Lighthouse em nenhum workflow [grep lighthouse em .github/workflows e package.json = 0]
  - PER-5: Medir com carga real: EXPLAIN ANALYZE de get_dashboard_metrics e pg_stat_statements. Hoje há 0 entregas, a medida não diria nada [docs/audit/historico/PERFEICAO_10_10.md:43 e docs/adr/0009:56; entregas = 0]
  - H2-085: Consultar delay_predictions_history e mitigation_actions quando houver entregas; sem dado, conferir se OTIF 'antes/depois' faz sentido [src/hooks/logistics/useRootCauseAnalysis.ts:30; banco: entregas 0, ai_delay_predictions 0]
  - UX-167: Executar o roteiro pronto nos 5 fluxos de campo em celular e tablet, iOS e Android, e registrar os achados [docs/ROTEIRO_TESTE_APARELHO_REAL.md; PLANO_UX etapa 167 "Não executado"]
- **Escopo — fazer:**
  1. Lighthouse na produção; EXPLAIN de `get_dashboard_metrics` com dados do piloto; conferir a tela de causa raiz.
  2. Rodar `docs/ROTEIRO_TESTE_APARELHO_REAL.md` em celular e tablet.
- **Escopo — NÃO fazer:** não otimizar nesta etapa.
- **Arquivos/objetos esperados:** `.github/workflows`; `docs/adr/0009-database-performance-perfection.md`; `src/hooks/logistics/useRootCauseAnalysis.ts`; `src/components/predictions/MitigationHistoryPanel.tsx`; `docs/ROTEIRO_TESTE_APARELHO_REAL.md`
- **Checklist de conclusão:**
  - [ ] Notas do Lighthouse registradas
  - [ ] Tempo da consulta registrado
  - [ ] Roteiro preenchido em 1 iOS e 1 Android
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E189 / fechar item / reabrir a etapa de origem)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E188)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E189 — Oferecer o link de rastreio da própria transportadora

- **Rastreio:** BRP-089 (E3)
- **Onda / ordem:** Onda 8 · depois de E097 · paralelizável com E185, E186, E187, E188
- **Objetivo de negócio:** o cliente confere também na fonte.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - BRP-089: O botão usa entregas.link_rastreamento digitado à mão; url_rastreamento da transportadora nunca vira link [RastreamentoPublico.tsx:443; url_rastreamento só aparece no cadastro]
- **Escopo — fazer:**
  1. Montar o link por `url_rastreamento` e o código do envio, na entrega e na página pública.
- **Escopo — NÃO fazer:** não abrir link digitado sem conferir o domínio cadastrado.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/marcosDoCliente.ts`; `src/pages/RastreamentoPublico.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: modelo de URL + código gera o link esperado
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: abrir o link de 1 envio real (captura ou log)
  - [ ] Inventário atualizado: BRP-089 → resolvido (E189)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E190 — Verificar a Onda 8 em produção

- **Rastreio:** #58, #62, 10-01, FRONT-190, FRONT-183 e os demais IDs da onda
- **Onda / ordem:** Onda 8 · depois de E165–E189 · sequencial
- **Objetivo de negócio:** confirmar que a base aguenta a operação.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** fecha a onda; os IDs são os das etapas E165–E189.
- **Escopo — fazer:**
  1. Conferir monitor, backup, CI, sessão e uso sem rede.
- **Escopo — NÃO fazer:** não corrigir aqui.
- **Arquivos/objetos esperados:** `src/lib/momentoSeguro.ts`; `src/components/pwa/UpdatePrompt.tsx`; `vite.config.ts`; `src/hooks/auth/useSessionTimeout.ts`; `src/components/security/SessionTimeoutWarning.tsx`; `docs/SLO.md`
- **Checklist de conclusão:**
  - [ ] Cada item com prova de funcionamento nos últimos 7 dias
  - [ ] Resultado registrado neste plano + decisão de fluxo (seguir para E191 / fechar item / reabrir a etapa de origem)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
