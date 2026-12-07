import { supabase } from "@/integrations/supabase/client";

export type TelemetrySeverity = "info" | "warning" | "error" | "critical";

export interface TelemetryLog {
  severity: TelemetrySeverity;
  category: string;
  message: string;
  stack_trace?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- metadata bridges to Supabase Json column
  metadata?: Record<string, any>;
  url?: string;
}

/**
 * Envio cru para `telemetry_logs`, com queda para `error_events` quando a tabela
 * principal falha. Extraido do hook `useTelemetry` para a instrumentacao de
 * navegacao (etapa 194) usar exatamente o mesmo caminho e o mesmo formato.
 */
export async function enviarTelemetria(
  log: TelemetryLog,
  userId?: string,
): Promise<void> {
  try {
    const requestId = crypto.randomUUID();
    const { error } = await supabase.from("telemetry_logs").insert({
      severity: log.severity,
      category: log.category,
      message: log.message,
      stack_trace: log.stack_trace,
      metadata: {
        ...log.metadata,
        requestId,
        timestamp: new Date().toISOString(),
      },
      user_id: userId,
      url: log.url || window.location.href,
      device_info: {
        tipo: window.matchMedia("(max-width: 767px)").matches
          ? "celular"
          : "computador",
        userAgent: navigator.userAgent,
        language: navigator.language,
        platform: navigator.platform,
        screen: `${window.screen.width}x${window.screen.height}`,
      },
    });

    if (error) {
      await supabase.from("error_events").insert({
        user_id: userId,
        error_message: log.message,
        stack_trace: log.stack_trace,
        severity: log.severity,
        context: {
          ...log.metadata,
          requestId,
          source: "telemetry_fallback",
        },
      });
    }
  } catch (err) {
    console.error("Telemetry critical failure:", err);
  }
}
