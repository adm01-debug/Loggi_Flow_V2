# 6.7 — Preferências de notificação

- **Origem**: seção 6 (AUTOMAÇÃO) da auditoria 2026-11-20.
- **Detalhe**: Configuração central.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO na exibição (2026-12-02); triggers do banco = DDL do dono
- **Evidência (2026-11-29)**: src/hooks/notifications/useNotificationPreferences.tsx (lido linhas 140-195): shouldShowNotification (150), shouldShowBrowserNotification (171) e shouldSendEmailNotification (180) existem e são retornadas pelo hook, mas grep em todo src e supabase/functions não acha nenhum chamador fora do próprio arquivo. No snapshot ao vivo (origin/contexto), os 6 triggers notify_coleta_atrasada, notify_conquista_desbloqueada, notify_entrega_atrasada, notify_entrega_concluida, notify_frete_interno_concluido e notify_ocorrencia_registrada (lidos por completo) não citam 'user_notification_preferences' em nenhuma linha. Os únicos dois leitores reais da tabela são supabase/functions/predict-delays/index.ts:327-332 (filtra por notifications_whatsapp + notifications_sla) e supabase/functions/normalize-freight-response/index.ts:173-176 (filtra por notifications_whatsapp). Os PRs posteriores que tocaram Configuracoes.tsx (#264 'conecta aba security', #256 'liga botões sem handler') não tocam a lógica de filtro de preferências — são sobre MFA/sessão e handlers de botão desconexos.
- **Falta (2026-11-29)**: Igual à ficha: fazer os 6 triggers notify_* (DDL em produção, decisão do dono) ou o front chamarem os 3 filtros no ponto de exibição/envio, ou remover os filtros mortos e avisar na UI que as opções só valem para SLA e WhatsApp.
- **Resolução (2026-12-02)**: a terceira saída da ficha, mas **melhor que ela** — em vez de só avisar que
  as opções não valem, os filtros passaram a valer no ponto de exibição.
  `useNotificationPreferences` já devolvia `shouldShowNotification`, `shouldShowBrowserNotification` e
  `shouldSendEmailNotification`, e **nenhum dos três tinha chamador**: desligar uma categoria em
  Configurações → Notificações não mudava nada na tela. Agora `UserNotificationCenter` filtra a lista
  **e a contagem do sino** por `shouldShowNotification`, então a escolha do usuário tem efeito
  imediato no que ele vê.
- **Falta (do dono)**: os 6 triggers `notify_*` do banco continuam **gravando** a notificação sem
  consultar `user_notification_preferences` — ou seja, a linha é criada e o front deixa de exibir. Para
  não gerar a notificação na origem (e não mandar e-mail), os triggers precisam ler a tabela, que é DDL
  em produção.

## Reconfirmação (2026-12-10) — achado da auditoria 2026-12-05 confirmado no banco ao vivo, decisão do dono

Re-verificado via `pg_get_functiondef` (MCP, somente leitura) das 6 funções `notify_*`
(`notify_coleta_atrasada`, `notify_entrega_atrasada`, `notify_entrega_concluida`,
`notify_frete_interno_concluido`, `notify_ocorrencia_registrada`, `notify_conquista_desbloqueada`):
nenhuma referencia `user_notification_preferences`; todas fazem `INSERT INTO notifications SELECT ...
FROM user_roles` sem filtro. Confirmado ainda ativas via `db_list_triggers`. Não existe envio de e-mail
real nesse caminho hoje (nenhuma chama `resend-email`) — "e-mail gerado mesmo desligado" da frase da
auditoria não corresponde a um envio real, só a exibição no sino é filtrada no cliente.

**Decisão do dono (é DDL em produção)**: trocar o `INSERT ... FROM user_roles` por um `JOIN
user_notification_preferences` (ou `LEFT JOIN` + `COALESCE(..., true)`) nas 6 funções, mapeando cada
trigger para a coluna de preferência já usada no front (`useNotificationPreferences.tsx:31-44`). Também
decidir a categoria de `notify_frete_interno_concluido` (não tem coluna própria hoje) e se a condição
deve respeitar `notifications_push` como portão mestre. Efeito: notificações hoje sempre gravadas
deixariam de ser gravadas para quem desligou a categoria — impacta qualquer relatório que dependa de
`notifications` conter todo evento.
