-- =============================================================================
-- Rollback de 20261215160000_prazo_despacho_e_frete_apurado.
--
-- Desfaz o prazo prometido / despacho confirmado / frete apurado e devolve
-- loggi_processar_inbox e loggi_reprocessar_inbox ao corpo da migration anterior
-- (20261215132000), que nao conhecia pedido.prazo_iniciado. As linhas ja recebidas
-- da malha continuam em evento_inbox (o rollback nao apaga dado); ficam apenas sem
-- processamento, como ficariam antes desta migration.
-- =============================================================================

BEGIN;

DROP TRIGGER IF EXISTS tr_eventos_loggi_despacho ON public.entregas;
DROP TRIGGER IF EXISTS tr_eventos_loggi_frete_final ON public.entregas;
DROP TRIGGER IF EXISTS tr_entregas_frete_estimado_cotacao ON public.cotacoes_frete;

DROP FUNCTION IF EXISTS public.eventos_loggi_despacho_confirmado();
DROP FUNCTION IF EXISTS public.eventos_loggi_frete_final();
DROP FUNCTION IF EXISTS public.loggi_frete_estimado_da_cotacao();
DROP FUNCTION IF EXISTS public.loggi_aplicar_prazo_iniciado(uuid);
DROP FUNCTION IF EXISTS public.loggi_confirmar_despacho(uuid, date, text);
DROP FUNCTION IF EXISTS public.loggi_apurar_frete_final(uuid, numeric, numeric);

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

create or replace function public.loggi_reprocessar_inbox(p_limite int default 500)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid;
  v_total int := 0;
begin
  for v_id in select i.evento_id
                from public.evento_inbox i
               where i.processado_em is null
                 and (i.tipo like 'nf.autorizada%' or i.tipo like 'romaneio.pronto%')
               order by i.recebido_em
               limit greatest(coalesce(p_limite, 500), 1)
  loop
    if public.loggi_processar_inbox(v_id) then
      v_total := v_total + 1;
    end if;
  end loop;
  return v_total;
end;
$$;

DROP INDEX IF EXISTS public.entregas_despacho_limite_idx;
DROP INDEX IF EXISTS public.entregas_champions_pedido_idx;

ALTER TABLE public.entregas DROP CONSTRAINT IF EXISTS entregas_prioridade_prazo_check;

ALTER TABLE public.entregas
  DROP COLUMN IF EXISTS prazo_iniciado_em,
  DROP COLUMN IF EXISTS entrega_prometida_ate,
  DROP COLUMN IF EXISTS despacho_limite_sugerido,
  DROP COLUMN IF EXISTS dias_uteis_prometidos,
  DROP COLUMN IF EXISTS prioridade_prazo,
  DROP COLUMN IF EXISTS despacho_limite,
  DROP COLUMN IF EXISTS despacho_limite_motivo,
  DROP COLUMN IF EXISTS despacho_limite_confirmado_em,
  DROP COLUMN IF EXISTS frete_estimado,
  DROP COLUMN IF EXISTS frete_final_apurado_em;

COMMIT;
