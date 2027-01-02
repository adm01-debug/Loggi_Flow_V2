# Tipos customizados (enums, domains, composites)

| tipo | kind | valores / definição | usado em |
|---|---|---|---|
| public.app_role | enum | admin, user, dev | public.role_permissions.role, public.user_roles.role |
| public.coleta_status | enum | aguardando_liberacao, solicitada, em_transito, chegou_expedicao, conferencia_ok, divergencia, finalizada, cancelada | public.coletas.status, public.coletas_eventos.status_anterior, public.coletas_eventos.status_novo |
| public.coleta_tipo | enum | lalamove, transportadora | public.coletas.tipo_coleta |
| public.cotacao_origem | enum | manual, automatica, multicanal, cron | public.cotacoes_frete.origem |
| public.cotacao_status | enum | simulada, gerada, convertida_coleta, expirada, cancelada | public.cotacoes_frete.status |
| public.entrega_status | enum | aguardando_producao, pronto_despacho, cotacao_frete, nf_emitida, despachado, em_transito, saiu_entrega, entregue, ocorrencia, finalizado, cancelada | public.entregas.status |
| public.fatura_status | enum | recebida, em_conferencia, conciliada, contestada, paga, cancelada | public.faturas_transportadora.status |
| public.frete_interno_status | enum | pendente, em_transito, entregue, atrasado, cancelado | public.fretes_internos.status |
| public.frete_tipo | enum | cif, fob, cortesia | public.entregas.tipo_frete |
| public.notificacao_canal | enum | whatsapp, email, sms, push, interna | public.notificacoes_envio.canal |
| public.notificacao_status | enum | pendente, enviado, entregue, lido, falhou, bloqueado | public.notificacoes_envio.status |
| public.notification_type | enum | info, success, warning, error, achievement | public.notifications.type |
