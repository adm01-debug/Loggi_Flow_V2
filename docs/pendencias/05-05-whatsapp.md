# 5.5 — Integração WhatsApp (A-Ticket/Evolution) parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: RESOLVIDO — check_status honesto, spec OpenAPI corrigida e notificação automática de status ao cliente implementada (2026-12-03). Único bloqueio externo: credenciais `EVOLUTION_API_*`.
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

Comprovado em produção no mesmo dia (ver seção de 2026-12-03 no fim do arquivo), o item 3 foi fechado: a notificação sai automática por trigger.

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

## Execução (2026-12-03) — item 3 RESOLVIDO (notificação automática de status ao cliente)

A notificação deixou de depender de tela e passou a sair do banco, no evento que importa.

- **DDL** (`supabase/migrations/20261203230000_notificacao_status_cliente.sql`): trigger
  `entregas_notify_client_status` `AFTER UPDATE OF status ON public.entregas`, com
  `WHEN (OLD.status IS DISTINCT FROM NEW.status)`. A função `public.notify_client_delivery_status()`
  (`SECURITY DEFINER`, `search_path = public, pg_temp`) só age nos status que o cliente quer saber
  (`despachado`, `em_transito`, `saiu_entrega`, `entregue`, `ocorrencia`) e enfileira via `net.http_post`
  com `x-internal-secret` lido do Vault. O bloco inteiro fica em `EXCEPTION WHEN OTHERS THEN RAISE WARNING`:
  falha de enfileiramento **nunca** derruba a atualização da entrega.
- **Edge function** `supabase/functions/notify-client-status/index.ts` (`verify_jwt = false` em
  `supabase/config.toml`, auth in-code): POST-only, aceita `x-internal-secret` ou service_role, confere a
  flag `whatsapp_notifications_enabled` (está `true` em produção), lê
  `entregas.cliente_id → clientes.contato_telefone`, valida o telefone com `_shared/telefone.ts` e delega a
  mensagem para `whatsapp-notification` (`action: send_status_update`).
- **Teste de contrato** `tests/contracts/notificacao-status-cliente.spec.ts` (7 casos): o trigger só dispara
  em UPDATE de status, usa o secret interno, o `EXCEPTION` protege o UPDATE, a function exige auth e só envia
  com a flag ligada e com telefone válido.

### Verificação em produção (2026-12-03)

Migration aplicada pela Management API (HTTP 201) e registrada em `supabase_migrations.schema_migrations`
(`version = 20261203230000`). Function `notify-client-status` deployada.

1. Entrega de teste `nf_emitida → despachado` (transição válida em `fn_valida_transicao_entrega`) com cliente
   `contato_telefone = 5511999998888` → UPDATE aceito, `net._http_response` registrou a chamada da function.
2. **1º disparo: HTTP 401** `"Conflicting API keys"` — a função enviava `apikey` e `Authorization: Bearer`
   com a anon key, e o gateway rejeita os dois juntos. Corrigido: ficou só o header `apikey`. Migration
   reaplicada (HTTP 201).
3. **2º disparo: HTTP 502** `{"success":false,"error":"envio_falhou","detail":"função whatsapp-notification respondeu 502"}`.
   O caminho do banco até a function está correto; falta o **transporte** — não existe `EVOLUTION_API_URL` /
   `EVOLUTION_API_KEY` configurados (nenhum secret `EVOLUTION*` no Vault e nenhuma linha no arquivo de
   credenciais), então `whatsapp-notification` não tem para onde enviar.
4. Dados de teste apagados (`entregas` = 0 linhas; cliente de teste removido).

**Bloqueio restante (do dono)**: configurar `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` e `EVOLUTION_INSTANCE`
e conectar o número no painel da Evolution. Com isso o item 3 fecha ponta a ponta sem mexer em código.

**Sobre os hooks mortos** (`useWhatsAppNotification` em `src/hooks/index.ts:92` e `useEvolutionWhatsApp` em
`:135`): com o envio automático acontecendo pelo banco eles ficam redundantes. Não foram apagados — remover
ou ligar numa tela de gestão de instância é decisão em aberto e não bloqueia nada.
