import { Wifi, WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/common/useOnlineStatus";
import { useDashboardMetrics } from "@/hooks/analytics/useDashboardMetrics";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export function LiveStatusBar() {
  const { isOnline } = useOnlineStatus();
  const { data: metrics } = useDashboardMetrics();
  const Icone = isOnline ? Wifi : WifiOff;

  return (
    <div className="flex h-[36px] items-center gap-2 rounded-xl border border-border bg-card px-4 text-xs text-muted-foreground">
      <span
        className={cn(
          "flex items-center gap-2",
          isOnline ? "text-success" : "text-destructive",
        )}
      >
        <Icone className="h-4 w-4" aria-hidden="true" />
        {isOnline ? "Conectado" : "Sem conexão"}
      </span>
      {metrics?.lastSync && (
        <span>Atualizado às {format(new Date(metrics.lastSync), "HH:mm")}</span>
      )}
    </div>
  );
}
