CREATE OR REPLACE FUNCTION public.log_biometric_anomaly()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF NEW.severity = 'critical' OR NEW.heart_rate > 110 THEN
        INSERT INTO public.nexus_tactical_logs (
            type,
            message,
            target_vehicle,
            vehicle_id,
            alert_metadata
        ) VALUES (
            'crit',
            'ANOMALIA DETECTADA: Batimento cardíaco elevado (' || NEW.heart_rate || ' BPM). Alerta de fadiga nível ' || NEW.fatigue_index,
            NEW.vehicle_id,
            NEW.vehicle_id,
            jsonb_build_object(
                'module', 'BIO_SYNC',
                'driver_id', NEW.driver_id,
                'heart_rate', NEW.heart_rate,
                'fatigue_index', NEW.fatigue_index,
                'severity', NEW.severity
            )
        );
    END IF;
    RETURN NEW;
END;
$function$
