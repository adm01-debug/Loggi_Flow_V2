-- `on_user_level_up` so disparava em AFTER UPDATE OF level: a linha nascia no
-- INSERT com rank_id nulo e so ganhava patente quando o usuario subia de
-- nivel. Medido em 2026-12-06: 4 de 7 linhas de user_levels sem rank_id, e a
-- sidebar (src/components/layout/AppSidebar.tsx:269) cai no ramo sem patente.
drop trigger if exists on_user_level_up on public.user_levels;

create trigger on_user_level_up
  after insert or update of level on public.user_levels
  for each row execute function public.update_user_rank();

-- Backfill: preenche a patente das linhas que nasceram sem ela.
update public.user_levels ul
set rank_id = (
  select r.id from public.user_ranks r
  where r.min_level <= ul.level
  order by r.min_level desc
  limit 1
)
where ul.rank_id is null;
