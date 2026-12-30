-- Desfaz a 20261230220000_corrida_valor_nao_cai.sql.
--
-- ATENCAO: desfazer reabre o furo de DINHEIRO da #1504 — o operador volta a
-- publicar uma corrida que espera aprovacao dizendo um valor menor e ela sai
-- para a rua sem ninguem aprovar. So rode isto se for restaurar a versao
-- anterior de proposito.

begin;

create or replace function public.corrida_loggi_publicar(
  p_loggi_corrida_id uuid,
  p_valor_estimado numeric default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $fn$
declare
  v_corrida public.corridas_loggi;
  v_teto numeric;
  v_limite numeric;
begin
  select * into v_corrida from public.corridas_loggi c
   where c.loggi_corrida_id = p_loggi_corrida_id
   for update;

  if v_corrida.id is null then
    raise exception 'corrida_nao_encontrada: %', p_loggi_corrida_id using errcode = 'P0002';
  end if;

  if v_corrida.publicada_em is not null then
    return (select o.evento_id from public.outbox o
             where o.tipo = 'corrida.solicitada'
               and o.chave_unica = 'corrida:' || v_corrida.loggi_corrida_id::text || ':solicitada');
  end if;

  if v_corrida.situacao in ('entregue', 'devolvida') then
    raise exception 'corrida_encerrada: % (%)', p_loggi_corrida_id, v_corrida.situacao
      using errcode = '22023';
  end if;

  v_limite := public.corrida_loggi_limite_frete(v_corrida.id);
  v_teto := greatest(
    coalesce(v_limite, 0),
    coalesce(v_corrida.valor_declarado, 0),
    coalesce(p_valor_estimado, 0)
  );

  if v_teto <= 0 then
    raise exception 'valor_obrigatorio: corrida sem valor para conferir o teto'
      using errcode = '22023';
  end if;

  if v_teto > v_limite then
    update public.corridas_loggi c
       set situacao = 'aguardando_aprovacao',
           atualizado_registro_em = now()
     where c.id = v_corrida.id
       and c.situacao not in ('entregue', 'devolvida');
    return null;
  end if;

  return private.corrida_loggi_publicar_liberada(p_loggi_corrida_id, p_valor_estimado);
end;
$fn$;

revoke all on function public.corrida_loggi_publicar(uuid, numeric)
  from public, anon;
grant execute on function public.corrida_loggi_publicar(uuid, numeric)
  to authenticated, service_role;

commit;