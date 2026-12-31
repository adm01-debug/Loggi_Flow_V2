-- Desfazer da E382: a Logistica volta a despachar sem conferir parcial.
--
-- Transacao unica (E9225): quem roda usa psql -v ON_ERROR_STOP=1 --single-transaction.
-- Recusa quando ja existe autorizacao guardada: apagar a tabela levaria junto a prova
-- de que o Coordenador Comercial autorizou o que ja saiu. Quem quiser voltar de
-- verdade apaga as linhas antes, de proposito.

BEGIN;

DO $guarda$
BEGIN
  IF to_regclass('public.envio_parcial_autorizacoes') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.envio_parcial_autorizacoes) THEN
      RAISE EXCEPTION 'E382: ha autorizacao de envio parcial guardada; nao desfaco com dado dentro';
    END IF;
  END IF;
END
$guarda$;

DROP TRIGGER IF EXISTS tr_entrega_itens_conferir_parcial ON public.entrega_itens;

DROP FUNCTION IF EXISTS public.trg_entrega_itens_conferir_parcial();
DROP FUNCTION IF EXISTS public.loggi_conferir_envio_parcial(uuid);
DROP FUNCTION IF EXISTS public.loggi_autorizado_envio_parcial(text, text);
DROP FUNCTION IF EXISTS public.loggi_cancelar_envio_parcial(uuid);
DROP FUNCTION IF EXISTS public.loggi_guardar_envio_parcial(uuid);

DROP TABLE IF EXISTS public.envio_parcial_autorizacoes;

-- O tratador volta ao que era: sem o aviso de parcial e sem o cancelamento.
CREATE OR REPLACE FUNCTION public.loggi_processar_inbox(p_evento_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tipo    text;
  v_ok      boolean := false;
BEGIN
  SELECT i.tipo INTO v_tipo FROM public.evento_inbox i WHERE i.evento_id = p_evento_id;
  IF v_tipo IS NULL THEN
    RETURN false;
  END IF;

  BEGIN
    IF v_tipo LIKE 'nf.autorizada%' THEN
      v_ok := public.loggi_vincular_nf_autorizada(p_evento_id);
    ELSIF v_tipo LIKE 'romaneio.pronto%' THEN
      v_ok := public.loggi_vincular_romaneio(p_evento_id);
    ELSIF v_tipo LIKE 'pedido.prazo_iniciado%' THEN
      v_ok := public.loggi_aplicar_prazo_iniciado(p_evento_id);
    ELSIF v_tipo LIKE 'pedido.aprovado%' THEN
      v_ok := public.loggi_criar_entrega_do_pedido(p_evento_id);
    ELSIF v_tipo LIKE 'compra.emitida%' THEN
      v_ok := public.loggi_criar_coleta_da_compra(p_evento_id);
    ELSIF v_tipo LIKE 'compra.coleta_autorizada%' THEN
      v_ok := public.loggi_planejar_coleta_autorizada(p_evento_id);
    ELSE
      RETURN false;
    END IF;
  EXCEPTION WHEN others THEN
    PERFORM public.loggi_registrar_falha(v_tipo, p_evento_id::text, 'vinculo_falhou: ' || SQLERRM);
    RETURN false;
  END;

  IF v_ok THEN
    UPDATE public.evento_inbox SET processado_em = now(), motivo = NULL WHERE evento_id = p_evento_id;
    UPDATE public.evento_inbox_erros SET resolvido_em = now()
     WHERE evento_id = p_evento_id AND resolvido_em IS NULL;
  END IF;
  RETURN v_ok;
END;
$$;
REVOKE ALL ON FUNCTION public.loggi_processar_inbox(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.loggi_processar_inbox(uuid) TO service_role;

COMMIT;