-- Volta loggi_processar_inbox ao estado sem o ramo compra.coleta_autorizada.
-- Depois disso o evento volta a cair no "else return false" e a coleta deixa de
-- ser planejada — so use se o ramo novo causar problema maior que o silencio.
-- =============================================================================

-- SECURITY DEFINER justificado: mantido como ja estava na funcao ao vivo — o
-- despachante roda no recebimento do evento (service_role, sem sessao de usuario)
-- e precisa escrever em evento_inbox e nas tabelas de destino, que o usuario comum
-- so escreve por fluxo proprio com RLS. search_path vazio. Esta migration nao muda
-- o nivel de privilegio: so acrescenta/remove um ramo do if.
BEGIN;

create or replace function public.loggi_processar_inbox(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo    text;
  v_ok      boolean := false;
begin
  select i.tipo into v_tipo from public.evento_inbox i where i.evento_id = p_evento_id;
  if v_tipo is null then
    return false;
  end if;

  begin
    if v_tipo like 'nf.autorizada%' then
      v_ok := public.loggi_vincular_nf_autorizada(p_evento_id);
    elsif v_tipo like 'romaneio.pronto%' then
      v_ok := public.loggi_vincular_romaneio(p_evento_id);
    elsif v_tipo like 'pedido.prazo_iniciado%' then
      v_ok := public.loggi_aplicar_prazo_iniciado(p_evento_id);
    else
      return false;
    end if;
  exception when others then
    perform public.loggi_registrar_falha(v_tipo, p_evento_id::text, 'vinculo_falhou: ' || sqlerrm);
    return false;
  end;

  if v_ok then
    update public.evento_inbox set processado_em = now() where evento_id = p_evento_id;
  end if;
  return v_ok;
end;
$$;

COMMIT;
