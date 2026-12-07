-- `log_biometric_anomaly()` (trigger `tr_log_biometric_anomaly`, AFTER INSERT em
-- `bio_sync_telemetry`) gravava em `nexus_tactical_logs (module, level, ...)` e
-- essas duas colunas nao existem na tabela: a tabela tem `type` (NOT NULL, CHECK
-- em info/warn/crit), `message`, `target_vehicle`, `vehicle_id` e `alert_metadata`.
--
-- Consequencia medida no banco de producao em 2026-12-06: QUALQUER insert de
-- telemetria com `heart_rate > 110` ou `severity = 'critical'` morria com
--   42703: column "module" of relation "nexus_tactical_logs" does not exist
-- e, como o trigger e AFTER INSERT na mesma transacao, a leitura biometrica era
-- perdida junto (`bio_sync_telemetry` tem 0 linhas). O alerta de fadiga do
-- motorista — o motivo de a tabela existir — nunca chegou a ser gravado.
--
-- A correcao mantem a mesma regra e a mesma mensagem; so passa a usar as colunas
-- que existem: `module`/`level` viram `type = 'crit'` (que e o que o trigger
-- `on_critical_alert_bitrix_sync` le para enfileirar o alerta ao CRM) e o que
-- sobra vai para `alert_metadata`, sem perder informacao.

-- SECURITY DEFINER justificado: o trigger roda no INSERT de `bio_sync_telemetry`
-- feito pelo app (role `authenticated`), que nao tem INSERT em
-- `nexus_tactical_logs`; a funcao ja era SECURITY DEFINER por isso e segue com
-- `search_path` fixo em `public` (ADR 0014). A correcao nao muda quem pode
-- escrever: muda apenas as colunas gravadas.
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
$function$;

COMMENT ON FUNCTION public.log_biometric_anomaly() IS
  'Registra anomalia biometrica (BPM > 110 ou severity critical) em nexus_tactical_logs com type=crit. Corrigida em 2026-12-06: gravava em module/level, colunas que nunca existiram, e derrubava o insert de telemetria.';
