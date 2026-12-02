# Validação em produção — 2026-12-02 (depois do merge da PR #584)

Este arquivo existe porque "CI verde" não é prova de que o sistema funciona: prova que os testes passam.
O que está abaixo foi executado **no banco oficial de produção** (`jvfhclubfpxrtrrazrgr`), pelo MCP
`SUPABASE - LOGGI FLOW V2 - MCP`, e **não deixou rastro**: tudo correu numa transação que terminou em
`RAISE EXCEPTION`, ou seja, rollback. A conferência de que nada ficou está no fim.

## 1. Deploy confirmado

| O quê               | Prova                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| Vercel produção     | deployment `8225286520`, estado `success`, commit `c7fd21f0` (2026-12-02 12:01 UTC)                    |
| Edge functions (43) | workflow `Deploy Edge Functions` → `success` no mesmo commit                                           |
| CI na `main`        | `CI Quality Gate Nexus`, `Scripts Tests`, `Security Scan`, `Automação local`, `types-sync` → `success` |

## 2. O código novo está rodando (não só deployado)

`check-password-breach` **não tinha rate limit nenhum** antes deste merge. Depois de duas chamadas reais
à função em produção (prefixo inválido → `400 Valid 5-hex prefix is required`; prefixo `5BAA6` → `200`
com a lista real da HIBP), a tabela de contagem passou a ter as linhas:

```sql
SELECT endpoint, count(*), max(created_at) FROM public.rate_limit_logs
 WHERE created_at > now() - interval '15 minutes' GROUP BY endpoint;
-- check-password-breach | 2 | 2026-12-02 12:08:51+00
```

Duas chamadas, duas linhas. O limitador novo está em produção e contando.

## 3. As regras de negócio, exercitadas ponta a ponta

Um bloco `DO` criou coleta e entrega de verdade, andou pelos status, tentou o que é proibido e no fim
levantou exceção para desfazer tudo. Saída real (vem na mensagem do erro, de propósito):

```
VALIDACAO_E2E_ROLLBACK ::
  coleta numero=COL-2026-0002 version=0
| transicao valida OK (version 0->1)
| transicao invalida recusada OK
| update com versao velha = 0 linha OK
| coleta ate finalizada OK
| entrega numero=ENT-2026-0001 version=1
| despacho sem NF recusado OK (NF de simples remessa obrigatória para despachar: preen...)
| com NF despachado OK (version 6)
| audit_logs +12
```

O que cada linha prova:

| Linha                               | O que fica provado                                                                                                                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `coleta numero=COL-2026-0002`       | o trigger `generate_coleta_numero` numera sozinho, no formato do negócio                                                                                                                      |
| `transicao valida OK`               | `aguardando_liberacao → solicitada` passa, e `version` sobe (trigger `increment_version_column`)                                                                                              |
| `transicao invalida recusada`       | `solicitada → finalizada` é **recusada** por `fn_tr_valida_transicao_coleta` (máquina de estados de verdade, no banco)                                                                        |
| `update com versao velha = 0 linha` | **exatamente o defeito da ficha 01-05**: quem manda a versão velha não sobrescreve — e o PostgREST não reclama, só devolve 0 linha. É isso que `assertAtualizou` passou a conferir no cliente |
| `coleta ate finalizada`             | o caminho completo da operação (`solicitada → em_transito → chegou_expedicao → conferencia_ok → finalizada`) funciona                                                                         |
| `despacho sem NF recusado`          | a regra fiscal está no banco: não despacha sem `nf_remessa`                                                                                                                                   |
| `com NF despachado OK`              | com a NF preenchida, o despacho passa                                                                                                                                                         |
| `audit_logs +12`                    | o `audit_log_trigger` registra cada passo (trilha de auditoria funcionando)                                                                                                                   |

### Nada ficou no banco

```sql
SELECT (SELECT count(*) FROM public.coletas)   AS coletas,      -- 0
       (SELECT count(*) FROM public.entregas)  AS entregas,     -- 0
       (SELECT count(*) FROM public.audit_logs) AS audit_total;  -- 23113 (igual a antes)
```

## 4. O fato mais importante para o dono: o banco está vazio de operação

Medido no mesmo momento:

| Tabela                                       | Linhas                     |
| -------------------------------------------- | -------------------------- |
| `auth.users` / `profiles`                    | 7                          |
| `transportadoras`                            | 5                          |
| **`coletas`**                                | **0** (inclusive apagadas) |
| **`entregas`**                               | **0** (inclusive apagadas) |
| `clientes`, `fornecedores`, `cotacoes_frete` | 0                          |
| `scheduled_reports` ativos                   | 0                          |
| `performance_metrics`                        | 0                          |
| `freight_integration_mappings`               | 0                          |
| `user_sessions`, `webauthn_credentials`      | 0                          |
| `audit_logs`                                 | 23.113                     |

Leitura disso, sem rodeio: **a engenharia está pronta e no ar; a operação ainda não entrou.** Ninguém
cadastrou uma coleta ou uma entrega até agora. Três consequências práticas:

1. **Aplicar as 5 migrations pendentes é de risco baixíssimo hoje.** Não há dado operacional para
   corromper, e `rebuild_performance_metrics` sobre 0 entregas produz 0 linha. O custo de esperar é
   maior que o de aplicar: cada semana sem `performance_metrics` é uma semana de painel de SLA vazio.
2. **A migration do cron de relatório não vai disparar e-mail nenhum hoje** — há 0 relatórios ativos
   (o aviso dentro do arquivo foi escrito antes dessa medição; vale como aviso para quando houver
   relatório cadastrado).
3. **A pendência de maior impacto no negócio não é técnica, é a ingestão** (ficha
   `docs/pendencias/05-12-ingestao-entregas-coletas.md`). Enquanto pedido não entrar — do Bitrix24 ou
   por cadastro — o sistema continua correto e vazio. E essa ficha está travada em **acesso**: faltam
   os nomes dos campos `ufCrm_*` da conta do dono para saber qual é endereço, peso, NF e prazo.

## 5. Cobertura de RLS: o número definitivo

A auditoria de 2026-11 carregou por semanas um falso positivo — "36 tabelas sem RLS" — que saiu de
`docs/contexto/codigo/banco.json`, uma fonte que não modela DDL dinâmico. Medido agora **no catálogo do
banco oficial**, que é a fonte que vale:

```sql
SELECT count(*) AS tabelas, count(*) FILTER (WHERE c.relrowsecurity) AS com_rls,
       count(*) FILTER (WHERE NOT c.relrowsecurity) AS sem_rls,
       (SELECT count(*) FROM pg_policies WHERE schemaname='public') AS policies
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relkind='r';
-- tabelas=124 | com_rls=124 | sem_rls=0 | policies=306
```

E nenhuma tabela está com RLS ligada **sem policy** (o caso em que a RLS tranca a própria aplicação):

```sql
SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity
   AND NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=c.relname);
-- 0 linhas
```

**124 de 124 tabelas com RLS, 306 policies, nenhuma tabela trancada.** O "36 sem RLS" está morto: era
erro de fonte, não de banco.

Nota sobre o gate: `npm run test:rls` **pula** os testes nesta máquina porque o container não alcança o
host REST do Supabase (a política de rede libera `api.supabase.com`, não `*.supabase.co`). Na CI isso é
diferente de propósito — o arquivo trata inalcançável como **falha** quando `process.env.CI` existe
(`tests/security/rls-access.spec.ts:38-50`), e o passo `RLS Access Tests` saiu `success` no run da `main`.
Ou seja: o gate é real onde importa, e silencioso onde não dá para medir.

## 6. Saúde de produção, medida (não inferida)

| O quê                         | Medido em 2026-12-02 12:16 UTC | Significa                                                                                                                     |
| ----------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `cron.job`                    | **29 jobs, 29 ativos**         | bate com o que `AGENTS.md` e `docs/agentes/banco.md` afirmam                                                                  |
| Falhas de cron em 7 dias      | **0**                          | nenhum job com `status='failed'`; o último run de cada um dos 29 saiu `succeeded`                                             |
| `system_heartbeat.last_check` | **34 s atrás**                 | o cron de 1 min está vivo — e o `STALE_AFTER_MS` de 3 min de `src/lib/systemHealth.ts` classifica isso como fresco, como deve |
| `db_health_snapshots`         | **715 linhas**, última 12:00   | o snapshot horário (cron 90) está gravando                                                                                    |
| `notifications`               | 11.643 linhas                  | a cadeia de notificação do banco funciona                                                                                     |
| `security_events` (7 dias)    | 2.999 linhas                   | a trilha de segurança está registrando                                                                                        |

Query da saúde dos crons (a que vale, porque olha `cron.job_run_details`, não a lista de jobs):

```sql
SELECT j.jobname,
       (SELECT r.status FROM cron.job_run_details r WHERE r.jobid=j.jobid ORDER BY r.start_time DESC LIMIT 1) AS ultimo,
       (SELECT count(*) FROM cron.job_run_details r WHERE r.jobid=j.jobid AND r.status='failed'
          AND r.start_time > now()-interval '7 days') AS falhas_7d
  FROM cron.job j
 ORDER BY falhas_7d DESC;
```

## 7. TELA BRANCA EM PRODUÇÃO — achado grave, causa raiz e correção

Esta é a parte mais importante do documento.

### O que estava acontecendo

O build de produção **não montava o React**. Abrindo o artefato num Chromium de verdade:

```
#root existe: sim | filhos: 0
pageerror: ReferenceError: Cannot access 'M' before initialization
            at assets/vendor-forms-*.js:57:28357
texto visível: "LogiFlow / LOGÍSTICA GAMIFICADA"   <- só o splash do index.html
```

`#root` com **zero filhos** é tela branca: o usuário via o splash estático do `index.html` e nada mais.

### Causa raiz

Lendo o código minificado na posição exata do erro:

```js
const Xf = M.createContext(null);
Xf.displayName = "HookFormControlContext";
```

`M` é o React, e `react-hook-form` chama `React.createContext` **no topo do módulo**. O `manualChunks`
de `vite.config.ts` tinha a entrada:

```ts
["vendor-forms", ["zod", "react-hook-form", "@hookform"]],
```

Esse agrupamento fazia o chunk `vendor-forms` executar **antes** de `vendor-react` terminar de
inicializar. A referência a React ainda estava na zona morta temporal (TDZ) → `ReferenceError` →
nenhum componente montava.

### Não foi o merge de hoje

Build do commit anterior ao merge (`c7fd21f0~1`), extraído e compilado separadamente: **mesmo erro, mesmo
chunk, mesma posição** (`vendor-forms-CMfIV0Ji.js:57:28357`). O defeito é anterior à PR #584 — a #584
mexeu em `vite.config.ts` apenas em aspas (prettier) e no `workbox.importScripts`, sem tocar na lista de
chunks (`git diff c7fd21f0~1 c7fd21f0 -- vite.config.ts`).

Isso também explica a seção 4: o banco está vazio de operação porque **ninguém conseguia usar o sistema**.

### Por que todos os gates passavam

| Gate                    | Por que não pegou                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `vitest` (1.178 testes) | roda em jsdom, importando módulos direto. Não existe build, nem chunk                                                           |
| `Build Artifact`        | confere que o build **termina**, não que ele **abre**                                                                           |
| `E2E (chromium)`        | o `webServer` subia **`npm run dev`**. O dev server entrega ESM sem `manualChunks`, então o erro de ordem **não existe** em dev |
| `Type Check` / `Lint`   | erro de ordem de execução entre chunks não é erro de tipo nem de estilo                                                         |

Ou seja: cada gate olhava um artefato que não é o que o usuário recebe.

### A correção (medida, não suposta)

Experimento controlado, uma variável por vez, com `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY`
definidos nos três casos:

| Build                                        | `#root` filhos | Erro                                      |
| -------------------------------------------- | -------------- | ----------------------------------------- |
| `manualChunks` original                      | **0**          | `Cannot access 'M' before initialization` |
| `manualChunks: undefined` (sem split nenhum) | monta          | —                                         |
| **só sem a entrada `vendor-forms`**          | **6**          | **nenhum**                                |

A correção aplicada é a terceira: remover **uma linha** de `vite.config.ts`, mantendo os outros 17
chunks de vendor. Resultado medido no `vite preview` (o mesmo servidor que a CI vai usar):

```
root_filhos: 6 | tamanho_texto: 1006 | montou: true | erros_fatais: [] | total_pageerrors: 0
texto: "LOGIFLOW ENTERPRISE EDITION  A Logística Redefinida pela IA ..."
```

Bundle depois da correção: 261 chunks, 7,7 MB em `dist/assets` (maiores: maplibre 1,1 MB, xlsx 852 KB,
charts 444 KB) — o split de vendor continua valendo.

### O gate que faltava

Duas mudanças para esta classe de defeito não passar de novo:

1. `playwright.config.ts`: na CI o `webServer` passa a ser **`npm run build && vite preview`**, não o dev
   server. (`--host 127.0.0.1` de propósito: o `server.host: "::"` do vite.config vale para o preview e
   morre com `EAFNOSUPPORT` em runner sem IPv6 — medido neste container.)
2. `tests/e2e/build-monta.spec.ts` (novo): abre a home e exige `#root` com filho, nenhum erro de
   inicialização e texto acima de 200 caracteres (separa "montou" de "só o splash").

**NÃO VERIFICADO localmente**: a execução do spec pelo `npx playwright test`. O navegador pré-instalado
deste container é a build 1243 e o `@playwright/test` do projeto pede a 1255, e as instruções do ambiente
proíbem instalar outro. O que foi verificado é o **comportamento que o spec cobra**, com as mesmas
asserções, rodando o Chromium pré-instalado contra o `vite preview` (saída acima) — e o inverso, o
`#root` vazio com o bug. A execução do spec em si acontece na CI desta PR.

## 8. Dois achados que não estavam em ficha nenhuma

- **`entregas` tem dois triggers fazendo a mesma coisa**: `tr_entregas_optimistic_locking`
  (`handle_optimistic_locking`) e `tr_increment_entregas_version` (`increment_version_column`), os dois
  somando 1 em `version`. Por isso a saída acima mostra a entrega nascendo com `version=1` e chegando a
  `6` em 4 updates. Não quebra o travamento otimista (o filtro é por igualdade com a versão lida), mas
  `version` não serve para contar edições, e o par duplicado é sinal de migration aplicada duas vezes.
  Remover um dos dois é DDL — decisão do dono.
- **`handle_optimistic_locking` não rejeita escrita velha**, só incrementa. Ou seja: **não existe**
  travamento otimista no servidor para nenhuma tabela; o único guarda é o filtro `.eq("version", ...)`
  no cliente (ficha 01-05). Quem escrever direto no PostgREST sem o filtro sobrescreve. Transformar
  isso em regra de banco seria um trigger que compara `OLD.version` com um valor enviado — mudança de
  contrato de escrita, decisão do dono.

## Como repetir

Tudo acima é reproduzível pelo MCP do Supabase com as queries deste arquivo. O bloco `DO` completo está
no histórico da sessão; o essencial é que ele termina em `RAISE EXCEPTION`, e é isso que garante o
rollback — se for reaproveitado, **não troque a exceção final por `COMMIT`** sem querer de verdade
gravar dado de teste em produção.
