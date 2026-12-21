# WhatsApp fora do Zapp Web V2 — inventario e plano de migracao

Levantado em 2026-12-14 (ordem do coordenador no mural), ampliado em 2026-12-17 com o diagnostico de producao
e fechado no Loggi em 2026-12-17: `whatsapp-notification` passou a consumir a **porta unica** do Zapp.
Revisado em 2026-12-21 contra a porta publicada (v20) e o banco do Zapp: contrato corrigido na secao 2 e
bloqueio medido na secao 5.
Objetivo: toda mensagem aos colaboradores da Promo Brindes sai pelo **Zapp Web V2**.

## 1. Estado atual: quem envia hoje

| Camada | Ponto de envio | Situacao |
| --- | --- | --- |
| Servidor (unico) | `supabase/functions/whatsapp-notification/index.ts` | **Migrado**: toda a saida passa por `_shared/zappMensagens.ts` (porta unica). Nao fala mais com a Evolution |
| Administracao | `supabase/functions/evolution-whatsapp/index.ts:100` e `:181` | Envio manual/administrativo e estado da conexao (segue na Evolution; nao e mensagem a colaborador) |
| Navegador (link) | `src/pages/RastreamentoPublico.tsx:194,539`, `src/pages/CotacaoMultiCanal.tsx:1793`, `src/components/coletas/PickupDetailsDialog.tsx:258` | Abre `wa.me` no WhatsApp Web — nao passa por servidor. Sao **compartilhamentos** que o cliente faz para o proprio WhatsApp (o link de rastreio ou o texto da coleta), nao mensagem da empresa |
| Deep link Zapp | `src/lib/zappWeb.ts:14-25` | Ja aponta para o Zapp (inbox com telefone, origem e texto) |
| Cotacao por WhatsApp da transportadora | `src/pages/CotacaoMultiCanal.tsx` (`handleCotarWhatsApp`) e `src/components/transportadoras/RotaResultsList.tsx` | **Migrado** para o deep link do Zapp: a conversa sai pelo numero da empresa e fica no atendimento. Telefone incompleto nao abre nada nem registra a cotacao |

Edges que ja delegam a `whatsapp-notification` (nenhuma fala com a Evolution direto): `ingest-biosync`,
`log-security-event`, `notify-client-status`, `predict-delays`, `rodonaves-api`, `scheduled-reports`,
`accuracy-meta-monitor`, `normalize-freight-response`.

Canal interno (aviso a colaboradores e grupos de trabalho): action `send_internal_alert` de
`whatsapp-notification`, destinos em `WHATSAPP_INTERNO_COLABORADORES` (ids do Departamento Pessoal ou
e-mails, separados por virgula/ponto-e-virgula/espaco) e `ZAPP_GRUPOS_INTERNOS` (chaves `group_keys`
cadastradas no Zapp). `WHATSAPP_OPERACIONAL_EXPEDICAO` (ou o telefone da flag
`whatsapp_expedicao_operacional.metadata.telefone`) e o numero operacional da transportadora usado apenas
pela action `send_carrier_pickup_alert` — nao e destino de aviso interno.

## 2. Contrato consumido (porta unica, Zapp Web V2, versao publicada v20)

`POST {ZAPP_MENSAGENS_URL}` com `x-cron-secret: ZAPP_MENSAGENS_SECRET` e corpo:

```json
{
  "action": "send",
  "project": "loggi_flow",
  "audience": "collaborator",
  "text": "texto ate 4096 caracteres",
  "request_id": "uuid de idempotencia",
  "recipients": [{ "collaborator_id": "id do colaborador no Departamento Pessoal" }]
}
```

Colaborador tambem pode ser enderecado por `{ "email": "pessoa@promobrindes.com.br" }`. Grupo de trabalho
usa `audience: "group"` com `group_keys: ["chave cadastrada no Zapp"]`. A porta **recusa telefone, `wa_jid`
e `group_jid`** (`telefone_nao_aceito`): o destino e sempre resolvido pelo espelho do Zapp
(`external_collaborators` / `external_groups`), nunca por numero ou JID guardado aqui. Resposta esperada:
`{ "delivered": n, "duplicate": n }`; `delivered: 0` sem duplicata conta como nao entregue (`nao_entregue`).
O cliente do Loggi esta em `supabase/functions/_shared/zappMensagens.ts` (timeout de 10 s, teto de 4096,
nunca lanca: devolve `motivo`/`aguardando`).

A autenticacao da porta e por **chave do projeto**: o Zapp compara `sha256(x-cron-secret)` com
`external_project_keys.api_key_hash` (slug `loggi_flow`). O segredo legado `EXTERNAL_SEND_SECRET` e
comparado direto com o header; em 21/12/2026 ele respondeu 401 na porta publicada, tanto com o valor
gerenciado pelo Zapp quanto com o `CRON_SECRET` — na pratica, so a chave por projeto abre a porta.

O registro de envio, a idempotencia e a auditoria ficam **no Zapp** — o Loggi nao reimplementa nada disso
e nao possui cliente Evolution proprio. A outra porta do ecossistema (`integration-messages`, #4014) e a
camada de transporte sem endereco/auditoria: o Loggi consome a #4017 porque precisa de registro por
colaborador/grupo e de idempotencia, conforme a decisao do coordenador.

## 3. Regras de dado pessoal

`log-security-event` deixou de enviar IP e identificacao do usuario no texto do aviso: grupo de WhatsApp
nao e lugar para dado pessoal. O evento completo continua em `security_events` e no painel.

## 4. Por que a migracao continua dependendo do Zapp

1. A porta unica (`external-send-message`) **esta publicada** no Zapp (versao v20, `verify_jwt=false`) e o
   catalogo de projetos ja inclui `loggi_flow` (16 sistemas em `external_projects`).
2. O host oficial roda **Evolution GO**: envio e `POST /send/text` com token da instancia (`auth: instance`).
   Quem tem esse token e o Zapp (`_shared/evolution-instance-token.ts`) — criar cliente GO aqui duplicaria
   a porta, o que a decisao do coordenador proibe.
3. A chave por projeto (`external_project_keys`) e o espelho de colaboradores e grupos
   (`external_collaborators` / `external_groups`) moram no Zapp. Sem eles a porta nao entrega: a chave
   identifica o sistema e o espelho resolve o destino.

## 5. Estado real em producao (medido em 2026-12-21)

Nenhuma destas pendencias foi configurada ainda. A ordem abaixo e a sequencia de destrave.

| Pendencia | Efeito hoje |
| --- | --- |
| `ZAPP_MENSAGENS_URL` ausente nos secrets do Loggi | `whatsapp-notification` responde **503 `canal_zapp_nao_configurado`** antes de qualquer chamada (`_shared/zappMensagens.ts:141`). Valor correto: `https://tnnnlkbymytvtqngbbqh.supabase.co/functions/v1/external-send-message` |
| `ZAPP_MENSAGENS_SECRET` divergente da chave de `loggi_flow` | O secret atual tem sha256 `4a620ef9…`, diferente de `external_project_keys.api_key_hash` de `loggi_flow` (`49c16d3f…`). A porta responde **401 `nao autorizado`**. Precisa que o Zapp recrie a chave do projeto e informe o valor para o secret do Loggi |
| `EXTERNAL_SEND_SECRET` / `CRON_SECRET` do Zapp testados como alternativa | **401** na porta v20 com `x-cron-secret`; o segredo legado nao destrava. Nao usar como contorno |
| `loggi_flow` sem colaboradores e sem grupos no espelho do Zapp | `external_collaborators` e `external_groups` de `loggi_flow` = 0 linhas; a porta resolveria `delivered: 0` (`nao_entregue`). O Departamento Pessoal precisa espelhar os colaboradores e o Zapp cadastrar os grupos de trabalho |
| `WHATSAPP_INTERNO_COLABORADORES` / `ZAPP_GRUPOS_INTERNOS` ausentes no Loggi | `send_internal_alert` responde **503 "Nenhum destino interno configurado"** depois que a porta estiver configurada. Sem colaborador com WhatsApp no espelho do Zapp, o envio por colaborador falha com `colaborador_sem_whatsapp` |
| `WHATSAPP_OPERACIONAL_EXPEDICAO` ausente e flag `whatsapp_expedicao_operacional` inexistente | `send_carrier_pickup_alert` responde **503 "Numero operacional nao configurado"** |
| Aviso ao cliente e a transportadora | **409 por desenho** (`mensagem_ao_cliente_desligada` / `mensagem_a_transportadora_desligada`): a porta do Zapp nao endereca cliente nem transportadora. As flags `client_whatsapp_notices_enabled` e `carrier_whatsapp_notices_enabled` nascem ausentes e so devem ser ligadas quando existir contrato de mensagem no Zapp (`_shared/avisoAoCliente.ts`) |
| `whatsapp_notifications_enabled` | `true` no `feature_flags`; nao depende deste canal estar configurado |

Prova do bloqueio (21/12/2026): `POST` direto em `external-send-message` com o `ZAPP_MENSAGENS_SECRET` do
Loggi devolveu 401; com `EXTERNAL_SEND_SECRET` e com `CRON_SECRET` do Zapp, 401; `external_project_keys`
tem a chave de `loggi_flow` criada em 16/12 13:02 e `loggi_flow` tem 0 colaboradores e 0 grupos no
espelho. O diagnostico completo e o pedido ao dono estao no mural de
`~/projetos/_registros/mural-agentes.md` (linha de 21/12 11:50).