-- Devolve o EXECUTE de `anon`/`authenticated` as funcoes `loggi_*`, voltando ao
-- grant padrao de `public`. Isso reabre a malha de eventos para visitante sem
-- login — so use se algo que nao foi medido depender disso.
-- =============================================================================

BEGIN;

grant execute on function public.loggi_entrega_total(p_entrega_id uuid, p_pedido_id text) to anon;
grant execute on function public.loggi_frete_estimado_da_cotacao() to anon;
grant execute on function public.loggi_planejar_coleta_autorizada(p_evento_id uuid) to anon, authenticated;
grant execute on function public.loggi_processar_inbox(p_evento_id uuid) to anon, authenticated;
grant execute on function public.loggi_registrar_falha(p_tipo text, p_chave text, p_motivo text) to anon, authenticated;
grant execute on function public.loggi_reprocessar_inbox(p_limite integer) to anon, authenticated;
grant execute on function public.loggi_vincular_nf_autorizada(p_evento_id uuid) to anon, authenticated;
grant execute on function public.loggi_vincular_romaneio(p_evento_id uuid) to anon, authenticated;

COMMIT;
