# 5.5 — Integração WhatsApp (A-Ticket/Evolution) parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: PARCIAL — check_status honesto e spec OpenAPI corrigida (2026-12-02); notificação automática segue com o dono
- **Evidência (2026-11-29)**: whatsapp-notification/index.ts:20-50 não tem nenhum requireRole/x-internal-secret; supabase/config.toml não lista `whatsapp-notification` nenhuma vez (grep vazio), então depende do verify_jwt padrão do gateway (estado ao vivo do gateway NÃO VERIFICADO por mim — não tenho acesso de leitura ao painel de Functions). Link fixo: `grep -rn logiflow-nexus supabase/ src/` não retorna nada; a mensagem de send_status_update (linha ~126) realmente não tem URL, mas há um link real funcionando em index.ts:214 (`https://loggi-flow-v2.vercel.app/rastrear?code=...`, de send_delay_alert) — o fix do PR 0f06ccc (#271) troca o domínio quebrado pelo domínio real de produção, não some o link inteiro; isso não contradiz o veredito, só detalha. evolution-whatsapp/index.ts:6,55 tem requireRole (PR #297 2aaab20 existe); validação em PR #358 (32632b0) existe. check_status em evolution-whatsapp/index.ts:202-215: faz `response.json()` e devolve `success:true` sem checar `response.ok` — confirmado literalmente. Hooks mortos: useWhatsAppNotification só reexportado em src/hooks/index.ts:92, useEvolutionWhatsApp em :135; nenhuma tela em src/ importa esses hooks diretamente. Grep de "whatsapp" em origin/contexto docs/contexto/supabase/{triggers,webhooks,functions}.md: zero ocorrências — não há trigger/cron que dispare WhatsApp automaticamente. openapi.yaml:169 e :176-177 confirmados: `/whatsapp-notification` descrito como "Notificação via A-Ticket" e `/evolution-whatsapp` como "Webhook Evolution API WhatsApp" com `security: []`.
- **Falta (2026-11-29)**: 1) Adicionar auth no código de whatsapp-notification (aceitar só service_role/x-internal-secret, igual aos chamadores internos que já usam invokeFunction) — hoje depende só da config padrão do gateway, que é estado ao vivo não verificável por mim sem acesso ao painel; 2) checar `response.ok` no check_status de evolution-whatsapp/index.ts:211 antes de devolver success:true; 3) decisão do dono: notificação automática de status ao cliente final deve existir? Se sim, disparar send_status_update na mudança de status; se não, apagar os hooks mortos useWhatsAppNotification/useEvolutionWhatsApp e corrigir a promessa no INVENTARIO; 4) corrigir openapi.yaml:169 (é Evolution, não A-Ticket) e :176-177 (evolution-whatsapp é saída autenticada com requireRole, não webhook público com security:[]).

## Execução (2026-12-02) — item 2 RESOLVIDO

`evolution-whatsapp/index.ts`, ação `check_status`: a resposta da Evolution era
lida com `response.json()` **sem conferir `response.ok`**, então um 401 ou 500
da API voltava como `{ success: true }` e a tela mostrava a instância conectada.
Agora devolve 502 com `{ success: false, error: "evolution_unavailable", status }`
e registra `log.error`.

No mesmo dia, o item 1 (auth de `whatsapp-notification`) foi resolvido pela
ficha 07-06 (`requireUser`) e a função passou a ter rate limit (ficha 07-09).

**Falta (do dono)**: item 3 — decidir se a notificação de status vai sair
automática por trigger (DDL).

## Execução (2026-12-02) — item 4 RESOLVIDO (spec OpenAPI)

`docs/api/openapi.yaml` descrevia o WhatsApp errado em dois pontos, e os dois foram corrigidos:

- `/whatsapp-notification` dizia "Notificação via A-Ticket". O provedor é a **Evolution API**:
  `supabase/functions/whatsapp-notification/index.ts:74-77` lê `EVOLUTION_API_URL`/`EVOLUTION_API_KEY`
  e a linha 303 chama `${evolutionApiUrl}/message/sendText/${evolutionInstance}`. `grep -niE 'a-?ticket'`
  nesse arquivo não retorna nada. O summary passou a dizer Evolution API e a rota passou a declarar `401`,
  porque `index.ts:37` exige `requireUser` (JWT de usuário ou service_role; a anon key é recusada).
- `/evolution-whatsapp` estava marcada `security: []`, ou seja **endpoint público** na spec. É o contrário:
  `supabase/functions/evolution-whatsapp/index.ts:55` chama `requireRole(req, ["admin","user"])`. O
  `security: []` saiu (a rota volta ao `security` global ApiKey+Bearer) e ganhou `401` e `403`. Também
  deixou de ser chamada de "webhook": ela é gestão/envio de saída, não recebe callback da Evolution.

Verificado com `python3 -c "import yaml;yaml.safe_load(open('docs/api/openapi.yaml'))"` (YAML válido,
35 paths) e `npm run validate:doc-paths`.

### Varredura da spec inteira (mesmo tipo de erro), feita na mesma passada

Comparando os paths de `docs/api/openapi.yaml` com `ls -d supabase/functions/*/`, mais a leitura de cada
função citada, foram achados e corrigidos no mesmo arquivo:

- `/melhor-envio-api` estava `security: []` (público) mas `supabase/functions/melhor-envio-api/index.ts:48`
  exige `requireRole(req, ["admin","user"])` — mesmo erro do `/evolution-whatsapp`. Corrigido.
- `/resend-email` estava `security: []` mas `supabase/functions/resend-email/index.ts:2,21-33` só aceita
  Bearer service_role ou `x-internal-secret`. Corrigido.
- `/ai-logistics-assistant` dizia "Lovable AI"; o código chama o **Google Gemini**
  (`index.ts:95` lê `GOOGLE_API_KEY`, `:236` chama `generativelanguage.googleapis.com`, modelo
  `gemini-3.6-flash`). Corrigido.
- `/ocr-receipt-processor` dizia "OCR de comprovantes (Lovable AI vision)"; não há OCR nenhum —
  `index.ts:55-62` devolve `implemented: false` e grava `ocr_status: 'not_implemented'`. Corrigido.
- `/check-rate-limit` dizia "(Upstash Redis)"; a função usa a tabela `rate_limit_logs` no Postgres
  (`index.ts:35-38`). `grep -rn UPSTASH supabase/functions/` só casa em `_shared/redis.ts`. Corrigido.
- `/carrier-webhook-receiver` continua `security: []`, o que está certo (não usa JWT), mas o summary não
  dizia como autentica: `index.ts:313-320` exige HMAC `x-webhook-signature`/`CARRIER_WEBHOOK_SECRET`.
  Anotado no summary, igual aos outros três webhooks.
- O cabeçalho dizia "todas as 36 Edge Functions". Existem **43** funções
  (`ls -d supabase/functions/*/ | grep -v _shared | wc -l` = 43) e a spec documenta **35**. O texto agora
  diz 35 de 43 e lista as 8 ausentes (accuracy-meta-monitor, accuracy-weekly-digest, db-health-snapshot,
  db-health-weekly-report, db-regression-monitor, predict-delays-scheduled, push-send, secure-store).
  Documentar essas 8 não foi feito aqui — fica como pendência separada da spec.

**Falta (do dono)**: item 3, inalterado — decidir se a notificação de status ao cliente final sai
automática (precisa trigger/DDL em produção, que é decisão do dono) ou se os hooks mortos
`useWhatsAppNotification` (reexportado em `src/hooks/index.ts:92`) e `useEvolutionWhatsApp` (`:135`)
devem ser apagados, já que nenhuma tela em `src/` os importa.
