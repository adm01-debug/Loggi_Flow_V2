# Parte 1. Arquitetura, manutenibilidade, performance, qualidade e tipagem

Reauditoria de 25/12/2026, `main` em `e7c8a510`. Resumo, scorecard e roadmap em [README.md](README.md).

Medição: scripts próprios com o parser do TypeScript (AST, grafo de imports, exports sem uso), rodados no HEAD e também em `2850362`, para comparar com o mesmo método. Bundle medido no artefato `build` da CI do próprio HEAD, com `gzip -9` sobre os 304 `.js`.

| Métrica (sem testes e sem `types.ts`) | 28/11 | 25/12 |
| --- | --- | --- |
| `src`: arquivos / linhas | 646 / 117.392 | 905 / 159.929 |
| `supabase/functions`: arquivos / linhas | 82 / 13.554 | 218 / 41.022 |
| `src`: arquivos com mais de 400 / 1.000 linhas | 68 / 8 | 70 / 10 |
| Funções com ciclomática acima de 15, `src` / edges | 58 / 32 | 102 / 73 |
| Funções acima de 300 linhas em `src` | 75 | 87 |
| `any` explícito, `src` / edges | 5 / 62 | 8 / 79 |
| `as unknown as` em `src` | 91 | 119 |
| `catch` silencioso, `src` / edges | 78 / 13 | 123 / 37 |
| Diretivas `eslint-disable` em `src` | 140 | 157 |
| Telas e componentes com o client Supabase direto | 71 | 75 |
| Ciclos de import em runtime | 2 | 0 |

"Silencioso" é o `catch` que não relança, não loga, não avisa e não usa o erro. Boa parte é fallback legítimo de `localStorage` ou JSON.

---

## 1. Arquitetura: 5,5 (peso ×2, era 5,0)

**Por que essa nota.** Subiu por registro único de rotas (96 entradas em `src/lib/routes.ts`), zero ciclo em runtime, contratos zod compartilhados entre front e edge (`@contracts`), flags com leitor real e RPC do dashboard corrigida e conferida no banco. Não sobe mais porque `rodonaves-api/index.ts` foi de 2.063 para 4.522 linhas, as chaves de cache seguem sem dono e a `main` está à frente do banco.

**Achados**

- **ALTA, A-1. O front em produção chama objetos que não existem no banco.** `src/integrations/supabase/types.ts` foi editado à mão nos commits `7691ca1e` e `45f4cbff`, embora `docs/agentes/banco.md:82-83` proíba. Conferido no banco em 25/12: as migrations `20261218140000`, `20261218141000` e `20261223200000` não estão no ledger, e faltam `get_clientes_contagem_entregas`, `get_fornecedores_contagem_coletas`, `webhook_contract_violations` e `freight_webhooks.contract_version`. Quem usa: `useClientesContagem.ts:21`, `useFornecedoresContagem.ts:23`, `useVersoesDeContrato.ts:113,118`. Efeito: contagem 0 em todo cliente e fornecedor (`Clientes.tsx:276-277`, `Fornecedores.tsx:228-230`) e erro no painel de versões de webhook. O `types-sync` falhou 8 vezes de 17 a 24/12 e não bloqueia merge.
- **ALTA, A-2. O prefetch do menu pode apagar dados de cliente (piora do nº 59).** `usePrefetch.ts:69-80` grava 4 colunas na chave `["clientes"]`, a mesma da tela (`Clientes.tsx:251`), com `staleTime` de 60 s. O formulário preenche o resto com vazio (`Clientes.tsx:533-554`), o salvar manda nulo (`:419-440`) e a trava de versão é pulada porque `updated_at` não veio (`:408`). Lido no código, não reproduzido em navegador.
- **MÉDIA. Segunda colisão, em Transportadoras.** `RotasTransportadoras.tsx:40` e `Transportadoras.tsx:202` usam `["transportadoras-list"]` com formatos diferentes, por até 5 min.
- **MÉDIA. Motor de regras em dois lugares.** `on_status_change` só dispara no navegador (`useRuleTriggers.ts`). Mudança feita por webhook ou cron não aciona a regra. As triggers `tr_regras_*` existem e estão ligadas em produção, mas cobrem só criação e atualização.
- **BAIXA.** `rodonaves-api/index.ts:3161` tem um `handler` de 1.360 linhas e ciclomática 228. Só 7 das 55 edges têm `contract.ts`. ADR 0015 fora do índice, 0003 cita pasta inexistente e 0008 difere da prática.

**Checklist.** ✔ ciclos em runtime, direção das camadas, code splitting · parcial: camadas (75 telas falam com o banco), contratos, isolamento de integrações, ADRs · ✘ coesão (`CotacaoMultiCanal`, `rodonaves-api`), front e banco evoluindo juntos, gate de ciclos.

**Gaps para 10/10.** Chave de cache com dono; objeto novo no banco antes do código que o usa; `rodonaves-api` fatiada; acesso a dados só em hooks e serviços; um motor de regras; gate de ciclos (a PR #1315 já propõe).

**Ações corretivas**

1. `[CRÍTICA] [ARQUITETURA] — Tirar o prefetch que colide com Clientes e Envios`
   - Impacto: Alto · Esforço: Baixo · Tipo: Código
   - Arquivos: `src/hooks/data/usePrefetch.ts`, `usePrefetch.cobertura.test.tsx`, `src/pages/Clientes.tsx`
   - Descrição técnica: remover o mapa de prefetch, ou fazer tela e prefetch importarem a mesma `queryOptions({ queryKey: ["clientes"], queryFn: buscarClientes })`. O `updateMut` recusa salvar sem `sel.updated_at`.
   - Critério de aceite: teste com hover em `/clientes`, edição só da cidade e payload que mantém e-mail e telefone.
2. `[ALTA] [ARQUITETURA] — Aplicar as 3 migrations pendentes e inverter a ordem para objeto novo`
   - Impacto: Alto · Esforço: Baixo · Tipo: Migration/Processo (DDL em produção, precisa do dono)
   - Arquivos: as 3 migrations citadas, `docs/agentes/banco.md:62-64`
   - Descrição técnica: objeto novo vai ao banco antes do deploy; `DROP`, `REVOKE` e renomeação, depois.
   - Critério de aceite: `types-sync` verde na `main` sem edição manual de `types.ts`.
3. `[ALTA] [ARQUITETURA] — Separar as listas de Rotas e de Transportadoras`
   - Impacto: Médio · Esforço: Baixo · Tipo: Código · Arquivos: `src/pages/RotasTransportadoras.tsx:40`
   - Descrição técnica: usar `["transportadoras","opcoes-homologadas"]` e o prefixo `["transportadoras", ...]` em todas.
   - Critério de aceite: script de CI falha quando a mesma chave literal aparece com dois `select` diferentes.
4. `[MÉDIA] [ARQUITETURA] — Disparar on_status_change no servidor`
   - Impacto: Alto · Esforço: Médio · Tipo: Migration · Arquivos: nova migration, `useRuleTriggers.ts`
   - Descrição técnica: na trigger, quando `NEW.status IS DISTINCT FROM OLD.status`, chamar `fn_regras_executar`; remover o motor do navegador no mesmo lote.
   - Critério de aceite: mudança de status por SQL gera uma única linha em `rule_execution_logs`.
5. `[MÉDIA] [ARQUITETURA] — Fatiar a rodonaves-api`
   - Impacto: Médio · Esforço: Alto · Tipo: Código · Arquivos: `supabase/functions/rodonaves-api/`
   - Descrição técnica: um arquivo por ação e `Record<Acao, Handler>`, mantendo o contrato HTTP.
   - Critério de aceite: `index.ts` abaixo de 300 linhas e nenhuma função acima de 25 de ciclomática.

---

## 12. Manutenibilidade: 5,5 (peso ×1, era 4,5)

**Por que essa nota.** Subiu um ponto porque os gates que mentiam foram consertados: `deno check` e `deno test` reprovam de verdade (`ci-nexus.yml:133-136`), `validate:agents-facts` confere o orçamento de lint e o código morto caiu. Para aí porque a dívida de tamanho cresceu com o painel marcando "0 avisos".

**Achados**

- **MÉDIA. "0 avisos" dá falsa sensação de dívida paga.** `.warning-budget.json` está em 0, mas há 157 `eslint-disable`, 73 deles de `max-lines`, e nenhum contador disso no gate. `CotacaoMultiCanal.tsx` chegou a 2.109 linhas e a ciclomática da função principal foi de 26 para 56. A PR #1318 trata do teto de avisos, não das supressões.
- **MÉDIA. O que mais muda é o que é maior.** Commits desde 28/11: `Envios.tsx` 30, `CotacaoMultiCanal.tsx` 29, `Clientes.tsx` 27, `rodonaves-api/index.ts` 26.
- **BAIXA. Código pronto e não ligado.** 104 de 742 exports das edges sem uso em produção, 64 só em teste. Exemplos: `coletaAutomatica.ts`, `coletaFrustrada.ts`, `prazoRealista.ts`.
- **BAIXA. A CI roda a mesma suíte 3 vezes por push**, e o `quality-gate` leva 33 min (19 no Deno). A PR #1316 propõe a correção.
- Ainda abertos de 28/11: `lovable-tagger` no `vite.config.ts:4`, 17 hooks sem uso em produção, `tsconfig.app.json` sem referência no build.

**Checklist.** ✔ TODO/FIXME zerado, documentação coerente no que o gate cobre · parcial: código morto, dependências, dívida rastreada · ✘ tamanho (70 arquivos acima de 400 linhas), complexidade (175 funções acima de 15) · duplicação: NÃO VERIFICADA, exige `jscpd`.

**Gaps para 10/10.** Contar supressões com catraca; regra `complexity`; edges sob lint; 10 telas acima de 1.000 linhas divididas; exports sem uso ligados ou apagados.

**Ações corretivas**

1. `[ALTA] [MANUTENIBILIDADE] — Catraca de supressões e de tamanho`
   - Impacto: Alto · Esforço: Baixo · Tipo: Config · Arquivos: `scripts/check-warning-budget.mjs`, `.warning-budget.json`
   - Descrição técnica: congelar `eslint-disable` por regra e linhas dos 73 arquivos; crescer reprova.
   - Critério de aceite: 1 linha a mais em `CotacaoMultiCanal.tsx` reprova o Warning Budget Gate.
2. `[ALTA] [MANUTENIBILIDADE] — Dividir as 4 telas mais alteradas`
   - Impacto: Alto · Esforço: Alto · Tipo: Código · Arquivos: `CotacaoMultiCanal.tsx`, `Envios.tsx`, `Clientes.tsx`, `Ocorrencias.tsx`
   - Descrição técnica: uma PR por extração: consultas para hook, depois diálogos, depois lista.
   - Critério de aceite: cada página abaixo de 400 linhas e sem `eslint-disable max-lines`.
3. `[MÉDIA] [MANUTENIBILIDADE] — Ligar a regra complexity`
   - Impacto: Médio · Esforço: Baixo · Tipo: Config · Arquivos: `eslint.config.js`
   - Descrição técnica: `complexity: ["warn", 25]` com o número atual congelado.
   - Critério de aceite: função nova acima de 25 reprova.
4. `[BAIXA] [MANUTENIBILIDADE] — Podar exports sem uso`
   - Impacto: Baixo · Esforço: Médio · Tipo: Código · Arquivos: exports de `src` e `supabase/functions` sem referência fora de teste
   - Descrição técnica: apagar, ou abrir ficha dizendo quem vai ligar.
   - Critério de aceite: 0 export usado só em teste sem ficha.

---

## 14. Performance: 6,0 (peso ×1, era 5,5)

**Por que essa nota.** O defeito principal foi corrigido e dá para medir: o que toda rota baixa caiu de 581 para 299 KiB gz. A nota não sobe mais porque a home ainda baixa 891 KiB, as listas buscam só no navegador, o destinatário que rastreia baixa o sistema inteiro e a carga do banco é quase toda automonitoramento.

| Rota (KiB gz, fechamento estático) | 28/11 | 25/12 | O que pesa hoje |
| --- | --- | --- | --- |
| Entry, toda rota | 581 | **299** | entry, supabase, react + Sentry, ui |
| Home | 1.050 | 891 | maplibre 305 kB, recharts 144 kB |
| Coletas | 1.020 | 586 | recharts |
| Clientes | 1.014 | 413 | |
| Envios | 707 | 428 | |
| Rastreamento público | 612 | 321 | |

**Achados**

- **MÉDIA. Rastreio público pré-baixa tudo.** Precache de 316 entradas e 7.765 KiB; `registerSW.js` está no `index.html` de todas as rotas.
- **MÉDIA. Deploy com formulário aberto pode quebrar a tela.** Não há tratamento de `vite:preloadError`, e o rewrite de `vercel.json` devolve `index.html` para `/assets` ausente.
- **MÉDIA. Exportações cortam em 5.000 linhas sem avisar**: `ExportacaoDados.tsx:116,148,183`, `Relatorios.tsx:96,115,134`, `AuditTrail.tsx:34`.
- **MÉDIA (nº 78, aberto). Listas truncadas**: 500 em `Envios.tsx:465`, `Coletas.tsx:281`, `Ocorrencias.tsx:276`, `KanbanEntregas.tsx:486`; 1.000 em Clientes e Fornecedores.
- **BAIXA. INP e CLS distorcidos** em `usePerformanceMonitor.ts:62-127` e telemetria poluída: mais de 99% das linhas dos últimos 7 dias vêm de `localhost`.
- **Banco, medido em `pg_stat_statements` desde 21/08:** topo é WAL do Realtime, `refresh_dashboard_views` (28.001 chamadas) e `get_query_regressions_fast` (213 ms em 10.836 chamadas). Cache hit 100%, 0 deadlock. Sem dado real nas tabelas de negócio, não há como medir consulta de negócio sob carga.

**Checklist.** ✔ splitting por rota, `manualChunks`, limite de query (326 consultas, 0 nova sem teto), N+1 no front · parcial: lazy de biblioteca pesada, debounce, Web Vitals · ✘ paginação no servidor nas listas principais, precache, orçamento por rota (PR #1314 aberta).

**Gaps para 10/10.** Home abaixo de 450 KiB; gate por rota; precache enxuto; recuperação de chunk; paginação no servidor; medição de campo confiável.

**Ações corretivas**

1. `[ALTA] [PERFORMANCE] — Tirar mapa e gráficos do caminho estático da home`
   - Impacto: Alto · Esforço: Baixo · Tipo: Código · Arquivos: `src/pages/Index.tsx:27`, `src/components/dashboard/index.ts:14`, `src/pages/Coletas.tsx:47`
   - Descrição técnica: `lazy(() => import("@/components/dashboard/LogisticsMapWidget")...)`, fora do barrel, montado só quando visível.
   - Critério de aceite: chunk `Index-*` sem `vendor-maplibre` e `vendor-charts`; home ≤ 450 KiB gz.
2. `[ALTA] [PERFORMANCE] — Sobreviver ao deploy`
   - Impacto: Médio · Esforço: Baixo · Tipo: Código/Config · Arquivos: `src/main.tsx`, `vercel.json`
   - Descrição técnica: rewrite `"/((?!assets/).*)"` e ouvinte de `vite:preloadError` que recarrega uma vez, com marca em `sessionStorage`.
   - Critério de aceite: `/assets/inexistente.js` devolve 404 e a tela recarrega uma só vez.
3. `[MÉDIA] [PERFORMANCE] — Precache enxuto e fora do rastreio público`
   - Impacto: Médio · Esforço: Baixo · Tipo: Config · Arquivos: `vite.config.ts`
   - Descrição técnica: `workbox.globIgnores` para maplibre, xlsx, pdf e telas de admin; não registrar o worker em `/rastrear`.
   - Critério de aceite: precache ≤ 1 MB gz.
4. `[MÉDIA] [PERFORMANCE] — Paginação e busca no servidor`
   - Impacto: Alto com volume · Esforço: Médio · Tipo: Código · Arquivos: 6 listas citadas
   - Descrição técnica: usar o `useServerPagination` que já existe, com debounce de 300 ms.
   - Critério de aceite: com 600 registros, a busca acha o de número 550.
5. `[MÉDIA] [PERFORMANCE] — Avisar corte em exportação`
   - Impacto: Médio · Esforço: Baixo · Tipo: Código · Arquivos: `ExportacaoDados.tsx`, `Relatorios.tsx`, `AuditTrail.tsx`
   - Descrição técnica: `count: "exact"` e download em páginas, ou "exportadas X de Y".
   - Critério de aceite: total acima do limite nunca gera arquivo sem aviso.

---

## 15. Qualidade de código: 5,5 (peso ×1, era 5,0)

**Por que essa nota.** Falha de consulta não tratada agora vira aviso, `exhaustive-deps` desligado caiu de 23 para 4 pontos e entrou `no-console`. A nota fica perto da anterior porque as edges, com o triplo do código, seguem sem lint, uma regra de segurança foi desligada sem querer e o formato não é cobrado.

**Achados**

- **MÉDIA, A-3. A regra contra `innerHTML` está desligada em todo o `src/` desde 22/12.** `eslint.config.js:154` redefine `no-restricted-syntax` e apaga os três seletores de `:124` (commit `e5378345`). Provado com configuração mínima no ESLint 10.16. Hoje não há violação viva.
- **ABERTO. 41.022 linhas de edge sem linter.** `eslint.config.js` ignora `supabase` e nenhum workflow roda `deno lint`. A PR #1305 propõe.
- **ABERTO. 106 `toast.error` com `.message` cru.**
- **ABERTO. Prettier não cobrado**: 689 de 1.412 arquivos de `src` e 241 de 375 das edges divergem.
- **BAIXA. Falha de automação sem rastro**: `useRuleTriggers.ts:31`, `webhooksFrete.ts:29`.
- **ABERTO. Versões divergentes**: Deno `v1.x` na CI contra 2.9.5 em `.github/toolchain.json`; `supabase-js` com 8 especificadores nas edges.

**Checklist.** ✔ lint do front (0 erro, 0 aviso), logs estruturados nas edges, TODO/FIXME · parcial: tratamento de erro, código morto, commits · ✘ lint no backend, formatação, regra de segurança.

**Gaps para 10/10.** Lint nas edges como gate; regra de `innerHTML` de volta; `prettier --check`; nenhum `.message` cru; toda falha de automação registrada.

**Ações corretivas**

1. `[ALTA] [QUALIDADE] — Religar a regra contra innerHTML`
   - Impacto: Alto · Esforço: Baixo · Tipo: Config · Arquivos: `eslint.config.js:124,154`
   - Descrição técnica: guardar os 3 seletores em constante e repeti-los no segundo bloco: `["error", ...SEM_INNERHTML, SEM_INVOKE_CRU]`.
   - Critério de aceite: teste que roda o ESLint em arquivo de `src/` com `innerHTML` interpolado recebe erro.
2. `[ALTA] [QUALIDADE] — Lint nas edges`
   - Impacto: Alto · Esforço: Médio · Tipo: Config · Arquivos: `.github/workflows/ci-nexus.yml`, `deno.jsonc`
   - Descrição técnica: `deno lint supabase/functions` com contagem inicial congelada.
   - Critério de aceite: aviso novo reprova o `quality-gate`.
3. `[MÉDIA] [QUALIDADE] — Registrar falha de automação e webhook`
   - Impacto: Médio · Esforço: Baixo · Tipo: Código · Arquivos: `useRuleTriggers.ts:31`, `webhooksFrete.ts:29`, `useBusinessRuleEngine.tsx`
   - Descrição técnica: `log.warn` mais captura de erro, sem interromper a operação; conferir o `error` do insert.
   - Critério de aceite: falha simulada em cada ponto gera um evento.
4. `[MÉDIA] [QUALIDADE] — Mensagem amigável no lugar de .message`
   - Impacto: Médio · Esforço: Médio · Tipo: Código · Arquivos: 106 pontos
   - Descrição técnica: trocar por `descreverFalha` e barrar o padrão antigo no lint.
   - Critério de aceite: a contagem só cai.
5. `[BAIXA] [QUALIDADE] — Formatação única e cobrada`
   - Impacto: Médio · Esforço: Baixo · Tipo: Config · Arquivos: `.prettierrc.json`, `ci.yml`
   - Descrição técnica: uma PR só de formatação e depois `prettier --check`.
   - Critério de aceite: 0 arquivo divergente.

---

## 18. Tipagem: 5,5 (peso ×2, era 5,5)

**Por que essa nota.** Ganho: `deno check` obrigatório, contratos zod e um cliente único para chamar edge. Perda do mesmo tamanho: o maior mérito de novembro era `types.ts` igual ao banco, e hoje ele declara objetos que a produção não tem, com `tsc` verde escondendo a quebra (A-1).

**Achados**

- **ALTA. A-1** (acima).
- **PIOROU. 71 `createClient` nas edges, nenhum com `<Database>`** (eram 48).
- **ABERTO. Resposta de transportadora sem validação** em `rodonaves-api`, `melhor-envio-api`, `lalamove-*`, `braspress-sync` e `external-db-bridge`: formato inesperado vira `undefined` na tela.
- **PARCIAL. `invokeEdge` com `TSaida = any` por padrão**; só 9 de 61 chamadas informam o tipo.
- **MÉDIA. 37 `as never` desligam a checagem do banco.** Um deles escondeu o defeito da conciliação (dimensão 6). Exemplos: `useCarrierApiCalls.ts:81`, `useRemediationActions.ts:33,50,92`, `ImportacaoMassa.tsx:191,314`.
- **PARCIAL (nº 68). 2 das 3 RPCs seguem negadas a usuário logado.** Conferido no banco: `purchase_reward(uuid)` liberada; `cancel_long_running_query` e `rte_rollup_slo_daily` negadas, embora chamadas em `useLongRunningQueries.ts:41` e `useSLOSnapshots.ts:112`.
- **RESOLVIDO.** Token da Rodonaves validado antes do cache (`rodonaves-api/index.ts:568-575`).

**Checklist.** ✔ `strict`, 0 erro de `tsc`, checagem nas edges, `@ts-ignore` (1, justificado) · parcial: entrada das edges · ✘ tipos do banco atuais, cliente tipado, resposta externa, `noUncheckedIndexedAccess`, lint com tipo.

**Gaps para 10/10.** `types.ts` só por geração; `createClient<Database>` em toda edge; zod nas respostas de transportadora; `invokeEdge` com `unknown`; `as never` zerado.

**Ações corretivas**

1. `[ALTA] [TIPAGEM] — Proteger types.ts`
   - Impacto: Alto · Esforço: Baixo · Tipo: Config · Arquivos: `.github/workflows/ci.yml`, `docs/agentes/banco.md`
   - Descrição técnica: reprovar PR que altere `types.ts` fora da branch `automation/types-sync`; objeto pendente usa tipo local `Pendente...`.
   - Critério de aceite: edição manual reprova e `types-sync` fica verde por 7 dias.
2. `[ALTA] [TIPAGEM] — Tipar o cliente das edges`
   - Impacto: Alto · Esforço: Médio · Tipo: Código · Arquivos: `supabase/functions/_shared/`, `types-sync.yml`
   - Descrição técnica: gerar `_shared/database.types.ts` e `clienteAdmin(): SupabaseClient<Database>`; começar por `rodonaves-api`, `predict-delays` e `scheduled-reports`.
   - Critério de aceite: 0 `createClient(` fora do utilitário.
3. `[ALTA] [TIPAGEM] — Validar resposta de transportadora`
   - Impacto: Alto · Esforço: Médio · Tipo: Código · Arquivos: as 5 edges citadas
   - Descrição técnica: `safeParse` em cotação, rastreio e coleta; formato inesperado vira erro com código.
   - Critério de aceite: resposta malformada devolve 502 com código, um teste por ação.
4. `[MÉDIA] [TIPAGEM] — Zerar as never e trocar any por unknown em invokeEdge`
   - Impacto: Médio · Esforço: Médio · Tipo: Código · Arquivos: `src/lib/edgeClient.ts` e 38 pontos
   - Descrição técnica: resolver cada ponto com o tipo gerado ou esquema em `saida`.
   - Critério de aceite: `grep -rn "as never" src` fora de testes devolve 0.
