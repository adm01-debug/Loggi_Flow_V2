-- Devolve o EXECUTE de PUBLIC. Reabre a malha de eventos para visitante sem login:
-- so use se algo nao medido depender disso.

GRANT EXECUTE ON FUNCTION public.loggi_processar_inbox(uuid) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.loggi_registrar_falha(text, text, text) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.loggi_reprocessar_inbox(integer) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.loggi_vincular_nf_autorizada(uuid) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.loggi_vincular_romaneio(uuid) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.loggi_entrega_total(uuid, text) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.loggi_frete_estimado_da_cotacao() TO PUBLIC;
