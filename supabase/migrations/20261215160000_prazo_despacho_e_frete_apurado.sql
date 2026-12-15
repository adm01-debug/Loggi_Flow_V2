-- =============================================================================
-- Politica de prazo e de frete ao cliente: o Loggi recebe o prazo prometido e
-- responde com o despacho confirmado e o frete final apurado.
--
-- Por que existe: `pedido.prazo_iniciado` (dono Champions), `despacho.data_confirmada`
-- e `frete_final.apurado` (donos Loggi) estao no kit 0.19.11+ como contratos, mas o
-- Loggi nao tinha nem onde guardar a data prometida nem quem publicasse a resposta -
-- o pedido ficava sem o retorno da logistica e a diferenca de frete (estimado x real)
-- nunca era informada ao Champions.
--
-- 1. Colunas em `entregas`: prazo prometido, despacho sugerido, despacho confirmado e
--    frete estimado do orcamento (o `valor_frete` da entrega e o real do CT-e).
-- 2. Entrada da malha: `pedido.prazo_iniciado` grava as datas na(s) entrega(s) do
--    pedido (casa por champions_pedido_id, vinculo ja gravado por nf.autorizada/romaneio).
-- 3. Saida: gatilho publica `despacho.data_confirmada` quando o despacho_limite e
--    confirmado/ajustado, e `frete_final.apurado` quando o frete real e apurado com o
--    estimado ao lado. Publicacao que falha vira registro em evento_publicacao_falha,
--    nunca derruba o UPDATE do operador.
--
-- Sem chave de negocio nos dois eventos por desenho do contrato ("o fato se repete a
-- cada ajuste"): a chave de `despacho.data_confirmada` e a propria data confirmada e,
-- em `frete_final.apurado`, a versao do frete apurado - reenvio do mesmo fato colapsa.
-- =============================================================================

BEGIN;

-- 1. Prazo prometido e frete estimado ------------------------------------------
ALTER TABLE public.entregas
  ADD COLUMN IF NOT EXISTS prazo_iniciado_em timestamptz,
  ADD COLUMN IF NOT EXISTS entrega_prometida_ate date,
  ADD COLUMN IF NOT EXISTS despacho_limite_sugerido date,
  ADD COLUMN IF NOT EXISTS dias_uteis_prometidos integer,
  ADD COLUMN IF NOT EXISTS prioridade_prazo text,
  ADD COLUMN IF NOT EXISTS despacho_limite date,
  ADD COLUMN IF NOT EXISTS despacho_limite_motivo text,
  ADD COLUMN IF NOT EXISTS despacho_limite_confirmado_em timestamptz,
  ADD COLUMN IF NOT EXISTS frete_estimado numeric(12, 2),
  ADD COLUMN IF NOT EXISTS frete_final_apurado_em timestamptz;

ALTER TABLE public.entregas
  DROP CONSTRAINT IF EXISTS entregas_prioridade_prazo_check;
ALTER TABLE public.entregas
  ADD CONSTRAINT entregas_prioridade_prazo_check
  CHECK (prioridade_prazo IS NULL OR prioridade_prazo IN ('normal', 'prioridade', 'urgente'));

COMMENT ON COLUMN public.entregas.prazo_iniciado_em IS
  'pedido.prazo_iniciado.dados.contagem_iniciada_em: quando a contagem do prazo prometido ao cliente comecou.';
COMMENT ON COLUMN public.entregas.entrega_prometida_ate IS
  'pedido.prazo_iniciado.dados.entrega_prometida_ate: ultimo dia da entrega prometida ao cliente.';
COMMENT ON COLUMN public.entregas.despacho_limite_sugerido IS
  'pedido.prazo_iniciado.dados.despacho_limite_sugerido: ultimo dia de despacho sugerido pelo Champions.';
COMMENT ON COLUMN public.entregas.despacho_limite IS
  'despacho.data_confirmada.dados.despacho_limite: ultimo dia de despacho confirmado pela logistica (o operador confirma ou ajusta o sugerido).';
COMMENT ON COLUMN public.entregas.despacho_limite_motivo IS
  'despacho.data_confirmada.dados.motivo_codigo: codigo do motivo quando o despacho_limite difere do sugerido (nunca texto livre).';
COMMENT ON COLUMN public.entregas.frete_estimado IS
  'frete_final.apurado.dados.frete_estimado: custo de frete estimado no orcamento. valor_frete e o real (CT-e/recotacao com peso real).';

CREATE INDEX IF NOT EXISTS entregas_despacho_limite_idx
  ON public.entregas (despacho_limite)
  WHERE despacho_limite IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS entregas_champions_pedido_idx
  ON public.entregas (champions_pedido_id)
  WHERE champions_pedido_id IS NOT NULL;

-- 2. Entrada: pedido.prazo_iniciado -------------------------------------------
-- SECURITY DEFINER justificado (ADR 0014): as funcoes abaixo sao chamadas por
-- gatilho da malha e por service_role; sem definer o consumidor precisaria de
-- UPDATE direto em entregas/evento_inbox, que e exatamente o que as policies de
-- UPDATE admin-only proibem. Search_path vazio e execute revogado de anon/authenticated
-- nas que nao sao de operador (loggi_confirmar_despacho libera authenticated de
-- proposito: e o botao do operador na fila de despachos).
create or replace function public.loggi_aplicar_prazo_iniciado(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo      text;
  v_pedido    text;
  v_inicio    timestamptz;
  v_prometida date;
  v_sugerido  date;
  v_prior     text;
  v_dias      integer;
  v_alvo      uuid[];
begin
  select i.tipo,
         nullif(btrim(i.ids->>'champions_pedido_id'), ''),
         nullif(btrim(i.dados->>'contagem_iniciada_em'), '')::timestamptz,
         nullif(btrim(i.dados->>'entrega_prometida_ate'), '')::date,
         nullif(btrim(i.dados->>'despacho_limite_sugerido'), '')::date,
         nullif(btrim(i.dados->>'prioridade'), ''),
         nullif(btrim(i.dados->>'dias_uteis_prometidos'), '')::integer
    into v_tipo, v_pedido, v_inicio, v_prometida, v_sugerido, v_prior, v_dias
    from public.evento_inbox i
   where i.evento_id = p_evento_id;

  if v_tipo is null or v_tipo not like 'pedido.prazo_iniciado%' then
    return false;
  end if;

  -- O contrato exige os quatro campos; sem eles nao ha prazo para gravar. O
  -- motivo fica registrado uma vez por evento, e o reprocessador tenta de novo.
  if v_pedido is null or v_prometida is null or v_sugerido is null or v_prior is null then
    perform public.loggi_registrar_falha(
      'pedido.prazo_iniciado',
      p_evento_id::text,
      'evento_incompleto: falta champions_pedido_id/entrega_prometida_ate/despacho_limite_sugerido/prioridade');
    return false;
  end if;

  -- Um pedido pode ter mais de uma remessa: o prazo vale para todas as que ainda
  -- nao foram entregues. Entrega ja entregue nao ganha prazo retroativo.
  select array_agg(e.id)
    into v_alvo
    from public.entregas e
   where e.champions_pedido_id = v_pedido
     and e.deleted_at is null
     and e.status <> 'entregue';

  if v_alvo is null then
    -- Romaneio/NF ainda nao vinculou a entrega: fica sem processado_em e o
    -- reprocessador aplica quando o vinculo chegar.
    perform public.loggi_registrar_falha(
      'pedido.prazo_iniciado',
      'pedido:' || v_pedido,
      'sem_entrega_vinculada');
    return false;
  end if;

  update public.entregas
     set prazo_iniciado_em        = coalesce(v_inicio, now()),
         entrega_prometida_ate    = v_prometida,
         despacho_limite_sugerido = v_sugerido,
         prioridade_prazo         = v_prior,
         dias_uteis_prometidos    = v_dias,
         -- O sugerido vira o confirmado enquanto a logistica nao se manifesta:
         -- assim a fila tem sempre uma data-limite acionavel.
         despacho_limite          = coalesce(despacho_limite, v_sugerido),
         updated_at               = now()
   where id = any (v_alvo);

  return true;
end;
$$;
comment on function public.loggi_aplicar_prazo_iniciado(uuid) is
  'Consome pedido.prazo_iniciado@1: grava prazo_iniciado_em, entrega_prometida_ate, despacho_limite_sugerido, prioridade_prazo e dias_uteis em todas as entregas abertas do pedido (casa por champions_pedido_id). Devolve false (e registra o motivo) sem vinculo ou com evento incompleto.';

-- Despacho de entrada: o mesmo loggi_processar_inbox passa a tratar o prazo.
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
  'Despacha um evento da malha para o vinculo certo (nf.autorizada -> finance_nf_id; romaneio.pronto -> pedido + itens; pedido.prazo_iniciado -> prazo e despacho-limite). Marca processado_em so quando aplicou.';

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
                 and (i.tipo like 'nf.autorizada%'
                   or i.tipo like 'romaneio.pronto%'
                   or i.tipo like 'pedido.prazo_iniciado%')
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
comment on function public.loggi_reprocessar_inbox(int) is
  'Retenta os eventos da malha que ficaram sem processar (romaneio antes da NF, entrega criada depois, prazo antes do vinculo). Devolve quantos aplicou.';

-- 3. Saida: despacho.data_confirmada ------------------------------------------
create or replace function public.eventos_loggi_despacho_confirmado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ajustada boolean;
  v_chave    text;
  v_dados    jsonb;
begin
  -- So o fato: existe data-limite real e a logistica confirmou. O consumo de
  -- pedido.prazo_iniciado copia o sugerido para a fila com confirmado_em nulo, e
  -- isso NAO e um confirmo - publicar ali diria ao Champions que a logistica ja
  -- respondeu quando ninguem olhou a fila.
  if new.despacho_limite is null or new.despacho_limite_confirmado_em is null then
    return new;
  end if;
  -- Regravar a mesma data e o mesmo confirmo (o botao salvar duas vezes) nao e
  -- fato novo; a primeira confirmacao do sugerido publica mesmo sem mudar a data.
  if new.despacho_limite is not distinct from old.despacho_limite
     and new.despacho_limite_confirmado_em is not distinct from old.despacho_limite_confirmado_em then
    return new;
  end if;

  v_ajustada := new.despacho_limite_sugerido is not null
            and new.despacho_limite <> new.despacho_limite_sugerido;

  if new.champions_pedido_id is null then
    perform public.loggi_registrar_falha(
      'despacho.data_confirmada',
      'entrega:' || new.id::text,
      'sem_pedido_do_champions');
    return new;
  end if;

  -- Contrato: motivo_codigo e esperado quando ajustada=true. Sem o codigo o
  -- evento nao sai - publicar sem motivo esconde do Champions a razao do ajuste.
  if v_ajustada and nullif(btrim(coalesce(new.despacho_limite_motivo, '')), '') is null then
    perform public.loggi_registrar_falha(
      'despacho.data_confirmada',
      'entrega:' || new.id::text || ':ajuste_sem_motivo',
      'ajuste_sem_motivo_codigo');
    return new;
  end if;

  -- Sem chave de negocio por contrato, mas o outbox exige uma: a data confirmada
  -- e a identidade do fato (mesma data duas vezes = mesmo confirmo; data nova =
  -- novo ajuste). Evita o laco de reenvio quando a tela regrava o mesmo dia.
  v_chave := 'entrega:' || new.id::text || ':despacho:' || new.despacho_limite::text;

  v_dados := jsonb_build_object(
    'despacho_limite', new.despacho_limite::text,
    'ajustada', v_ajustada,
    'confirmado_em', coalesce(new.despacho_limite_confirmado_em, now())
  ) || case when v_ajustada
            then jsonb_build_object('motivo_codigo', btrim(new.despacho_limite_motivo))
            else '{}'::jsonb end
    || case when new.entrega_prometida_ate is not null
            then jsonb_build_object('entrega_prometida_ate', new.entrega_prometida_ate::text)
            else '{}'::jsonb end;

  begin
    perform public.eventos_publicar(
      'despacho.data_confirmada',
      'loggi_flow',
      jsonb_strip_nulls(v_dados),
      jsonb_strip_nulls(jsonb_build_object(
        'champions_pedido_id', new.champions_pedido_id,
        'loggi_entrega_id', new.id
      )),
      v_chave,
      1
    );
  exception when others then
    perform public.loggi_registrar_falha(
      'despacho.data_confirmada', v_chave, 'publicacao_falhou: ' || sqlerrm);
  end;
  return new;
end;
$$;
comment on function public.eventos_loggi_despacho_confirmado() is
  'Publica despacho.data_confirmada quando entregas.despacho_limite muda para uma data real e a entrega tem champions_pedido_id. ajustada=true quando a data difere do sugerido, e nesse caso exige despacho_limite_motivo (codigo): sem motivo registra a falha e nao publica. Erro da publicacao e registrado, nunca propagado.';

drop trigger if exists tr_eventos_loggi_despacho on public.entregas;
create trigger tr_eventos_loggi_despacho
  after update of despacho_limite, despacho_limite_confirmado_em, despacho_limite_motivo, champions_pedido_id on public.entregas
  for each row execute function public.eventos_loggi_despacho_confirmado();

-- 3.1 Saida: frete_final.apurado ----------------------------------------------
create or replace function public.eventos_loggi_frete_final()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chave text;
  v_dados jsonb;
begin
  if new.valor_frete is null then
    return new;
  end if;
  if new.valor_frete is not distinct from old.valor_frete then
    return new;
  end if;

  if new.champions_pedido_id is null then
    perform public.loggi_registrar_falha(
      'frete_final.apurado',
      'entrega:' || new.id::text,
      'sem_pedido_do_champions');
    return new;
  end if;

  -- Sem o estimado do orcamento nao existe diferenca a informar: o Champions
  -- receberia "real x nada". Registra e espera a cotacao selecionada gravar.
  if new.frete_estimado is null then
    perform public.loggi_registrar_falha(
      'frete_final.apurado',
      'entrega:' || new.id::text,
      'sem_frete_estimado');
    return new;
  end if;

  v_chave := 'entrega:' || new.id::text || ':frete:' || new.valor_frete::text;

  v_dados := jsonb_build_object(
    'frete_estimado', new.frete_estimado,
    'frete_real', new.valor_frete,
    'diferenca', round(new.valor_frete - new.frete_estimado, 2),
    'apurado_em', coalesce(new.frete_final_apurado_em, now())
  ) || case when new.peso_kg is not null
            then jsonb_build_object('peso_real_kg', new.peso_kg) else '{}'::jsonb end
    || case when new.peso_cubado_kg is not null
            then jsonb_build_object('peso_cubado_kg', new.peso_cubado_kg) else '{}'::jsonb end;

  begin
    perform public.eventos_publicar(
      'frete_final.apurado',
      'loggi_flow',
      jsonb_strip_nulls(v_dados),
      jsonb_strip_nulls(jsonb_build_object(
        'champions_pedido_id', new.champions_pedido_id,
        'loggi_entrega_id', new.id,
        'finance_nf_id', new.finance_nf_id
      )),
      v_chave,
      1
    );
  exception when others then
    perform public.loggi_registrar_falha(
      'frete_final.apurado', v_chave, 'publicacao_falhou: ' || sqlerrm);
  end;
  return new;
end;
$$;
comment on function public.eventos_loggi_frete_final() is
  'Publica frete_final.apurado quando o frete real (entregas.valor_frete) passa a existir com frete_estimado ao lado. Diferenca = valor_frete - frete_estimado. Sem pedido do Champions ou sem estimado registra a falha e nao publica.';

drop trigger if exists tr_eventos_loggi_frete_final on public.entregas;
create trigger tr_eventos_loggi_frete_final
  after update of valor_frete, frete_estimado, champions_pedido_id on public.entregas
  for each row execute function public.eventos_loggi_frete_final();

-- 4. Frete estimado a partir da cotacao selecionada ---------------------------
-- A tela de cotacao grava `cotacoes_frete.selecionada`; sem isto o estimado nunca
-- chegava na entrega e o frete_final.apurado sempre morria em sem_frete_estimado.
create or replace function public.loggi_frete_estimado_da_cotacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.selecionada is not true or new.deleted_at is not null then
    return new;
  end if;

  update public.entregas
     set frete_estimado = new.valor,
         updated_at     = now()
   where id = new.entrega_id
     and frete_estimado is distinct from new.valor;

  return new;
end;
$$;
comment on function public.loggi_frete_estimado_da_cotacao() is
  'Grava entregas.frete_estimado com o valor da cotacao marcada como selecionada (custo estimado do orcamento). E o "estimado" de frete_final.apurado.';

drop trigger if exists tr_entregas_frete_estimado_cotacao on public.cotacoes_frete;
create trigger tr_entregas_frete_estimado_cotacao
  after insert or update of selecionada, valor, deleted_at on public.cotacoes_frete
  for each row execute function public.loggi_frete_estimado_da_cotacao();

-- 5. RPCs do operador e do sistema --------------------------------------------
-- Confirma/ajusta o despacho com motivo opcional. A validacao do motivo mora no
-- gatilho de publicacao para a mesma regra valer para qualquer caminho de escrita.
create or replace function public.loggi_confirmar_despacho(
  p_entrega_id uuid,
  p_despacho_limite date,
  p_motivo_codigo text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entrega uuid;
begin
  if p_despacho_limite is null then
    raise exception 'despacho_limite_obrigatorio' using errcode = '22023';
  end if;

  select e.id into v_entrega
    from public.entregas e
   where e.id = p_entrega_id and e.deleted_at is null;
  if v_entrega is null then
    raise exception 'entrega_inexistente: %', p_entrega_id using errcode = '22023';
  end if;

  update public.entregas
     set despacho_limite              = p_despacho_limite,
         despacho_limite_motivo       = nullif(btrim(coalesce(p_motivo_codigo, '')), ''),
         despacho_limite_confirmado_em = now(),
         updated_at                   = now()
   where id = v_entrega;

  return true;
end;
$$;
comment on function public.loggi_confirmar_despacho(uuid, date, text) is
  'Confirma ou ajusta o despacho-limite da entrega (operador). Grava o motivo-codigo quando o ajuste difere do sugerido; o gatilho publica despacho.data_confirmada.';

revoke all on function public.loggi_confirmar_despacho(uuid, date, text) from public, anon;
grant execute on function public.loggi_confirmar_despacho(uuid, date, text) to authenticated, service_role;

-- Recotacao com o peso real do romaneio: grava o estimado (quando o sistema
-- conhece o do orcamento) e o real apurado, deixando o gatilho publicar.
create or replace function public.loggi_apurar_frete_final(
  p_entrega_id uuid,
  p_frete_real numeric,
  p_frete_estimado numeric default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entrega uuid;
begin
  if p_frete_real is null or p_frete_real < 0 then
    raise exception 'frete_real_invalido: %', p_frete_real using errcode = '22023';
  end if;

  select e.id into v_entrega
    from public.entregas e
   where e.id = p_entrega_id and e.deleted_at is null;
  if v_entrega is null then
    raise exception 'entrega_inexistente: %', p_entrega_id using errcode = '22023';
  end if;

  update public.entregas
     set valor_frete              = p_frete_real,
         frete_estimado           = coalesce(p_frete_estimado, frete_estimado),
         frete_final_apurado_em   = now(),
         updated_at               = now()
   where id = v_entrega;

  return true;
end;
$$;
comment on function public.loggi_apurar_frete_final(uuid, numeric, numeric) is
  'Grava o frete real recotado com o peso do romaneio (e, se vier, o estimado do orcamento) e deixa o gatilho publicar frete_final.apurado com estimado x real x diferenca.';

revoke all on function public.loggi_apurar_frete_final(uuid, numeric, numeric) from public;
revoke all on function public.loggi_apurar_frete_final(uuid, numeric, numeric) from anon;
revoke all on function public.loggi_apurar_frete_final(uuid, numeric, numeric) from authenticated;
grant execute on function public.loggi_apurar_frete_final(uuid, numeric, numeric) to service_role;

revoke all on function public.loggi_aplicar_prazo_iniciado(uuid) from public, anon, authenticated;
grant execute on function public.loggi_aplicar_prazo_iniciado(uuid) to service_role;

COMMIT;
