import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldCheck, Zap, Server } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  formatAge,
  heartbeatAgeMs,
  resolveServiceState,
  summarizeHealth,
  type ServiceState,
} from "@/lib/systemHealth";
import { CHAVES_CONSULTA } from "@/lib/chavesDeConsulta";
import { QUERY_REFETCH_INTERVAL } from "@/lib/queryConfig";

export function SystemHealthWidget() {
  const {
    data: heartbeats = [],
    isLoading,
    dataUpdatedAt,
  } = useQuery({
    queryKey: [CHAVES_CONSULTA.SAUDE_DO_SISTEMA],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_heartbeat")
        .select("*")
        .order("service_name", { ascending: true })
        .limit(50);
      if (error) throw error;
      return data;
    },
    refetchInterval: QUERY_REFETCH_INTERVAL.DYNAMIC,
    refetchIntervalInBackground: false,
  });

  // Instante da ultima resposta da query (refetch a cada 30s), nao Date.now():
  // ler o relogio durante o render e impuro e o lint reprova.
  const now = dataUpdatedAt;
  const summary = summarizeHealth(heartbeats, now);

  const getStatusColor = (state: ServiceState) => {
    switch (state) {
      case "operational":
        return "text-success";
      case "degraded":
      case "stale":
        return "text-warning";
      case "down":
        return "text-destructive";
      default:
        return "text-muted-foreground";
    }
  };

  const getStatusBg = (state: ServiceState) => {
    switch (state) {
      case "operational":
        return "bg-success/10";
      case "degraded":
      case "stale":
        return "bg-warning/10";
      case "down":
        return "bg-destructive/10";
      default:
        return "bg-muted";
    }
  };

  const STATE_LABEL: Record<ServiceState, string> = {
    operational: "Stable",
    degraded: "Degradado",
    down: "Fora do ar",
    stale: "Sem medição",
    unknown: "Indeterminado",
  };

  return (
    <Card className="card-base border-primary/20 bg-black/40 backdrop-blur-xl rounded-[2rem] overflow-hidden group">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xs font-black uppercase tracking-[0.4em] text-primary flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> Nexus_System_Core
          </CardTitle>
          <div
            className={cn(
              "flex items-center gap-1.5 px-2 py-0.5 rounded-full border",
              summary.allHealthy
                ? "bg-success/10 text-success border-success/20"
                : "bg-warning/10 text-warning border-warning/20",
            )}
          >
            <div
              className={cn(
                "w-1.5 h-1.5 rounded-full",
                summary.allHealthy ? "bg-success animate-ping" : "bg-warning",
              )}
            />
            <span className="text-xs font-black uppercase tracking-widest">
              {summary.allHealthy ? "Shield_Active" : "Atenção"}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-10 w-full bg-white/5 animate-pulse rounded-xl"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {heartbeats.map((service) => {
              const state = resolveServiceState(service, now);
              const age = heartbeatAgeMs(service.last_check, now);
              return (
                <div
                  key={service.service_name}
                  className="flex items-center justify-between p-3 rounded-2xl bg-muted/50 border border-border/50 group-hover:border-primary/20 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className={cn("p-2 rounded-xl", getStatusBg(state))}>
                      <Server
                        className={cn("w-4 h-4", getStatusColor(state))}
                      />
                    </div>
                    <div>
                      <p className="text-xs font-black uppercase tracking-widest text-foreground">
                        {service.service_name}
                      </p>
                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-tighter">
                        v{service.version || "1.0.0"} · medido há{" "}
                        {formatAge(age)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p
                      className={cn(
                        "text-xs font-black uppercase tracking-tighter italic",
                        getStatusColor(state),
                      )}
                    >
                      {STATE_LABEL[state]}
                    </p>
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                      {service.latency_ms ? `${service.latency_ms}ms` : "--"}
                    </p>
                  </div>
                </div>
              );
            })}
            {heartbeats.length === 0 && (
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground text-center py-4">
                Nenhum serviço registrado em system_heartbeat.
              </p>
            )}
          </div>
        )}

        <div className="mt-4 p-4 rounded-2xl bg-primary/5 border border-primary/10 flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/20">
            <Zap className="w-4 h-4 text-primary animate-pulse" />
          </div>
          <p className="text-xs font-black uppercase tracking-widest text-primary/80 leading-relaxed">
            Auto-Healing Protocol <span className="text-white">Enabled</span>.
            Serviços operacionais:{" "}
            <span
              className={summary.allHealthy ? "text-success" : "text-warning"}
            >
              {summary.operational}/{summary.total}
            </span>
            {summary.stale > 0 && (
              <>
                {" "}
                ·{" "}
                <span className="text-warning">
                  {summary.stale} sem medição recente
                </span>
              </>
            )}
            .
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
