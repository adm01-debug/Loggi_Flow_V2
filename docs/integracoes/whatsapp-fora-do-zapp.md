# WhatsApp fora do Zapp Web V2 — inventario e plano de migracao

Levantado em 2026-12-14 (ordem do coordenador no mural) e ampliado em 2026-12-17 com o diagnostico de producao.
Objetivo: toda mensagem aos colaboradores da Promo Brindes deve sair pelo **Zapp Web V2**. Este documento lista
o que ainda envia por fora, prova o que ja foi migrado e explica por que a migracao final esta bloqueada.

## 1. Estado atual: quem envia hoje

| Camada | Ponto de envio | Situacao |
| --- | --- | --- |
| Servidor (unico) | `supabase/functions/whatsapp-notification/index.ts:732` e `:769` | Envia direto na Evolution API (`POST {EVOLUTION_API_URL}/message/sendText/{instancia}`) |
| Administracao | `supabase/functions/evolution-whatsapp/index.ts:100` e `:181` | Envio manual/administrativo e estado da conexao (mesma Evolution) |
| Navegador (link) | `src/pages/RastreamentoPublico.tsx:194,539`, `src/pages/CotacaoMultiCanal.tsx:1158,1793`, `src/components/coletas/PickupDetailsDialog.tsx:258` | Abre `wa.me` no WhatsApp Web — nao passa por servidor |
| Deep link Zapp | `src/lib/zappWeb.ts:14-25` | Ja aponta para o Zapp (inbox com telefone, origem e texto) |

Edges que ja delegam a `whatsapp-notification` (nenhuma fala com a Evolution direto): `ingest-biosync`,
`log-security-event`, `notify-client-status`, `predict-delays`, `rodonaves-api`, `scheduled-reports`,
`accuracy-meta-monitor`, `normalize-freight-response`.

Canal interno com grupos de trabalho (aviso a colaboradores): action `send_internal_alert` de
`whatsapp-notification`, destinos em `WHATSAPP_INTERNO_DESTINO` e `WHATSAPP_INTERNO_GRUPOS` (#1130).

## 2. Bloqueio de producao (2026-12-17)

Teste real contra a funcao publicada, autenticado com a secret key do projeto:

```
POST /functions/v1/whatsapp-notification  { action: "send_custom", ... }
HTTP 502  {"error":"Evolution API retornou 502","details":"The \"PRINCIPAL\" instance does not exist"}
```

Fatos apurados:

1. O Loggi **nao tem** o secret `EVOLUTION_INSTANCE_NAME`; o codigo cai no padrao `"PRINCIPAL"`
   (`whatsapp-notification/index.ts:111`, `evolution-whatsapp/index.ts:25`).
2. A conexao oficial da empresa no Zapp **e** a instancia `PRINCIPAL` (tabela `whatsapp_connections` do Zapp:
   `instance_id = PRINCIPAL`, `status = connected`, ultimo health check 2026-12-14T23:32Z).
3. O `EVOLUTION_API_URL` do Loggi **nao e** o host Evolution que o Zapp usa
   (`https://evolution-go-rxj2.srv1481814.hstgr.cloud` — conferido por hash do secret, sem expor o valor).
   Ou seja: o Loggi aponta para um servidor Evolution onde a instancia `PRINCIPAL` nao existe.

Consequencia de negocio: hoje **nenhuma** mensagem de WhatsApp do Loggi sai — nem ao cliente, nem ao
colaborador, nem aos grupos de trabalho. Nao e efeito do descomissionamento do Bitrix24 nem do canal interno;
o envio ja falhava antes.

## 3. Por que nao basta trocar a URL

O host oficial roda **Evolution GO**, nao a Evolution v2. O GO muda rota e autenticacao: envio e
`POST /send/text` (nao `/message/sendText/{instancia}`) e exige **token da instancia** (`auth: instance`),
que o Loggi nao provisiona nem possui. O Zapp ja tem esse mapeamento (`_shared/evolution-go-routes.ts`) e o
gerencia os tokens (`_shared/evolution-instance-token.ts`). Criar um cliente GO dentro do Loggi duplicaria a
porta de mensageria — proibido pela decisao do coordenador (mural, 2026-12-14 20:20: porta unica).

## 4. Plano

1. Consumir a porta unica do Zapp (`external-send-message`, PR #4017) em vez de falar com a Evolution.
   Contrato: `project` do sistema chamador, `audience` colaborador|grupo, autenticacao por segredo de
   integracao, registro de envio e idempotencia. Nada disso deve ser reimplementado aqui.
2. Enquanto a #4017 nao estiver na `main` do Zapp, `whatsapp-notification` continua sendo o unico ponto de
   envio do Loggi — mas ele so funciona quando o servidor Evolution apontado tiver a instancia configurada.
3. O que **nao** fazer: cliente Evolution GO proprio, envio paralelo por outro provedor, copia do mapa de
   rotas do Zapp.

## 5. Pendencias que dependem do dono

| Pendencia | Efeito |
| --- | --- |
| `WHATSAPP_INTERNO_DESTINO` / `WHATSAPP_INTERNO_GRUPOS` inexistentes | `send_internal_alert` responde 503; alerta fica so em `nexus_tactical_logs` |
| Servidor Evolution do Loggi sem a instancia `PRINCIPAL` | todo envio responde 502 |
| Chave/URL da porta do Zapp para o Loggi | sem ela o Loggi nao consegue consumir `external-send-message` |