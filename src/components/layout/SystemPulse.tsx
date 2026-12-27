import { Zap, Database, ShieldCheck, Activity } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useNexusHealth } from "@/hooks/system/useNexusHealth";

/**
 * Estado real do ecossistema: cada componente reporta o health-check
 * executado pela edge function `health-check` (banco, storage e auth),
 * e a latência de cada serviço vem da própria rodada do check (OBS-04:
 * nenhum serviço herda a latência do outro).
 */
type NexusStatus = "healthy" | "degraded" | "unhealthy" | "unknown";
type ComponentKey = "database" | "storage" | "auth" | "ai";

const LATENCIA_NAO_MEDIDA = "não medida";

function formatLatency(
  ms: number | null | undefined,
  measured: boolean,
): string {
  if (!measured) return LATENCIA_NAO_MEDIDA;
  if (ms === null || ms === undefined) return "--";
  return `${ms}ms`;
}

function checkStatus(
  checks: ReturnType<typeof useNexusHealth>["checks"],
  key: ComponentKey,
  iaConfigured: boolean,
): string {
  if (checks === null) return "indeterminado";
  if (checks[key]) return "online";
  return key === "ai" && !iaConfigured ? "não configurado" : "offline";
}

const pulseColor: Record<NexusStatus, string> = {
  healthy: "bg-primary",
  degraded: "bg-warning",
  unhealthy: "bg-destructive",
  unknown: "bg-muted-foreground/40",
};

export function SystemPulse() {
  const { status, checks, latencies, measuredAt, iaConfigured } =
    useNexusHealth();

  const components = [
    {
      name: "Base de Dados",
      status: checkStatus(checks, "database", iaConfigured),
      latency: formatLatency(latencies.database, checks !== null),
      icon: Database,
    },
    {
      name: "Armazenamento",
      status: checkStatus(checks, "storage", iaConfigured),
      latency: formatLatency(latencies.storage, checks !== null),
      icon: Activity,
    },
    {
      name: "Autenticação",
      status: checkStatus(checks, "auth", iaConfigured),
      latency: formatLatency(latencies.auth, checks !== null),
      icon: ShieldCheck,
    },
    {
      name: "Motor de IA",
      status: checkStatus(checks, "ai", iaConfigured),
      latency: formatLatency(latencies.ai, checks !== null),
      icon: Zap,
    },
  ];

  return (
    <div className="hidden md:flex items-center gap-4 px-4 py-1.5 bg-black/20 backdrop-blur-md rounded-full border border-white/5">
      <TooltipProvider>
        <div className="flex items-center gap-3">
          {components.map((s, i) => {
            const Icon = s.icon;
            return (
              <Tooltip key={i}>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1.5 cursor-help group">
                    <div
                      className={cn(
                        "w-1.5 h-1.5 rounded-full",
                        s.status === "offline" &&
                          "bg-destructive shadow-[0_0_8px_rgba(239,68,68,0.6)]",
                        (s.status === "indeterminado" ||
                          s.status === "não configurado") &&
                          "bg-muted-foreground/40",
                        s.status === "online" &&
                          "bg-success shadow-[0_0_8px_rgba(34,197,94,0.6)]",
                      )}
                    />
                    <Icon className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                </TooltipTrigger>
                <TooltipContent className="bg-black border-white/10 text-xs font-black uppercase tracking-widest p-2">
                  <p className="text-primary">{s.name}</p>
                  <p className="text-white/60">Status: {s.status}</p>
                  <p className="text-muted-foreground">
                    Latência: {s.latency}
                    {measuredAt &&
                      s.latency !== LATENCIA_NAO_MEDIDA &&
                      s.latency !== "--" &&
                      ` · ${new Date(measuredAt).toLocaleTimeString("pt-BR")}`}
                  </p>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </TooltipProvider>
      <div className="h-4 w-px bg-white/10 mx-1" />
      <div className="flex items-center gap-2">
        <span className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground">
          Nexus_Pulse
        </span>
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="w-1 h-3 bg-primary/20 rounded-full overflow-hidden"
            >
              <div
                className={cn("w-full", pulseColor[status])}
                style={{
                  height: `${Math.round(20 + (i / 5) * 80)}%`,
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
