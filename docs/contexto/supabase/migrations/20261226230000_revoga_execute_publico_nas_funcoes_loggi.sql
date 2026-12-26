-- As funcoes internas da malha de eventos seguiam chamaveis por qualquer visitante.
-- SECURITY DEFINER justificado: nada e criado nem alterado aqui; so se restringe quem executa.
REVOKE EXECUTE ON FUNCTION public.loggi_processar_inbox(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.loggi_registrar_falha(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.loggi_reprocessar_inbox(integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.loggi_vincular_nf_autorizada(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.loggi_vincular_romaneio(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.loggi_entrega_total(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.loggi_frete_estimado_da_cotacao() FROM PUBLIC, anon;

DO $$
DECLARE
  v_abertas text;
BEGIN
  SELECT string_agg(p.proname, ', ') INTO v_abertas
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname LIKE 'loggi\_%'
     AND has_function_privilege('anon', p.oid, 'execute');
  IF v_abertas IS NOT NULL THEN
    RAISE EXCEPTION 'anon ainda executa: %', v_abertas;
  END IF;
END;
$$;
