-- Rollback de 20261215200000_descomissiona_bitrix24.sql
--
-- Restaura a estrutura exatamente como estava na migration 20260522135837.
-- As tabelas voltam vazias: nada foi exportado nem descartado, porque as duas
-- estavam com 0 linhas no momento da remoção.

CREATE TABLE IF NOT EXISTS public.bitrix_sync_config (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    webhook_url text,
    is_active boolean DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bitrix_sync_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    config_id uuid REFERENCES public.bitrix_sync_config(id) ON DELETE CASCADE,
    status text NOT NULL,
    synced_items_count integer DEFAULT 0,
    error_message text,
    details jsonb DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bitrix_sync_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bitrix_sync_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage bitrix_sync_config" ON public.bitrix_sync_config
    FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins manage bitrix_sync_logs" ON public.bitrix_sync_logs
    FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

GRANT SELECT ON public.bitrix_sync_config, public.bitrix_sync_logs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bitrix_sync_config, public.bitrix_sync_logs TO authenticated;
GRANT ALL ON public.bitrix_sync_config, public.bitrix_sync_logs TO service_role;

CREATE OR REPLACE FUNCTION public.trigger_bitrix_alert_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
    bitrix_config RECORD;
BEGIN
    IF NEW.type = 'crit' THEN
        SELECT * INTO bitrix_config FROM public.bitrix_sync_config LIMIT 1;

        IF bitrix_config.webhook_url IS NOT NULL AND bitrix_config.is_active THEN
            INSERT INTO public.bitrix_sync_logs (status, synced_items_count, error_message)
            VALUES ('PENDING_ALERT', 1, 'Critical Alert: ' || NEW.message);
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.trigger_bitrix_alert_notification() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_critical_alert_bitrix_sync
    AFTER INSERT ON public.nexus_tactical_logs
    FOR EACH ROW
    EXECUTE FUNCTION public.trigger_bitrix_alert_notification();