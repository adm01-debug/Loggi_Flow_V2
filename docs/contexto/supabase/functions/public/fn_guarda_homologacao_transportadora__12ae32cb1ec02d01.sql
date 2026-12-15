CREATE OR REPLACE FUNCTION public.fn_guarda_homologacao_transportadora()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_usuario_app boolean := current_user IN ('anon', 'authenticated');
BEGIN
  -- Ligar a homologacao: so a rotina de sistema, sempre com referencia ao Singu.
  IF NEW.homologada IS TRUE AND (TG_OP = 'INSERT' OR OLD.homologada IS NOT TRUE) THEN
    IF v_usuario_app THEN
      RAISE EXCEPTION 'Transportadora so e homologada no Singu (checklist e avaliador da Logistica). Ela entra no Loggi como "a validar".'
        USING ERRCODE = '42501';
    END IF;
    IF NEW.homologacao_origem IS DISTINCT FROM 'singu' OR NEW.homologacao_singu_id IS NULL THEN
      RAISE EXCEPTION 'Homologacao sem referencia ao Singu (homologacao_origem = singu e homologacao_singu_id)'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  -- Usuario do app nao escreve a copia de leitura.
  IF v_usuario_app THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.homologacao_origem IS NOT NULL OR NEW.homologacao_singu_id IS NOT NULL
         OR NEW.homologacao_validade IS NOT NULL OR NEW.data_homologacao IS NOT NULL THEN
        RAISE EXCEPTION 'Dados de homologacao vem do Singu e nao sao digitados no Loggi'
          USING ERRCODE = '42501';
      END IF;
    ELSIF NEW.homologacao_origem IS DISTINCT FROM OLD.homologacao_origem
       OR NEW.homologacao_singu_id IS DISTINCT FROM OLD.homologacao_singu_id
       OR NEW.homologacao_validade IS DISTINCT FROM OLD.homologacao_validade
       OR NEW.data_homologacao IS DISTINCT FROM OLD.data_homologacao THEN
      RAISE EXCEPTION 'Dados de homologacao vem do Singu e nao sao digitados no Loggi'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$
