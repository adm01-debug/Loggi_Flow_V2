-- Reverte 20261206131903: `log_biometric_anomaly()` volta a gravar em
-- `nexus_tactical_logs (module, level, ...)`.
-- Consequencia esperada: como essas colunas NAO existem, o trigger
-- `tr_log_biometric_anomaly` volta a falhar com 42703 e QUALQUER insert em
-- `bio_sync_telemetry` com `heart_rate > 110` ou `severity = 'critical'` volta a
-- ser perdido junto com o alerta de fadiga. Este rollback existe pela convencao
-- do gate; so use se a versao corrigida causar problema pior que esse.

-- SECURITY DEFINER justificado: restaura a definicao anterior, que era
-- SECURITY DEFINER porque o trigger roda no INSERT feito pelo role
-- `authenticated`, sem permissao de INSERT em `nexus_tactical_logs`.
CREATE OR REPLACE FUNCTION public.log_biometric_anomaly()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF NEW.severity = 'critical' OR NEW.heart_rate > 110 THEN
        INSERT INTO public.nexus_tactical_logs (
            module,
            level,
            message,
            target_vehicle
        ) VALUES (
            'BIO_SYNC',
            'crit',
            'ANOMALIA DETECTADA: Batimento cardíaco elevado (' || NEW.heart_rate || ' BPM). Alerta de fadiga nível ' || NEW.fatigue_index,
            NEW.vehicle_id
        );
    END IF;
    RETURN NEW;
END;
$function$;
