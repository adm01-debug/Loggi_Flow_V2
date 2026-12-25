import { TabsListSegmentada, TabsTrigger } from "@/components/ui/tabs";
import {
  Activity,
  HeartPulse,
  MousePointerClick,
  Bug,
  Rocket,
  ShieldAlert,
} from "lucide-react";

export function TelemetriaAbas() {
  return (
        <TabsListSegmentada className="bg-background border">
          <TabsTrigger value="database" className="gap-2">
            <Activity className="h-4 w-4" />
            Banco de Dados
          </TabsTrigger>
          <TabsTrigger value="biosync" className="gap-2">
            <HeartPulse className="h-4 w-4" />
            Bio_Sync
          </TabsTrigger>
          <TabsTrigger value="navegacao" className="gap-2">
            <MousePointerClick className="h-4 w-4" />
            Navegacao
          </TabsTrigger>
          <TabsTrigger value="application" className="gap-2">
            <Bug className="h-4 w-4" />
            Aplicação & Erros
          </TabsTrigger>
          <TabsTrigger value="devops" className="gap-2">
            <Rocket className="h-4 w-4" />
            DevOps (DORA)
          </TabsTrigger>
          <TabsTrigger value="incidents" className="gap-2">
            <ShieldAlert className="h-4 w-4" />
            Incidentes
          </TabsTrigger>
        </TabsListSegmentada>
  );
}
