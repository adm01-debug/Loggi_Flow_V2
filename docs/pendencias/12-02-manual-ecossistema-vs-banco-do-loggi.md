# 12.02 — O manual do Promo Ecossistema contra o banco ao vivo do Loggi

**Data:** 2026-12-17 · **Sessão:** cruzamento do repositório `adm01-debug/Promo_Ecossistema`
(commit `58dd6f6`, manual v1.8 publicado, `indice-maquina.json` ainda em v1.4 de 08/12) com o banco
oficial `jvfhclubfpxrtrrazrgr` medido em `docs/contexto/supabase/snapshot.json` (2026-12-17 01:44 UTC).

**Para que serve:** o manual é a fonte que os agentes de IA de todos os ~20 sistemas leem antes de
trabalhar (`ECOSSISTEMA/LEIA-PRIMEIRO-AGENTES-IA.md`). Onde ele diverge do banco, qualquer agente que
o obedeça refaz o que já existe ou deixa de ligar o que já está pronto.

## 1. O resumo de uma linha

O manual descreve o Loggi Flow V2 como **uma ilha sem nenhuma integração** — e isso deixou de ser
verdade entre 13/12 e 15/12/2026. A malha de eventos inteira (outbox, inbox, destinos, falhas,
despachante e gatilhos) está **no banco ao vivo**, com três entradas e três saídas funcionando.

Prova do lado do manual (medida em 2026-12-17):

| Onde | O que o manual afirma |
|---|---|
| `sistemas/Loggi_Flow_V2.md:42-43` | "**Não há nenhuma integração de código** com Champions, Estoki, Fast Gravações, Promo Gifts, SINGU, Finance ou Lalamove V2 (`grep -ri "champions\|estoki\|singu\|fast grav" src supabase` = 0 resultados)" |
| `capitulos/A-CATALOGO-DE-SISTEMAS.md:1475` | "Nenhuma linha de código fala com Champions, Estoki, Singu, Finance ou Lalamove V2 (`grep` = 0)" |
| `capitulos/C-PAPEIS-E-FRONTEIRAS.md:301` | Tabela "Quantas pontes cada dono já tem": Loggi = **0** funções de integração; "nenhuma ponte: o frete está fora da malha" |
| `capitulos/B-MATRIZ-DE-INTEGRACOES.md:665-679` | O kit de eventos do RB-004 está mesclado no Finance, no Supply e no Singu; o Loggi **não** aparece |

O mesmo `grep` rodado hoje neste repositório: **128 arquivos e 327 ocorrências**
(`grep -ril "champions\|estoki\|singu\|lalamove" src supabase | wc -l` = 128;
`grep -ri "champions\|estoki\|singu" src supabase | wc -l` = 327).

## 2. As divergências que mudam decisão (verificadas uma a uma)

### 2.1 ALTA — a malha de eventos existe e o manual diz que não

| Fato no banco (2026-12-17) | Evidência |
|---|---|
| Tabelas `outbox`, `outbox_entregas`, `evento_destinos`, `evento_inbox`, `evento_publicacao_falha` e a view `evento_fila_saude` | `supabase/migrations/20261213200000_promo_eventos.sql:42,65,99,133,151`; snapshot 2026-12-17 |
| Entrada: `loggi_processar_inbox` despacha `nf.autorizada%`, `romaneio.pronto%` e `pedido.prazo_iniciado%` | `supabase/migrations/20261215132000_eventos_vinculo_e_publicacao.sql:581-586` |
| Saída: gatilhos publicam `coleta.realizada`, `pedido.despachado`, `pedido.entregue`, `despacho.data_confirmada` e `frete_final.apurado` | `20261215132000:363-364`; `20261215160000_prazo_despacho_e_frete_apurado.sql:287,362`; `docs/contexto/supabase/triggers.md:62` |
| `entregas.champions_pedido_id` e `coletas.supply_pedido_compra_id`, com índice parcial cada | `docs/contexto/supabase/tables/public/entregas.md:61,111`; `coletas.md:60,112` |
| Recebedor já bilíngue (`PROMO_EVENTOS_ASSINATURA = estrito \| transicao`) | `supabase/functions/eventos-inbox/index.ts:7-9` |

O manual (`B-MATRIZ:407-409`) apresenta essa convergência de formato como trabalho que ninguém fez.

### 2.2 ALTA — a cotação para o Promo Gifts existe

`B-MATRIZ:197` e `sistemas/Loggi_Flow_V2.md:207,348`: "contrato só em documento do Gifts; Loggi não tem
a rotina". A rotina existe: `supabase/functions/freight-quote-for-gifts/index.ts`, autenticada por
`x-service-key` contra o secret `GIFTS_FREIGHT_SERVICE_KEY`.

### 2.3 ALTA — `compra.coleta_autorizada` (evento 18): meio pronto, e o manual diz zero

O consumidor existe (`public.loggi_planejar_coleta_autorizada`, criado em
`supabase/migrations/20261215170000_coleta_autorizada_consumidor.sql:20`). Quando esta ficha foi escrita,
o despachante ao vivo não tinha ramo para esse tipo — o evento caía no `else return false` e ficava com
`processado_em` nulo para sempre.

**Resolvido em 2026-12-18**: o ramo foi escrito em
`supabase/migrations/20261217040000_inbox_despacha_coleta_autorizada.sql:52-53` (que existe em `main`) e
foi preservado na recriação do despachante em
`supabase/migrations/20261218130000_entrada_entregas_coletas.sql`, que acrescenta as entradas
`pedido.aprovado` e `compra.emitida`. O que continua pendente do lado do manual é ele reconhecer que o
evento 18 tem consumidor ligado.

### 2.4 ALTA — o Loggi quebra duas fronteiras que o próprio manual impõe

| Regra do manual | O que o código do Loggi faz hoje |
|---|---|
| `C-PAPEIS:29,127` — "fala com o cliente só pelo Zapp Web V2; sistema que chama a Evolution direto está fora do alvo" | `supabase/functions/evolution-whatsapp/index.ts:70,100,181` chama a Evolution direto; consumido por `src/hooks/integrations/useEvolutionWhatsApp.tsx` e pela tela `src/pages/CotacaoMultiCanal.tsx` |
| `C-PAPEIS:127` + DD-03/DD-36 — "nunca faz: ser cadastro mestre de transportadora" | `public.transportadoras` tem `razao_social`, `cnpj` (com `UNIQUE`), `nome_fantasia`, `contato_comercial`, `email_comercial` — `docs/contexto/supabase/tables/public/transportadoras.md:20,21,23,58`. Há ligação parcial ao Singu (`homologacao_singu_id`, `homologacao_origem`, linhas 44-45), mas o cadastro continua aqui |

A própria DD-36 já registra o aviso: *"a ficha e o plano do Loggi ainda dizem o contrário
(`sistemas/Loggi_Flow_V2.md:58`); se o dono não quis mudar o plano-D34, ele deve dizer agora"*.
**Isso é decisão do dono, não de agente.**

### 2.5 MÉDIA — números do manual desatualizados

| Item | Manual | Medido hoje |
|---|---|---|
| Edge functions | 46 (`sistemas/Loggi_Flow_V2.md:22,165`) | **54** (`ls -d supabase/functions/*/ \| wc -l` = 55, menos `_shared`) |
| Migrations | 303 | **367** no repo; 363 aplicadas |
| Tabelas em `public` | 126 | **159** (45 partições → 111 base) |
| Crons ativos | 35 | **39** (`docs/contexto/supabase/cron.md`) |
| Rotas | "61 caminhos + `*` em `src/App.tsx:150-211`" | `src/App.tsx` tem 154 linhas e **nenhum** `<Route>`; a tabela mudou para `src/lib/rotasComElemento.ts` |
| URL de produção | `loggi-flow-v2.vercel.app`, time `juca1` (`:20`, `A-CATALOGO:1418`) | `loggi-flow-v2-pro.vercel.app`, projeto `loggi-flow-v2-pro`, time `promo-brindes-2027`; o antigo não existe mais (`docs/agentes/deploy.md:7,9`) |
| Bitrix24 | ponte viva, "a desligar" (`:119,199,245,260,264,353`, `A-CATALOGO:1439,1480,1514`, `B-MATRIZ:753`) | **já descomissionada**: nenhuma função `*bitrix*`, nenhuma rota `/bitrix24`, migration `20261215200000_descomissiona_bitrix24.sql` aplicada |
| Rastreio automático | "só Rodonaves por botão, sem cron" (`:265,317,409`) | **3 crons ativos** de rastreio Rodonaves, ids 119-121 (`docs/contexto/supabase/cron.md`) |
| Transportadoras no código | "só Rodonaves e Melhor Envio" (`A-CATALOGO:1512`) | 5 adaptadores: Rodonaves, Lalamove, Melhor Envio, Braspress, Total Express (`supabase/functions/_shared/carrierRegistry.ts`) |
| `freight_webhooks` | "ninguém lê" (`:109,225`) | lida por `supabase/functions/freight-webhook-dispatch/index.ts:78,116` |
| Credenciais de transportadora | "legíveis por qualquer logado" (`:109,423`) | coluna `credentials_cifradas` (bytea) desde `20261215190000_credenciais_transportadora_cifradas.sql` |

### 2.6 MÉDIA — eventos que existem no banco e não estão entre os 47 do manual

`despacho.data_confirmada` e `frete_final.apurado` são publicados pelo Loggi e **não constam** na malha
de 47 (`B-MATRIZ` Parte 7 §3, contagem fechada em `:632-633`). Na entrada, o despachante trata
`pedido.prazo_iniciado%`, que também não é nenhum dos 47; e a ficha do Loggi (`A-CATALOGO:1450`) lista
como entrada `pedido.formalizado`, que o despachante **não** trata.

### 2.7 MÉDIA — "autenticado vê tudo" não vale mais

`A-CATALOGO:1506` e `sistemas/Loggi_Flow_V2.md:302-303` descrevem o recorte como "autenticado vê tudo".
Nas 6 tabelas com RLS ligada e **zero policy** (`app_config`, `evento_destinos`, `evento_inbox`,
`evento_publicacao_falha`, `outbox`, `outbox_entregas`) e na view `evento_fila_saude`, o único grant
é `service_role`: `anon` e `authenticated` não têm SELECT nenhum. Foi o que fez a primeira versão da
tela `/admin/barramento-eventos` não mostrar nada (ficha 12.01, commit `19227a9`).

Isso também viola a regra do próprio manual (`LEIA-PRIMEIRO-AGENTES-IA.md:43`, regras §7):
**"toda tabela nova em `public`: GRANT + RLS + policy na mesma migration"**.

## 3. O backlog do Loggi no manual (`indice-maquina.json`, v1.4)

19 cartões `repo_sigla: LO` — **18 a fazer**, 1 mesclado (RB-092, PR #708). Ondas: 11 na onda 4,
6 na onda 5, 1 na 7, 1 na 8. **17 dos 19 chamam o dono** (`DDL`, `SEG`, `$` ou `DEC-10`).

14 dos 47 eventos tocam o Loggi (3, 9, 18, 19, 20, 26, 27, 28, 29, 30, 33, 34, 46 e o par
`corrida.*`). Dos que o manual marca "A CONSTRUIR", **4 já têm o lado Loggi no banco** (18 parcial,
20, 26, 28).

Nenhum cartão RB cobre o que a PR #1184 fez: ela é cobertura de UI do que já existia no backend,
não item do backlog de replicação.

## 4. O plano de compras/orçamentos no Singu (commit `58dd6f6`)

`anexos/PLANO-COMPRAS-E-ORCAMENTOS-NO-SINGU.md` (16/12/2026) **não toca o Loggi** em nenhuma das 6
etapas — nem no código, nem em tabela, nem em evento. Não há colisão com a PR #1184.

Há uma dependência comum, e ela importa: a etapa 1 fica bloqueada por *"publicar as funções
`eventos-inbox` e `eventos-despachante` (não estão no ar); criar o segredo
`PROMO_EVENTOS_WEBHOOK_SECRETS`"*. O Loggi usa **o mesmo segredo**
(`supabase/functions/eventos-inbox/index.ts:24`, esperado em `scripts/ops/set_missing_secrets.sh:76`).
Se ele não existir no projeto do Loggi, todo o barramento de entrada fica mudo e a tela
`/admin/barramento-eventos` mostra fila vazia para sempre. **NÃO VERIFICADO**: esta sessão não alcança
o painel do Supabase nem a Management API (HTTP 401 `Invalid access token`), então não dá para dizer
se o segredo está setado.

## 5. O que é decisão do dono

1. **Cadastro de transportadora (DD-36 × código do Loggi).** A DD-36 decidiu que o cadastro é do
   Singu e o Loggi guarda só dados de API. O banco do Loggi ainda é cadastro mestre (CNPJ único,
   razão social, contato). Mudar isso é migração de dado em produção.
2. **Evolution direto (regra 3 do `C-PAPEIS`).** O Loggi manda WhatsApp fora do Zapp, pela tela de
   cotação multicanal. Desligar isso muda o fluxo de cotação da Logística.
3. **Corrigir o manual.** As divergências de §2.1 a §2.6 são do manual, não do código. Corrigir é PR
   no `Promo_Ecossistema`, repositório que esta sessão só leu.
4. **Lote Loggi onda 0.** A PR #1184 carrega 4 migrations e passou a ter o marcador exigido por
   DD-122 (`LEIA-PRIMEIRO-AGENTES-IA.md:43`). A lista de lotes da DD-122 **não tem nenhuma PR do
   Loggi**: o manual precisa incluí-la.

## 6. Método e limites

Fonte do lado do banco: `docs/contexto/supabase/` (snapshot de 2026-12-17 01:44 UTC) e leitura direta
do repositório. **Nenhum SQL foi rodado nesta sessão** — a Management API recusou com HTTP 401. Nada
foi alterado no repositório `Promo_Ecossistema`: foi tudo leitura.

Cruzadas até aqui: `sistemas/Loggi_Flow_V2.md`, `capitulos/B-MATRIZ-DE-INTEGRACOES.md`,
`capitulos/C-PAPEIS-E-FRONTEIRAS.md`, `capitulos/A-CATALOGO-DE-SISTEMAS.md` +
`capitulos/02-FONTES-DA-VERDADE.md`, `capitulos/10-DECISOES-E-GLOSSARIO.md` (via `indice-maquina.json`),
`anexos/PLANO-REPLICACAO-BITRIX.md` (via índice) e
`anexos/PLANO-COMPRAS-E-ORCAMENTOS-NO-SINGU.md`.

## Reconferência 2026-12-27 — o que segue verdadeiro e o que já mudou

Remedido neste repositório em 2026-12-27. **Nada nesta ficha foi alterado no `Promo_Ecossistema`**: a
correção do manual continua sendo PR lá, não aqui.

| Item da ficha | Situação em 2026-12-27 | Evidência |
| --- | --- | --- |
| §1 "ilha sem integração" | **Agrávado**: o manual continua errado e a distância cresceu | `grep -ril 'champions\|estoki\|singu\|lalamove' src supabase` → **142 arquivos** (era 128); `grep -ri` → **1079 ocorrências** (era 327) |
| §2.1 malha de eventos | **Segue verdadeiro** | `supabase/functions/eventos-inbox/`, `eventos-despachante/` e as migrations `20261213200000_promo_eventos.sql`, `20261215132000_eventos_vinculo_e_publicacao.sql` em `main` |
| §2.2 cotação para o Gifts | **Segue verdadeiro** | `supabase/functions/freight-quote-for-gifts/index.ts` existe |
| §2.3 evento 18 (coleta autorizada) | **Resolvido**, como a ficha já registrava | `20261217040000_inbox_despacha_coleta_autorizada.sql` e `20261218130000_entrada_entregas_coletas.sql` em `main` |
| §2.5 números do manual | **Pioraram** | Edge functions **56** (manual diz 46); migrations **381** (manual diz 303); tabelas 159 segue igual |
| §2.5 Bitrix24 "a desligar" | **Confirmado descomissionado** — ver bloco abaixo | nenhuma dependência viva restou |
| §2.5 rastreio automático | Segue verdadeiro (3 crons) | `docs/contexto/supabase/cron.md` |

### Bitrix24 — auditoria de dependência viva (2026-12-27)

O goal do dono exige garantir que nada mais dependa do Bitrix24. Medido exaustivamente:

```
grep -ril 'bitrix' src supabase scripts .github docs
```

**Código (`src/` e `supabase/functions/`): 6 arquivos, nenhuma dependência viva.**

| Arquivo | Ocorrências | Natureza |
| --- | --- | --- |
| `src/hooks/system/useParametrosDeNegocio.ts:14-15` | 2 | comentário: explica que `IntegracaoBitrix.tsx` e a edge `bitrix24-integration` **saíram** do repo |
| `src/pages/admin/ParametrosDeNegocio.tsx:124-125` | 2 | mesmo comentário histórico |
| `src/lib/registroDeTelas.ts:11` | 1 | comentário: a rota `/bitrix24` deixou de aparecer na busca |
| `supabase/functions/_shared/promo-tarefas/contrato.test.ts:237,242` | 2 | teste **negativo**: manda `bitrix_deal_id` para provar que campo fora do contrato é reprovado |

O `contratos.gerado.ts` cita Bitrix só na **descrição** de dois eventos do Singu (`contato.criado@1`,
`empresa.criada@1`), explicando que esses eventos não saem para sincronismo do Bitrix. É o Singu que tem
os campos `bitrix_contact_id`/`importacao_bitrix`; o Loggi não consome nada disso.

`supabase/migrations/20261215200000_descomissiona_bitrix24.sql` (aplicada) apaga
`bitrix_sync_logs`, `bitrix_sync_config` e `trigger_bitrix_alert_notification()`.

**Conclusão**: todas as ocorrências restantes são documentação histórica, comentário de código ou
fixture de teste negativo. **Não sobrou nenhuma chamada de API, webhook, secret ou cron do Bitrix24.**
As fichas `02-12`, `02-16`, `05-01` e `05-14` tratam do assunto e estão encerradas.

