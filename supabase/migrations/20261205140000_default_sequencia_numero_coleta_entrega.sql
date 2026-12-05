-- Numeração oficial de coletas e entregas vinda do banco, não do cliente.
--
-- Causa: `coletas` e `entregas` têm os triggers `generate_coleta_numero` e
-- `generate_entrega_numero`, mas eles só disparam com `NEW.numero_* IS NULL`.
-- Como as colunas são NOT NULL e sem default, o Postgres recusa o INSERT sem
-- o campo, e o front acabava inventando o número no cliente
-- (`COL-<aleatorio 0-99999>` em PickupDialog, `ENT-<timestamp>` em Envios).
-- Isso furava a sequência oficial `COL-<ano>-<seq>` / `ENT-<ano>-<seq>` e podia
-- colidir com o UNIQUE da coluna.
--
-- Correção: a coluna passa a ter default vindo da própria sequência, então o
-- INSERT sem o campo funciona e o valor sai no padrão oficial. Um valor
-- enviado explicitamente continua sendo respeitado (ex.: ingestão do Bitrix,
-- que usa o id do card como chave estável).

CREATE OR REPLACE FUNCTION public.proximo_numero_coleta()
RETURNS TEXT
LANGUAGE sql
VOLATILE
SET search_path = public
AS $$
  SELECT 'COL-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('public.coleta_seq')::TEXT, 4, '0');
$$;

CREATE OR REPLACE FUNCTION public.proximo_numero_entrega()
RETURNS TEXT
LANGUAGE sql
VOLATILE
SET search_path = public
AS $$
  SELECT 'ENT-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('public.entrega_seq')::TEXT, 4, '0');
$$;

ALTER TABLE public.coletas  ALTER COLUMN numero_coleta  SET DEFAULT public.proximo_numero_coleta();
ALTER TABLE public.entregas ALTER COLUMN numero_entrega SET DEFAULT public.proximo_numero_entrega();

-- As funções são chamadas só pelo default das colunas, nunca pela API.
REVOKE ALL ON FUNCTION public.proximo_numero_coleta()  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.proximo_numero_entrega() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.proximo_numero_coleta()  TO service_role;
GRANT EXECUTE ON FUNCTION public.proximo_numero_entrega() TO service_role;
