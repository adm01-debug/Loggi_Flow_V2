import { useAuth } from "@/hooks/auth/useAuth";
import { enviarTelemetria } from "@/lib/telemetria";

export type { TelemetryLog, TelemetrySeverity } from "@/lib/telemetria";
import type { TelemetryLog } from "@/lib/telemetria";

export function useTelemetry() {
  const { user } = useAuth();

  const logTelemetry = async (log: TelemetryLog) => {
    await enviarTelemetria(log, user?.id);
  };

  const logError = (message: string, error?: unknown, category: string = 'frontend_error') => {
    const stack_trace = error instanceof Error ? error.stack : JSON.stringify(error);
    logTelemetry({
      severity: 'error',
      category,
      message,
      stack_trace,
      metadata: { error_details: error },
    });
  };

  return { logTelemetry, logError };
}
