# 5.5 — Integração WhatsApp (A-Ticket/Evolution) parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: PARCIAL — check_status honesto (2026-12-02); notificação automática segue com o dono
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
