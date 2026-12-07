-- SECURITY DEFINER justificado: so a policy de leitura admin usa has_role (funcao DEFINER ja existente); nenhuma funcao nova nesta migration.
-- `public.contract_test_logs` recebe o resultado da validacao de contrato de
-- seis edge functions de entrada (`_shared/contract-validator.ts:50`, importado
-- por carrier-webhook-receiver, nexus-webhook-receiver, lalamove-webhook,
-- rodonaves-webhook, ocr-receipt-processor e normalize-freight-response).
--
-- A tabela tinha UMA policy, de INSERT ("Admins insert test logs"), e nenhuma de
-- SELECT: com RLS habilitado, qualquer leitura pelo app devolvia zero linha sem
-- erro. Medido no catalogo ao vivo em 2026-12-07: 1 policy, 1512 linhas, e
-- `grep -rE 'from\(["'"'"'`]contract_test_logs' src` = 0 ocorrencias. Ou seja: a
-- tabela guardava a saude das integracoes e nao havia como ninguem ver.
--
-- Esta policy espelha o padrao do repo (`has_role` SECURITY DEFINER,
-- docs/adr/0014) e e so de leitura, para admin. Nada de UPDATE/DELETE: quem
-- grava e service_role, de dentro das edge functions, que nao passa por RLS.
CREATE POLICY "Contract logs: leitura admin"
  ON public.contract_test_logs FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));
