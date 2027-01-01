#!/usr/bin/env bash
# E382: duas remessas do mesmo pedido despachando AO MESMO TEMPO.
#
# Uma passa, a outra recusa com "faltam 20". Sem a trava por pedido
# (pg_advisory_xact_lock) as duas leem "ja saiu = 0" e as duas passam: sai 80
# com 60 autorizados.
#
# Precisa de um Postgres descartavel vazio:
#   pg-descartavel subir --horas 1
#   URL=$(pg-descartavel subir ... | grep -oE 'postgres(ql)?://[^ ]+')
#   bash supabase/tests/e382_concorrencia_duas_sessoes.sh "$URL"
set -euo pipefail
URL=${1:?informe a URL do Postgres descartavel}
AQUI=$(cd "$(dirname "$0")/../.." && pwd)
cd "$AQUI"

psql -X -q "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/e382_estrutura_minima.sql
psql -X -q "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20270101060000_e382_envio_parcial_autorizado.sql
psql -X -q "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20270101070000_e382_despacho_confere_parcial.sql
psql -X -q "$URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20270101080000_e382_freio_quantidade_inteira.sql

# Pedido com 200 no item A, autorizacao de 60 e duas remessas de 40.
psql -X -q "$URL" -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('c0c00000-0000-0000-0000-000000000001', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-conc"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":200}]}'::jsonb),
 ('c0c00000-0000-0000-0000-000000000002', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-conc","champions_decisao_id":"dec-conc"}'::jsonb,
  '{"pedido_numero":"PED-CONC","assunto":"envio_parcial","decisao":"aprovada","tomada_em":"2026-12-30T12:00:00Z",
    "itens":[{"champions_item_id":"item-a","quantidade":60}]}'::jsonb);
SELECT public.loggi_processar_inbox('c0c00000-0000-0000-0000-000000000001');
SELECT public.loggi_processar_inbox('c0c00000-0000-0000-0000-000000000002');
INSERT INTO public.entregas (id, champions_pedido_id) VALUES
 ('c0c00000-0000-0000-0000-00000000e001','ped-conc'),
 ('c0c00000-0000-0000-0000-00000000e002','ped-conc');
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade) VALUES
 ('c0c00000-0000-0000-0000-00000000e001','item-a',40),
 ('c0c00000-0000-0000-0000-00000000e002','item-a',40);
SQL

# Cada sessao: abre transacao, confirma o despacho, dorme 1s (a outra sessao tem
# tempo de ler o estado antigo se nao houver trava) e fecha.
sessao() {
  local remessa=$1 saida=$2
  psql -X -q "$URL" -v ON_ERROR_STOP=1 >"$saida" 2>&1 <<SQL
BEGIN;
SELECT public.loggi_confirmar_despacho('$remessa', current_date);
SELECT pg_sleep(1);
UPDATE public.entregas SET status = 'despachado', data_despacho = now() WHERE id = '$remessa';
COMMIT;
SQL
  local rc=$?
  echo "sessao $remessa terminou com codigo $rc"
  return 0
}

rm -f /tmp/e382-a.txt /tmp/e382-b.txt
sessao c0c00000-0000-0000-0000-00000000e001 /tmp/e382-a.txt &
PA=$!
sessao c0c00000-0000-0000-0000-00000000e002 /tmp/e382-b.txt &
PB=$!
wait $PA || true; wait $PB || true

echo '--- sessao A (remessa 0001)'
cat /tmp/e382-a.txt
echo '--- sessao B (remessa 0002)'
cat /tmp/e382-b.txt

# Prova: exatamente uma despachou, a outra recusou dizendo quanto falta, e o que
# saiu nao passa do autorizado (60).
psql -X -q -A -F'|' "$URL" <<'SQL'
SELECT 'remessas_despachadas', count(*)
  FROM public.entregas
 WHERE champions_pedido_id = 'ped-conc' AND status = 'despachado';
SELECT 'quantidade_que_saiu', coalesce(sum(i.quantidade), 0)
  FROM public.entrega_itens i
  JOIN public.entregas e ON e.id = i.entrega_id
 WHERE e.champions_pedido_id = 'ped-conc' AND e.status = 'despachado';
SELECT 'autorizado', coalesce(sum(quantidade), 0)
  FROM public.envio_parcial_autorizacoes
 WHERE champions_pedido_id = 'ped-conc' AND cancelada_em IS NULL;
SQL

# --- Cenario 2: autorizado 80, duas remessas de 40 ao mesmo tempo: as duas passam
# (a trava serializa, nao bloqueia) e sai exatamente o autorizado.
psql -X -q "$URL" -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO public.evento_inbox (evento_id, tipo, ids, dados) VALUES
 ('c0c00000-0000-0000-0000-000000000011', 'pedido.formalizado@2',
  '{"champions_pedido_id":"ped-conc2"}'::jsonb,
  '{"assunto":"formalizado","itens":[{"champions_item_id":"item-a","quantidade":200}]}'::jsonb),
 ('c0c00000-0000-0000-0000-000000000012', 'pedido.decisao_tomada@1',
  '{"champions_pedido_id":"ped-conc2","champions_decisao_id":"dec-conc2"}'::jsonb,
  '{"pedido_numero":"PED-CONC2","assunto":"envio_parcial","decisao":"aprovada","tomada_em":"2026-12-30T12:00:00Z",
    "itens":[{"champions_item_id":"item-a","quantidade":80}]}'::jsonb);
SELECT public.loggi_processar_inbox('c0c00000-0000-0000-0000-000000000011') \g /dev/null
SELECT public.loggi_processar_inbox('c0c00000-0000-0000-0000-000000000012') \g /dev/null
INSERT INTO public.entregas (id, champions_pedido_id) VALUES
 ('c0c00000-0000-0000-0000-00000000e011','ped-conc2'),
 ('c0c00000-0000-0000-0000-00000000e012','ped-conc2');
INSERT INTO public.entrega_itens (entrega_id, champions_item_id, quantidade) VALUES
 ('c0c00000-0000-0000-0000-00000000e011','item-a',40),
 ('c0c00000-0000-0000-0000-00000000e012','item-a',40);
SQL

rm -f /tmp/e382-c.txt /tmp/e382-d.txt
sessao c0c00000-0000-0000-0000-00000000e011 /tmp/e382-c.txt &
PC=$!
sessao c0c00000-0000-0000-0000-00000000e012 /tmp/e382-d.txt &
PD=$!
wait $PC || true; wait $PD || true

echo '--- sessao C (remessa 0011)'
cat /tmp/e382-c.txt
echo '--- sessao D (remessa 0012)'
cat /tmp/e382-d.txt

psql -X -q -A -F'|' "$URL" <<'SQL'
SELECT 'cenario2_remessas_despachadas', count(*)
  FROM public.entregas
 WHERE champions_pedido_id = 'ped-conc2' AND status = 'despachado';
SELECT 'cenario2_quantidade_que_saiu', coalesce(sum(i.quantidade), 0)
  FROM public.entrega_itens i
  JOIN public.entregas e ON e.id = i.entrega_id
 WHERE e.champions_pedido_id = 'ped-conc2' AND e.status = 'despachado';
SELECT 'cenario2_autorizado', coalesce(sum(quantidade), 0)
  FROM public.envio_parcial_autorizacoes
 WHERE champions_pedido_id = 'ped-conc2' AND cancelada_em IS NULL;
SQL
