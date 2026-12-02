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

## 6. Dois achados que não estavam em ficha nenhuma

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
