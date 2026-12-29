# 05-12 — Ingestão de entregas e coletas (fonte oficial dos pedidos)

**Status**: PARCIAL — entrada pelo barramento implementada; falta a decisão de
produto de quem é a fonte oficial.

## Estado real (2026-12-18)

### O que foi fechado agora

Até 2026-12-18, `entregas` e `coletas` nasciam **só** por cadastro manual
(`src/pages/Envios.tsx:547` e o diálogo de coleta) ou pelo import de XML
(`ImportarXmlNfe.tsx`). As `bitrix24-integration`/`bitrix24-sync` que faziam a
ingestão antiga foram removidas com o descomissionamento do Bitrix24
(`supabase/migrations/20261215200000_descomissiona_bitrix24.sql` dropa
`bitrix_sync_logs` e `bitrix_sync_config`), e nada as substituiu.

A migration `20261218130000_entrada_entregas_coletas.sql` acrescenta dois ramos
de **entrada** ao despachante `loggi_processar_inbox`:

| Evento | Consumidor | Efeito |
| --- | --- | --- |
| `pedido.aprovado` | `loggi_criar_entrega_do_pedido` | cria a entrega com `champions_pedido_id`, cliente achado/criado por CNPJ e destino; evento repetido só completa campo vazio |
| `compra.emitida` (v1 e v2) | `loggi_criar_coleta_da_compra` | cria a coleta com `supply_pedido_compra_id` e fornecedor achado/criado por CNPJ |
| `nf.autorizada`, `romaneio.pronto` | já existiam | gravam `finance_nf_id`, `champions_pedido_id` e itens/peso |
| `compra.coleta_autorizada` | `loggi_planejar_coleta_autorizada` (já existia) | planeja a coleta autorizada |

Regras que a migration garante: idempotência por chave natural
(`champions_pedido_id` + remessa; `supply_pedido_compra_id`), nada de status de
saída inventado (entrega nasce `aguardando_producao`, coleta
`aguardando_liberacao`, igual ao cadastro manual) e, quando o evento chega sem
destino, o motivo fica em `evento_publicacao_falha` com a linha **sem**
`processado_em`, para `loggi_reprocessar_inbox()` tentar de novo.

### O que continua aberto (é decisão de produto)

1. **Quem é a fonte oficial.** O Champions pode emitir `pedido.aprovado` (dono
   dele) ou a operação continua digitando em `Envios.tsx`. Enquanto não houver
   emissor, o ramo existe e fica ocioso — sem regressão, mas sem dado novo.
2. **Fornecedor da coleta por evento.** `compra.emitida` é do Supply; o Loggi
   consome. Se o Supply preferir continuar chamando a RPC
   `loggi_vincular_coleta`, o ramo de `compra.emitida` só cria a coleta que ainda
   não existe.
3. **Campos que o evento ainda não traz** e hoje ficam nulos: `peso_cubado_kg`,
   dimensões, `tipo_frete`, `prioridade_prazo`. Entram quando o payload real do
   emissor for combinado (`pedido.aprovado` não está em
   `_shared/promo-tarefas/contratos.gerado.ts`, porque o dono é outro sistema).

## Atualização (2026-12-29) — a cubagem foi ligada; o resto depende do emissor

Medido nesta data: `tipo_frete` e `prioridade_prazo` **não estavam órfãos**. O
`tipo_frete` tem DEFAULT `'cif'` na tabela desde a criação e o cadastro manual
já o escolhe na tela; `prioridade_prazo` é gravado por `loggi_aplicar_prazo_iniciado`
(`20261215160000`), que consome `pedido.prazo_iniciado@1`. Nada a fazer nesses dois.

`dimensoes` e `peso_cubado_kg` eram outro caso: as colunas nasceram em
`20261207210000` (etapa 013), cujo comentário manda a aplicação calcular a
cubagem (etapa 046), e **nenhum caminho gravava as duas** — nem o evento, nem o
cadastro manual. Efeito: `pesoCobrado()` (`src/lib/custosFrete.ts`) caía sempre no
peso real, e caixa grande e leve custava como caixa pequena.

Fechado na PR da branch `claude/fix-cubagem-entrega-291229-1830`:

- `pesoCubadoDaEmbalagem()` e `FATOR_CUBAGEM_RODOVIARIO = 300` em
  `src/lib/custosFrete.ts`, com teste;
- campos de peso, volumes, comprimento, largura, altura e NF no cadastro de
  `src/pages/Envios.tsx`, gravando `dimensoes` e `peso_cubado_kg`;
- migration `20261229180000_cubagem_entrega_do_evento.sql`: o consumidor de
  `pedido.aprovado` passa a ler `comprimento_cm`/`largura_cm`/`altura_cm` e
  gravar as duas colunas, com `coalesce` no caminho de evento repetido (nunca
  sobrescreve o que a operação corrigiu na mão). Rollback correspondente.

**O que continua aberto**: o item 1 (fonte oficial) e o item 2 (fornecedor da
coleta) seguem sendo acordo entre sistemas, não código deste repositório. E o
payload de `pedido.aprovado` só traz as medidas se o Champions passar a
mandá-las — a função agora as consome, mas quem as preenche é o emissor.

## Histórico (mantido para rastreio)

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
