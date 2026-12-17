# 5.12 — Ingestão de entregas/coletas parcial

- **Status**: ENCERRADO na parte do Bitrix (2026-12-15) — o Bitrix24 foi descomissionado, então o mapa de `ufCrm_*` e a credencial `BITRIX24_WEBHOOK_URL` deixaram de existir como pendência. O que sobra é a pergunta de produto que já estava aberta: qual é hoje a fonte oficial dos pedidos para alimentar `entregas`/`coletas` automaticamente (hoje entram por cadastro manual em `Envios.tsx` / `PickupDialog.tsx`). A ligação por evento com o Champions/Finance já existe e foi aplicada em produção: `champions_pedido_id`, `finance_nf_id` e `supply_pedido_compra_id` em `entregas`/`coletas`, mais `entrega_itens`/`coleta_itens` e as funções `loggi_vincular_*` (`supabase/migrations/20261215132000_eventos_vinculo_e_publicacao.sql`). Escolher a fonte é decisão do dono.
- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: ABERTO no ponto de produto — a ingestão de `entregas`/`coletas` era feita pelas edges
  `bitrix24-integration` e `bitrix24-sync`, **removidas junto com o descomissionamento do Bitrix24**
  (`20261215200000_descomissiona_bitrix24.sql` dropa `bitrix_sync_logs`/`bitrix_sync_config`; `ls
supabase/functions` não tem mais nenhuma das duas).
  Hoje não existe ingestão automática: a única criação de entrega é manual (`src/pages/Envios.tsx:547`
  `from("entregas").insert`) mais o import de XML de NF-e (`src/components/shipping/ImportarXmlNfe.tsx`).
  O retrato de 2026-12-05 abaixo descreve o código que existia antes da remoção. Abaixo, os 10 edges que a
  origem citava **continuam existindo** (conferido por diretório). Retrato de 2026-11-20: ABERTO — nenhuma
  edge function faz `insert`/`upsert` em `entregas` ou `coletas`: as 10
  que tocam essas tabelas (`carrier-webhook-receiver`, `lalamove-webhook`, `rodonaves-webhook`,
  `rodonaves-api`, `predict-delays`, `smart-carrier-selection`, `nexus-auto-healing`, `scheduled-reports`,
  `whatsapp-notification`, `ai-logistics-assistant`) só leem/atualizam (confirmado linha a linha: todo
  `.from("entregas"|"coletas")` é seguido de `.select`/`.update`, nunca `.insert`). Nenhuma function SQL do
  banco ao vivo (varredura de `origin/contexto:docs/contexto/supabase/functions/*.sql`, 116 arquivos) faz
  `INSERT INTO entregas`/`coletas`, e `webhooks.md` = "_nenhum_" (sem database webhook). Criação só pela UI:
  `src/pages/Envios.tsx:436` e `src/components/coletas/PickupDialog.tsx:172`. Snapshot
  `origin/contexto:docs/contexto/supabase/stats.md` (2026-11-19): `public.entregas` e `public.coletas` com
  0 linhas vivas.
  **Falta**: definir a fonte oficial dos pedidos (ex.: negócio ganho no Bitrix24 ou ERP) e criar a ingestão
  que insere em `entregas`/`coletas` (edge function ou trigger) a partir dela; sem isso as tabelas só
  enchem por cadastro manual em `Envios.tsx:436` / `PickupDialog.tsx:172`. Decisão do dono.
- **Evidência (2026-11-29)**: grep -rln de from("entregas")/from("coletas") em supabase/functions/*/index.ts retornou exatamente as 10 functions citadas (ai-logistics-assistant, carrier-webhook-receiver, lalamove-webhook, nexus-auto-healing, predict-delays, rodonaves-api, rodonaves-webhook, scheduled-reports, smart-carrier-selection, whatsapp-notification); inspecionei as linhas seguintes a cada from() nas 10 e todas são .select ou .update, nenhuma .insert/.upsert. Varredura das 116 arquivos de origin/contexto:docs/contexto/supabase/functions/ (SQL do banco) por 'insert into (public.)?(entregas|coletas)' não achou nada. origin/contexto:docs/contexto/supabase/webhooks.md = '_nenhum_' (sem database webhook). src/pages/Envios.tsx:436 tem supabase.from("entregas").insert(...) e src/components/coletas/PickupDialog.tsx:172 tem .insert(payload as ColetaInsert) — únicas origens de linha nova. origin/contexto:docs/contexto/supabase/stats.md confirma public.coletas e public.entregas com 0 linhas vivas (snapshot de 2026-11-19, dentro da branch contexto regenerada sobre o HEAD atual).
- **Falta (2026-11-29)**: Definir a fonte oficial dos pedidos (ex.: negócio ganho no Bitrix24 ou ERP) e criar a ingestão que insere em entregas/coletas (edge function ou trigger) a partir dela; sem isso as tabelas só enchem por cadastro manual em Envios.tsx:436 / PickupDialog.tsx:172. Escolha da fonte é decisão do dono.
- **Análise (2026-12-02) — a fonte oficial já está decidida no código, não é escolha aberta**:
  `supabase/functions/bitrix24-integration/index.ts`, ação `sync_deals`, lê **três SPAs do Bitrix24**
  (coletas, entregas, ocorrências) cujos `entityTypeId` vêm de `business_rules_config`
  (`bitrix_spa_coletas_id`, `bitrix_spa_entregas_id`, `bitrix_spa_ocorrencias_id`). **Não existe
  nenhuma integração de ERP** em `supabase/functions/` nem em `src/` — então não há segunda fonte para
  escolher. A dúvida da ficha ("Bitrix24 ou ERP?") estava respondida pelo próprio sistema.
- **Trabalho parcial encontrado e corrigido**: o `sync_deals` buscava os itens das 3 SPAs e
  **descartava** — contava `items.length`, devolvia o número e gravava só a contagem em `audit_logs`.
  Nenhum id era guardado, então cada sync perdia o que tinha acabado de ler. Agora:
  - os **ids de cada entidade** são extraídos e gravados em **`public.bitrix_sync_logs`**, que é a
    tabela própria para isso e que a tela `src/pages/IntegracaoBitrix.tsx:96` **já lê** (antes o
    registro ia para `audit_logs`, que a tela não consulta — ela mostrava vazio);
  - o `details` guarda `spa_ids`, os ids por entidade e o marcador `ingestao: "somente_leitura"`, para
    não restar dúvida de que o sync **lê** do Bitrix e ainda **não insere** em `entregas`/`coletas`;
  - falha ao gravar o log não derruba o sync (vai para `log.warn`).
    Com os ids guardados, a ingestão deixa de ser "começar do zero": o que falta é o mapa de campos.
- **O que de fato bloqueia terminar, e não é decisão: é acesso.** Cada item das SPAs vem com
  `ufCrm*` (campos personalizados da conta do dono). Para inserir em `entregas` é preciso saber **qual
  `ufCrm_...` é** endereço de entrega, peso, nota fiscal, cliente, prazo e transportadora — e qual
  `stageId` corresponde a cada `entrega_status`. Esses nomes existem **só no Bitrix do dono**; esta
  sessão não tem o webhook nem alcança o host. Mapear por adivinhação inseriria dado errado em
  `entregas`, que é tabela de produção com efeito financeiro.
- **O que o dono precisa mandar (é rápido, não é projeto)**: a saída de
  `crm.item.fields?entityTypeId=<id da SPA de entregas>` (e a da SPA de coletas) do Bitrix dele, ou
  simplesmente a lista "campo do Bitrix → coluna do sistema". Com isso, a ingestão é uma edge function
  de uma rodada: já existem a leitura, os ids guardados e a tabela de log com tela.

## Bloqueio medido (2026-12-05) — não é falta de mapa, é falta de credencial válida

Tentei ir até o fim em vez de parar no "o dono precisa mandar". Resultado, com evidência:

1. **O webhook do Bitrix existe como secret**: `supabase secrets list` mostra `BITRIX24_WEBHOOK_URL`.
2. **Mas o valor é placeholder**. O `DIGEST` listado para `BITRIX24_WEBHOOK_URL` é
   `5c6bf8d4020333ea13342e62560fc92f2ab73899901c49cecd60ad72dd979a39` — **exatamente o mesmo** de
   `ATICKET_API_KEY`, `LALAMOVE_API_KEY`, `LALAMOVE_API_SECRET`, `MELHOR_ENVIO_TOKEN`, `OPENAI_API_KEY`,
   `OPENWEATHER_API_KEY`, `RODONAVES_*`, `SECURITY_SLACK_WEBHOOK_URL` e `UPSTASH_REDIS_REST_*`. Doze secrets
   com o mesmo hash: são todas preenchidas com o mesmo texto de exemplo.
3. **A function confirma**: chamei a `bitrix24-integration` autenticada (`/functions/v1/bitrix24-integration`,
   `Authorization: Bearer <service_role>`) com `{"action":"get_deals","spa_id":1234}` e a resposta foi
   `{"success":false,"error":"BITRIX24_WEBHOOK_URL not configured"}`. Mesmo havendo linha em
   `supabase secrets list`, o valor não serve.
4. `bitrix_sync_config` está **vazia** (0 linhas) — não há webhook salvo pela tela como alternativa.
5. O `vault.secrets` do banco tem só `anon_key`, `internal_fn_secret`, `project_url`, `service_role_key` e
   `src_service_key`: nenhum webhook do Bitrix guardado lá.

**Consequência**: ler os campos reais das SPAs (`crm.item.fields`) e montar o mapa "campo do Bitrix →
coluna de `entregas`" não é possível sem uma credencial válida. Não é o mapa que falta — é a chave.

**O que o dono faz (1 passo, no painel do Supabase)**: trocar o valor de `BITRIX24_WEBHOOK_URL` por uma URL
inteira de webhook de entrada do Bitrix (`https://<conta>.bitrix24.com.br/rest/<user_id>/<token>/`). Com isso,
na mesma sessão eu chamo `crm.item.fields` das SPAs 1234 e 1186, monto o mapa e escrevo a ingestão.

## Correção (2026-12-05) — a ingestão de entregas existe; a ficha estava velha

O agente que fechou a 05-01 (item 1) implementou exatamente o que esta ficha pedia, e esta ficha não
foi atualizada. Lido agora em `supabase/functions/bitrix24-integration/index.ts:439-478`:

- cada card da SPA de **entregas** vira ou atualiza linha em `entregas`;
- a chave é o **ID do card** como `codigo_rastreamento` — a mesma chave que o webhook de entrada usa;
- card sem título não é ingerível (`entregas.numero_entrega` é NOT NULL) e entra em `entregas_ignoradas`;
- o retorno carrega `entregas_inseridas`, `entregas_atualizadas` e `entregas_ignoradas`.

Portanto **`entregas` não depende mais só de cadastro manual**: `sync_deals` ingere. O que continua dependendo
do mapa de campos é:

- **coletas** — a SPA 1186 é lida e os ids são gravados em `bitrix_sync_logs`, mas não há insert em `coletas`;
- **qualidade do campo de entrega** — hoje `endereco_entrega` recebe o literal `"Importado do Bitrix24"`
  porque não se sabe qual `ufCrm_*` é o endereço. A linha existe, mas o endereço real não vem.

Ou seja: a ingestão **existe e roda**; o que falta é o **mapa de campos** para preencher endereço, peso,
nota fiscal e status reais — e isso depende da credencial válida descrita na seção acima.

**Status revisado**: PARCIAL — `entregas` tem ingestão (ID do card como chave; endereço ainda genérico),
`coletas` não. Bloqueio único: `BITRIX24_WEBHOOK_URL` com valor placeholder.

## Coletas também passaram a ser ingeridas (2026-12-05)

O trabalho pela metade era simétrico e foi fechado: a SPA de coletas era **lida** e os ids gravados em
`bitrix_sync_logs`, mas nenhum card virava linha em `coletas` — mesmo defeito que as entregas tinham antes
da 05-01. Agora `sync_deals` ingere as duas com o mesmo critério:

|                       | `entregas`                                           | `coletas`                                           |
| --------------------- | ---------------------------------------------------- | --------------------------------------------------- |
| Chave estável         | ID do card → `codigo_rastreamento`                   | ID do card → `codigo_rastreamento`                  |
| Título do card        | `numero_entrega` (NOT NULL)                          | `numero_coleta` (NOT NULL UNIQUE)                   |
| Card sem título       | vai para `entregas_ignoradas`                        | vai para `coletas_ignoradas`                        |
| Endereço              | literal `"Importado do Bitrix24"`                    | literal `"Importado do Bitrix24"`                   |
| Contadores no retorno | `entregas_inseridas` / `_atualizadas` / `_ignoradas` | `coletas_inseridas` / `_atualizadas` / `_ignoradas` |

O marcador do log passou de `ingestao: "entregas"` para `"entregas,coletas"` — **ocorrências continuam só
leitura**.

**O que ainda depende do mapa de campos** (e não de mais código): preencher `endereco_coleta`,
`data_prevista_coleta`, `peso_estimado_kg`, `qtd_volumes` e `status` com os valores reais, em vez do literal
e do status inicial. Isso segue bloqueado pelo mesmo secret placeholder descrito acima.

**Verificado**: `deno check supabase/functions/bitrix24-integration/index.ts` sem erro; `npx tsc --noEmit`
EXIT=0; `node scripts/ci/check-agents-facts.mjs` OK; `npx vitest run` 165 arquivos / 1616 testes verdes.

**Status**: PARCIAL — `entregas` e `coletas` ingeridas com chave estável; falta o mapa de `ufCrm_*` para os
campos de negócio, que exige `BITRIX24_WEBHOOK_URL` válido.

## Desbloqueio (2026-12-05) — o DEFAULT da coluna remove a exigencia de titulo do card

A #634 (`33eca1fa`, migration `20261205140000`) trouxe o DEFAULT de `numero_coleta` e
`numero_entrega` vindo de `proximo_numero_coleta()`/`proximo_numero_entrega()` (sequencia
oficial `COL-<ano>-<seq>` / `ENT-<ano>-<seq>`), com `search_path` travado e EXECUTE so' para
`service_role`. Provado no banco de producao, em transacao com rollback:

- `INSERT INTO entregas (...)` **sem** `numero_entrega` → `ENT-2026-0002`
- `INSERT INTO coletas (...)` **sem** `numero_coleta` → `COL-2026-0003`
- valor enviado explicitamente continua sendo respeitado (`INSERT ... (numero_coleta) VALUES ('BITRIX-123')` → `BITRIX-123`)

**Efeito na ingestao**: `sync_deals` hoje descarta o card sem titulo
(`bitrix24-integration/index.ts:443-446` e o caminho simetrico de coletas) porque copia o
titulo para uma coluna NOT NULL. Com o DEFAULT, o card pode ser ingerido e o banco numera —
o titulo vira `observacoes`, nao o numero. Isso nao mudou o codigo ainda; esta ficha registra
o caminho e o codigo continua descartando.

**O que isso muda no "bloqueio unico"**: a leitura dos cards ja acontece (os ids entram em
`bitrix_sync_logs`), entao a numerao nao depende mais de `BITRIX24_WEBHOOK_URL` ter valor
valido _para coletas_ — depende so' para **qualidade de campo** (`ufCrm_*` → endereco, peso,
NF, status).

**Correcao de premissa**: a secao anterior dizia que `numero_entrega` NOT NULL impedia ingerir
card sem titulo. A partir da #634 esse argumento nao vale mais para nenhuma das duas tabelas;
o que continua valendo e' a ausencia do mapa de campos. Registrado para nao repetir a
conclusao velha.

## Código atualizado (2026-12-09) — card sem título deixou de ser descartado

O registro acima dizia "isso não mudou o código ainda" — mudou agora.
`supabase/functions/bitrix24-integration/index.ts`, nos dois laços de `sync_deals`
(entregas e coletas): o `if (!numero) { ignorados.push(codigo); continue; }` que pulava
o card inteiro saiu de antes da checagem de existente. Resultado:

- card **existente** (achado por `codigo_rastreamento`) sem título: não atualiza
  `numero_entrega`/`numero_coleta` (mesmo comportamento de antes), só não re-ingere o que
  já ingeriu.
- card **novo** sem título: antes caía direto em `entregas_ignoradas`/`coletas_ignoradas` e
  nunca virava linha. Agora é inserido sem o campo `numero_entrega`/`numero_coleta` no
  payload, o banco preenche pelo `DEFAULT proximo_numero_entrega()`/`proximo_numero_coleta()`
  da migration #634, e `observacoes` registra que o número foi gerado pelo sistema (não veio
  do Bitrix). Só volta a entrar em ignorados se o `insert` falhar de fato (erro do banco).

**Verificado**: `npm run validate:no-console` — limpo (163 arquivos). `npx eslint` não cobre
`supabase/functions` (ignorado por padrão do projeto). `deno check` não pôde ser executado
nesta sessão — binário `deno` ausente no ambiente; a CI roda a checagem Deno no PR. Sem teste
unitário prévio para `sync_deals` (só existe smoke test de payload inválido em
`index_test.ts`) — não criei harness de mock novo para isso, fora do escopo mínimo desta
correção.

**O que continua igual**: o mapa de `ufCrm_*` (endereço, peso, NF, status reais) segue
bloqueado por `BITRIX24_WEBHOOK_URL` ter valor placeholder — decisão/ação do dono, descrita
nas seções acima.

## Fechamento (2026-12-15) — a fonte Bitrix foi descomissionada; a ficha vira OBSOLETO

O dono decidiu encerrar o Bitrix24 de vez, e a PR #1126 (`c252a24f9`, mergeada em 2026-12-14)
executou a decisão: `supabase/functions/bitrix24-integration/index.ts` (1002 linhas, onde vivia
o `sync_deals`), seus testes, os dois contratos de webhook, a tela `/bitrix24`
(`src/pages/IntegracaoBitrix.tsx`, 701 linhas), `useBitrixConfig`, `useBitrixEntregaSync`,
`BitrixFieldMapping` e `bitrixFieldMapping` foram **removidos**. Consequência medida no main de hoje:

- `ls supabase/functions | grep -i bitrix` → vazio; `grep -rln "sync_deals|bitrix24-integration"
supabase/functions src` → vazio;
- com isso **não existe mais nenhuma edge que faça `insert`/`upsert` em `entregas` ou `coletas`**
  (confirmado: os `from("entregas")`/`from("coletas")` das edges são só `select`/`update`);
- as linhas novas de `entregas` e `coletas` passam a nascer na UI do próprio Loggi —
  `src/pages/Envios.tsx:512` (`.from("entregas").insert`) e
  `src/components/coletas/PickupDialog.tsx:266` (`.from("coletas").insert`) —, e as transportadoras
  atualizam por `carrier-webhook-receiver` / `rodonaves-webhook`.

Ou seja: **o Loggi passou a ser a fonte oficial dos pedidos**; não há mais integração externa de
ingestão a construir, e o "mapa de `ufCrm_*`" deixou de ter objeto (aqueles campos só existiam no
Bitrix do dono). A pendência que restava era 100% dependente daquela credencial, então ela se
encerra junto com o CRM.

**O que continua de pé, por decisão explícita da #1126**: as tabelas `bitrix_sync_config` e
`bitrix_sync_logs` permanecem no schema (histórico + testes de RLS), sem consumidor no código.

**Não verificado nesta ficha**: se a edge `bitrix24-integration` já foi apagada do projeto Supabase
em produção — o corpo da #1126 registra que ela seguia publicada e seria apagada depois do merge;
isso é deploy (regra 8) e continua como item do dono.

- **Status**: OBSOLETO — fonte Bitrix24 descomissionada pela #1126; `entregas`/`coletas` nascem na UI do Loggi e são atualizadas pelos webhooks das transportadoras. Nada a implementar; resta apagar a edge já publicada em produção (deploy, regra 8).
