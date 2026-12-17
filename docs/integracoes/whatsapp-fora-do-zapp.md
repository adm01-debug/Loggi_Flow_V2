# WhatsApp fora do Zapp Web V2 — inventario e plano de migracao

Levantado em 2026-12-14 (ordem do coordenador no mural), ampliado em 2026-12-17 com o diagnostico de producao
e fechado no Loggi em 2026-12-17: `whatsapp-notification` passou a consumir a **porta unica** do Zapp.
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

Canal interno com grupos de trabalho (aviso a colaboradores): action `send_internal_alert` de
`whatsapp-notification`, destinos em `WHATSAPP_INTERNO_DESTINO` (contato) e `WHATSAPP_INTERNO_GRUPOS`
(grupos). `WHATSAPP_OPERACIONAL_EXPEDICAO` continua valendo como contato.

## 2. Contrato consumido (porta unica, Zapp Web V2)

`POST {ZAPP_MENSAGENS_URL}` com `x-cron-secret: ZAPP_MENSAGENS_SECRET` e corpo:

```json
{
  "action": "send",
  "project": "loggi_flow",
  "audience": "collaborator",
  "text": "texto ate 4096 caracteres",
  "request_id": "uuid de idempotencia",
  "recipients": [{ "phone": "5511988887777" }]
}
```

Grupo de trabalho usa `audience: "group"` com `group_keys: ["chave registrada no Zapp"]` ou
`group_jids: ["120363...@g.us"]`. Envio direto para telefone usa `audience: "collaborator"`.
Resposta esperada: `{ "delivered": n, "duplicate": n }`. O cliente do Loggi esta em
`supabase/functions/_shared/zappMensagens.ts` (timeout de 10 s, teto de 4096, nunca lanca: devolve
`motivo`/`aguardando`).

O registro de envio, a idempotencia e a auditoria ficam **no Zapp** — o Loggi nao reimplementa nada disso
e nao possui cliente Evolution proprio. A outra porta do ecossistema (`integration-messages`, #4014) e a
camada de transporte sem endereco/auditoria: o Loggi consome a #4017 porque precisa de registro por
colaborador/grupo e de idempotencia, conforme a decisao do coordenador.

## 3. Regras de dado pessoal

`log-security-event` deixou de enviar IP e identificacao do usuario no texto do aviso: grupo de WhatsApp
nao e lugar para dado pessoal. O evento completo continua em `security_events` e no painel.

## 4. Por que a migracao final ainda depende do Zapp

1. A porta unica (`external-send-message`, PR #4017) ainda **nao esta na `main`** do Zapp.
2. O allowlist de projetos da porta hoje e `promo_gifts | promo_champions | promo_zapp | promo_supply`;
   a #4027 (empilhada na #4017) leva os 10 slugs do ecossistema para o codigo **e** para os tres `CHECK`
   da migration, incluindo `loggi_flow`. Sem ela a porta responde 400 `project invalido`.
3. O host oficial roda **Evolution GO**: envio e `POST /send/text` com token da instancia (`auth: instance`).
   Quem tem esse token e o Zapp (`_shared/evolution-instance-token.ts`) — criar cliente GO aqui duplicaria
   a porta, o que a decisao do coordenador proibe.

## 5. Pendencias que dependem do dono

| Pendencia | Efeito |
| --- | --- |
| `ZAPP_MENSAGENS_URL` / `ZAPP_MENSAGENS_SECRET` inexistentes no Loggi | `whatsapp-notification` responde **503 `canal_zapp_nao_configurado`** (falha fechada, sem caminho alternativo) |
| `WHATSAPP_INTERNO_DESTINO` / `WHATSAPP_INTERNO_GRUPOS` inexistentes | `send_internal_alert` responde 503; alerta fica so em `nexus_tactical_logs` |
| `loggi_flow` fora do allowlist da porta | 400 `project invalido` mesmo com a porta publicada |
| Grupos de trabalho nao cadastrados no Zapp para `loggi_flow` | `group_keys`/`group_jids` nao resolvem; aviso sai so para o contato |