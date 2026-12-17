-- Funcoes SECURITY DEFINER da malha de eventos estavam executaveis por `anon`.
--
-- Evidencia: snapshot do banco ao vivo de 2026-12-17
-- (`docs/contexto/supabase/snapshot.json`, campo `execute_api_roles`) e o proprio
-- lint do snapshot (`rpc_anon_executable`, 9 ocorrencias). Oito funcoes `loggi_*`
-- aparecem com `anon, authenticated, service_role`:
--
--   loggi_entrega_total, loggi_frete_estimado_da_cotacao,
--   loggi_planejar_coleta_autorizada, loggi_processar_inbox,
--   loggi_registrar_falha, loggi_reprocessar_inbox,
--   loggi_vincular_nf_autorizada, loggi_vincular_romaneio
--
-- Nenhuma migration do repo concede isso: e o GRANT padrao de `public` que o
-- Postgres aplica a toda funcao nova, e o PostgREST expoe `public` como RPC. Como
-- sao `SECURITY DEFINER`, quem chama roda com os privilegios do dono: um visitante
-- sem login podia disparar o processador do inbox e gravar nas tabelas de destino.
--
-- Risco de quebrar algo: nenhum medido. As duas edge functions que ingerem evento
-- (`eventos-inbox`, `eventos-despachante`) usam `SUPABASE_SERVICE_ROLE_KEY`
-- (`supabase/functions/eventos-inbox/index.ts:19`,
-- `supabase/functions/eventos-despachante/index.ts:17`), e `service_role` continua
-- com EXECUTE. Em `src/` e `supabase/functions/` so `loggi_reprocessar_inbox`
-- aparece, dentro da edge `eventos-admin`, que tambem roda como `service_role`.
--
-- O que NAO muda: `get_public_tracking`, `is_public_tracking_enabled` e
-- `registrar_crash_ui` seguem executaveis por `anon` de proposito — rastreio
-- publico e registro de crash acontecem antes do login.
--
-- `authenticated` tambem sai das seis que despacham ou gravam a malha: nenhuma e
-- chamada com JWT de usuario. `loggi_entrega_total` e
-- `loggi_frete_estimado_da_cotacao` (esta e funcao de trigger, sem argumento)
-- mantem `authenticated`, porque nao da para provar que nenhuma tela futura
-- depende delas e tirar isso nao resolve o risco desta ficha.
-- =============================================================================

-- SECURITY DEFINER justificado: nenhuma funcao e criada nem alterada aqui; esta
-- migration so revoga GRANT. As oito seguem `SECURITY DEFINER` pelo motivo ja
-- registrado nas migrations que as criaram — rodam no recebimento do evento, sem
-- sessao de usuario, e escrevem em tabela que o usuario comum so toca por fluxo
-- proprio com RLS. Revogar EXECUTE de `anon` e `authenticated` reduz quem pode
-- disparar esse privilegio; nao muda o privilegio em si.

BEGIN;

revoke execute on function public.loggi_entrega_total(p_entrega_id uuid, p_pedido_id text) from anon;
revoke execute on function public.loggi_frete_estimado_da_cotacao() from anon;
revoke execute on function public.loggi_planejar_coleta_autorizada(p_evento_id uuid) from anon, authenticated;
revoke execute on function public.loggi_processar_inbox(p_evento_id uuid) from anon, authenticated;
revoke execute on function public.loggi_registrar_falha(p_tipo text, p_chave text, p_motivo text) from anon, authenticated;
revoke execute on function public.loggi_reprocessar_inbox(p_limite integer) from anon, authenticated;
revoke execute on function public.loggi_vincular_nf_autorizada(p_evento_id uuid) from anon, authenticated;
revoke execute on function public.loggi_vincular_romaneio(p_evento_id uuid) from anon, authenticated;

COMMIT;
