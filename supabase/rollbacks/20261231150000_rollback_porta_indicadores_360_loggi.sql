-- Desfazer da 20261231150000_porta_indicadores_360_loggi.sql (E324).
--
-- Recusa apagar a chave se a porta ja estiver em uso: chave usada ao menos
-- uma vez e prova de que o Promo 360 ja le este sistema. Apagar a tabela
-- apagaria essa prova e a porta voltaria a nascer sem dono.
-- GUARDA: este arquivo abre transacao propria. O `raise` de recusa so desfaz
-- tudo se houver transacao -- sem ela o psql segue e executa os `drop`
-- abaixo da recusa. Rode com: psql -v ON_ERROR_STOP=1 --single-transaction


BEGIN;
DO $guarda$
DECLARE
  v_usadas int;
BEGIN
  IF to_regclass('public.indicadores_360_chaves') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.indicadores_360_chaves WHERE ultimo_acesso_em IS NOT NULL'
      INTO v_usadas;

    IF v_usadas > 0 THEN
      RAISE EXCEPTION 'a porta indicadores-360 ja foi usada (% chave(s) com acesso registrado); recusei desfazer', v_usadas
        USING ERRCODE = '55000',
              HINT    = 'Revogue a chave (indicadores_360_chave_revogar) se a intencao for so desligar a leitura.';
    END IF;
  END IF;
END
$guarda$;

DROP FUNCTION IF EXISTS public.indicadores_360_loggi(timestamptz);
DROP FUNCTION IF EXISTS public.indicadores_360_loggi_calcular(timestamptz);
DROP FUNCTION IF EXISTS public.indicadores_360_chave_revogar(uuid);
DROP FUNCTION IF EXISTS public.indicadores_360_chave_emitir(text);
DROP VIEW     IF EXISTS public.indicadores_360_chaves_publicas;
DROP TABLE    IF EXISTS public.indicadores_360_chaves;

COMMIT;
