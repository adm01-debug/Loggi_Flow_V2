-- Volta o barramento ao estado anterior a entrada de entregas e coletas.
--
-- Remove os dois ramos novos (pedido.aprovado -> entrega, compra.emitida ->
-- coleta), apaga as quatro funcoes criadas so para eles e restaura
-- loggi_processar_inbox com os ramos que ja existiam (nf.autorizada,
-- romaneio.pronto, pedido.prazo_iniciado, compra.coleta_autorizada).
--
-- Depois disso um pedido.aprovado ou compra.emitida volta a cair no "else
-- return false" e a linha fica sem processado_em; entregas e coletas voltam a
-- nascer so por cadastro manual. Entregas/coletas ja criadas por evento nao sao
-- apagadas. So reverta se o ramo novo causar problema maior que esse silencio.
-- =============================================================================

-- SECURITY DEFINER justificado: mantido como ja estava na funcao ao vivo — o
-- despachante roda no recebimento do evento (service_role, sem sessao de usuario)
-- e precisa escrever em evento_inbox e nas tabelas de destino, que o usuario comum
-- so escreve por fluxo proprio com RLS. search_path vazio. Este rollback nao muda
-- o nivel de privilegio: so remove os dois ramos acrescentados.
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

  -- A entrada da malha nao pode derrubar o recebimento do evento: erro de cast ou
  -- de constraint vira falha registrada e a linha fica para reprocessar.
  begin
    if v_tipo like 'nf.autorizada%' then
      v_ok := public.loggi_vincular_nf_autorizada(p_evento_id);
    elsif v_tipo like 'romaneio.pronto%' then
      v_ok := public.loggi_vincular_romaneio(p_evento_id);
    elsif v_tipo like 'pedido.prazo_iniciado%' then
      v_ok := public.loggi_aplicar_prazo_iniciado(p_evento_id);
    elsif v_tipo like 'compra.coleta_autorizada%' then
      v_ok := public.loggi_planejar_coleta_autorizada(p_evento_id);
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
comment on function public.loggi_processar_inbox(uuid) is
  'Despacha um evento da malha para o consumidor certo: nf.autorizada, romaneio.pronto, pedido.prazo_iniciado e compra.coleta_autorizada. Marca processado_em so quando consumiu.';

revoke execute on function public.loggi_processar_inbox(p_evento_id uuid) from anon, authenticated;

drop function if exists public.loggi_criar_entrega_do_pedido(uuid);
drop function if exists public.loggi_criar_coleta_da_compra(uuid);
drop function if exists public.loggi_cliente_do_evento(text, text, text, text, text, text, text, text, text);
drop function if exists public.loggi_fornecedor_do_evento(text, text, text, text, text, text, text, text, text);

COMMIT;