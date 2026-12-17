-- O despachante do inbox nunca chamou o consumidor de compra.coleta_autorizada.
--
-- Evidencia: o cabecalho de supabase/migrations/20261215170000_coleta_autorizada_consumidor.sql
-- afirma "loggi_processar_inbox passa a tratar compra.coleta_autorizada", mas a
-- funcao ao vivo (docs/contexto/supabase/functions/public/loggi_processar_inbox__ee4756cf2a34c326.sql,
-- snapshot de 2026-12-17) so tem ramo para nf.autorizada, romaneio.pronto e
-- pedido.prazo_iniciado. A migration criou a funcao e esqueceu o despachante.
--
-- Efeito hoje: todo evento compra.coleta_autorizada cai no "else return false",
-- fica com processado_em nulo em evento_inbox para sempre e nenhuma coleta e
-- planejada. Medido em 2026-12-17: public.loggi_planejar_coleta_autorizada nao
-- tem um unico chamador em src/, supabase/functions/, cron, trigger, view ou
-- outra funcao do banco.
--
-- Correcao: um ramo no despachante. Nada mais muda — a funcao chamada ja existe,
-- ja e idempotente por OC e ja registra falha propria quando o evento vem
-- incompleto.
-- =============================================================================

BEGIN;

-- SECURITY DEFINER justificado: mantido como ja estava na funcao ao vivo — o
-- despachante roda no recebimento do evento (service_role, sem sessao de usuario)
-- e precisa escrever em evento_inbox e nas tabelas de destino, que o usuario comum
-- so escreve por fluxo proprio com RLS. search_path vazio. Esta migration nao muda
-- o nivel de privilegio: so acrescenta/remove um ramo do if.
-- Copia fiel da funcao ao vivo, com um unico ramo novo (compra.coleta_autorizada).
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

COMMIT;
