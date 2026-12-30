-- E284 / conferencia do coordenador (311230): o valor da corrida nao pode CAIR.
--
-- CAUSA (provada em clone com usuario comum, laudo do coordenador):
--   1) o operador publica a corrida com R$ 1.000 -> ela vai certo para
--      aguardando_aprovacao (teto R$ 150);
--   2) em seguida publica a MESMA corrida dizendo R$ 1 -> como agora o valor
--      cabe no teto, ela SAI, sem ninguem ter aprovado nada.
-- O furo nao e o parametro (a E284 ja tirou o liberador); e a barreira conferir
-- o valor DA CHAMADA e nao a maior quantia ja informada para a corrida. Quem
-- esta na fila de aprovacao nao se publica republicando barato.
--
-- CORRECAO:
--   1) situacao = 'aguardando_aprovacao' NAO republica: recusa e manda pelo
--      caminho da aprovacao (corrida_loggi_aprovar), que confere o papel.
--   2) O valor estimado informado passa a ser GRAVADO na corrida
--      (valor_maximo = greatest(atual, informado)): a barreira e o evento
--      usam sempre a MAIOR quantia ja informada, nunca a ultima.
--
-- A regra de negocio nao muda: acima do teto espera aprovacao; dentro do teto
-- publica. So deixa de existir a saida por barateamento.

begin;

-- ---------------------------------------------------------------------------
-- 1) A publica: fila de aprovacao nao republica e o valor so sobe.
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER justificado: mesmo motivo da versao original (20261229210000).
-- A funcao precisa gravar `corridas_loggi` e ler `corrida_loggi_limite_frete`, e a
-- RLS de `corridas_loggi` nao deixa o operador escrever direto; quem decide se o
-- chamador pode publicar e a checagem de papel dentro do corpo, nao a policy.
-- `set search_path to ''` obriga todo nome a vir qualificado, entao nada aqui pode
-- ser sequestrado por um schema do chamador.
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
  v_informado numeric;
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

  -- Ja esta na fila de aprovacao: publicar de novo NAO pode servir de saida.
  -- Quem libera e corrida_loggi_aprovar, que confere pode_aprovar_corrida.
  if v_corrida.situacao = 'aguardando_aprovacao' then
    raise exception 'aguardando_aprovacao: a corrida % espera a aprovacao e nao publica por chamada direta',
      p_loggi_corrida_id using errcode = '42501';
  end if;

  -- O valor so sobe: guarda o maior ja informado para a corrida. O limite e
  -- lido ANTES desta gravacao: `corrida_loggi_limite_frete` usa
  -- greatest(teto, valor_maximo), entao gravar primeiro subiria o proprio teto
  -- e a barreira passaria a valer contra o valor do atacante.
  v_informado := greatest(coalesce(v_corrida.valor_maximo, 0), coalesce(p_valor_estimado, 0));
  v_limite := public.corrida_loggi_limite_frete(v_corrida.id);

  if coalesce(p_valor_estimado, 0) > coalesce(v_corrida.valor_maximo, 0) then
    update public.corridas_loggi c
       set valor_maximo = v_informado,
           atualizado_registro_em = now()
     where c.id = v_corrida.id;
  end if;

  -- Barreira do dinheiro: o numero conferido e o maior ja informado (teto
  -- vigente, valor declarado e o parametro), nunca o ultimo digitado.
  v_teto := greatest(
    coalesce(v_limite, 0),
    coalesce(v_corrida.valor_declarado, 0),
    v_informado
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

  -- Dentro do teto: publica. Quem libera o dinheiro nao esta aqui.
  return private.corrida_loggi_publicar_liberada(p_loggi_corrida_id, v_informado);
end;
$fn$;

revoke all on function public.corrida_loggi_publicar(uuid, numeric)
  from public, anon;
grant execute on function public.corrida_loggi_publicar(uuid, numeric)
  to authenticated, service_role;

comment on function public.corrida_loggi_publicar(uuid, numeric) is
  'E364/E284: publica corrida.solicitada quando o valor cabe no teto. Acima do teto vai para aguardando_aprovacao e devolve null. Corrida ja na fila de aprovacao nao republica por chamada direta (so a aprovacao libera). O valor estimado so sobe: a barreira usa o maior ja informado (conferencia da #1504).';

commit;