-- Etapa 087: guardar o id do cliente na RTE para nao reconferir a cada cotacao.
ALTER TABLE public.clientes
  ADD COLUMN IF NOT EXISTS rte_customer_id bigint;

COMMENT ON COLUMN public.clientes.rte_customer_id IS
  'PersonId do cadastro do cliente na RTE (Rodonaves), conferido por CNPJ/CPF exato.';
