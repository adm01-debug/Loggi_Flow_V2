-- Rollback de 20261231010000_alcada_financeira_no_servidor.sql (E106 unificado).
-- Devolve as policies exatamente como estavam antes (medido no repo):
--   logistica_reversa = remove as policies que a migracao criou (as originais
--   de 20260512191343 nunca sairam) e nao recria nada aberto.
--
-- Recusa desfazer quando ja existe PROVA de uso: autorizacao de gasto gravada
-- ou o gatilho da devolucao ja disparou. Desfazer com prova apagaria quem
-- autorizou o dinheiro, e essa e a informacao que o E106 existe para guardar.
begin;

do $guarda$
begin
  if to_regclass('public.autorizacoes_gasto') is not null
     and exists (select 1 from public.autorizacoes_gasto) then
    raise exception 'desfazer_recusado: ha autorizacoes_gasto gravadas; o desfazer apagaria a trilha de quem autorizou'
      using errcode = '55000';
  end if;
  -- Trilha vazia nao prova que nada aconteceu: a devolucao pode ter sido
  -- aprovada ou paga antes da alcada existir. Desfazer devolveria ao operador
  -- o poder de aprovar sozinho dinheiro ja em circulacao (laudo do Comex).
  if to_regclass('public.logistica_reversa') is not null
     and exists (
       select 1 from public.logistica_reversa
        where status in ('aprovado', 'pago', 'em_transito', 'recebido')
           or coalesce(valor_estorno, 0) > 0
     ) then
    raise exception 'desfazer_recusado: ha devolucao aprovada, paga ou com valor lancado; desfazer devolveria ao operador o poder de aprovar dinheiro sozinho'
      using errcode = '55000';
  end if;
end;
$guarda$;

drop function if exists public.registrar_autorizacao_gasto(text, uuid, numeric, text, jsonb);

drop trigger if exists trg_autorizacoes_gasto_nao_se_apaga on public.autorizacoes_gasto;
drop function if exists public.autorizacoes_gasto_nao_se_apaga();

drop trigger if exists trg_logistica_reversa_alcada on public.logistica_reversa;
drop function if exists public.logistica_reversa_exige_alcada();

drop view if exists public.freight_webhooks_sem_segredo;

-- freight_webhooks volta a ser so admin (estado da migration 20260628133303).
drop policy if exists "Alcada le webhooks de frete" on public.freight_webhooks;
drop policy if exists "Alcada grava webhooks de frete" on public.freight_webhooks;
drop policy if exists "Servidor acessa webhooks de frete" on public.freight_webhooks;
drop policy if exists "Leitura de webhooks sem segredo" on public.freight_webhooks;
create policy "Admins manage freight_webhooks"
  on public.freight_webhooks for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- logistica_reversa: a migracao NAO removeu as policies originais de
-- 20260512191343 — ela so acrescentou as suas ("Leitura de...", "Abertura de...
-- sem dinheiro", "Atualizacao de...", "Servidor le e grava..."). Logo o
-- desfazer nao recria nada: basta remover o que a migracao criou. Recriar as
-- originais colidiria com as que ja existem.
--
-- As regras "Allow authenticated ..." com true NAO sao recriadas: elas nao
-- existem na producao e abririam a tabela inteira a qualquer usuario logado,
-- que e o oposto do desfazer. Sem o gatilho e sem as regras novas, o acesso
-- volta a ser o das tres originais (auth.uid() IS NOT NULL), que nunca sairam.
drop policy if exists "Leitura de logistica reversa" on public.logistica_reversa;
drop policy if exists "Abertura de logistica reversa sem dinheiro" on public.logistica_reversa;
drop policy if exists "Atualizacao de logistica reversa" on public.logistica_reversa;
drop policy if exists "Servidor le e grava logistica reversa" on public.logistica_reversa;

drop table if exists public.autorizacoes_gasto;

drop function if exists public.eu_tenho_alcada_financeira();
drop function if exists public.tem_alcada_financeira(uuid);

commit;
