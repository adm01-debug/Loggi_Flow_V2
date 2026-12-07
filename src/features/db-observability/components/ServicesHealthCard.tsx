import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { useServicesHealth } from "../hooks/useServicesHealth";
import type { EstadoServico } from "../services-health";

const VARIANTE: Record<
  EstadoServico | "critical_failure",
  "default" | "destructive" | "secondary" | "outline"
> = {
  healthy: "secondary",
  unhealthy: "destructive",
  critical_failure: "destructive",
  desconhecido: "outline",
};

const ROTULO_GERAL: Record<EstadoServico | "critical_failure", string> = {
  healthy: "Tudo no ar",
  unhealthy: "Serviço fora",
  critical_failure: "Falha crítica",
  desconhecido: "Sem resposta",
};

export function ServicesHealthCard() {
  const { data, isLoading, error, refetch, isFetching } = useServicesHealth();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          Serviços do Supabase
          {data && (
            <Badge variant={VARIANTE[data.geral]} className="ml-auto">
              {ROTULO_GERAL[data.geral]}
            </Badge>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="gap-2"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCw
              className={isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"}
            />
            Verificar
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        )}
        {!isLoading && error && (
          <p className="text-sm text-destructive">
            Não foi possível consultar a saúde dos serviços:{" "}
            {(error as Error).message}
          </p>
        )}
        {!isLoading && !error && data && (
          <>
            {data.servicos.length === 0 && (
              <p className="text-sm text-muted-foreground">
                A verificação não chegou a testar os serviços.
              </p>
            )}
            {data.servicos.map((servico) => (
              <div
                key={servico.nome}
                className="flex items-center justify-between gap-3 border-b last:border-0 pb-2 last:pb-0"
              >
                <span className="text-sm font-medium">{servico.nome}</span>
                <div className="flex items-center gap-3">
                  {servico.detalhe && (
                    <span className="text-xs text-muted-foreground">
                      {servico.detalhe}
                    </span>
                  )}
                  {servico.latenciaMs !== null && (
                    <span className="text-xs text-muted-foreground">
                      {servico.latenciaMs} ms
                    </span>
                  )}
                  <Badge variant={VARIANTE[servico.estado]}>
                    {servico.estado === "healthy" ? "no ar" : servico.estado}
                  </Badge>
                </div>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              {data.latenciaTotalMs !== null &&
                `Verificação levou ${data.latenciaTotalMs} ms. `}
              {data.medidoEm &&
                `Medido às ${format(new Date(data.medidoEm), "HH:mm:ss")}.`}
              {data.versao && ` Versão ${data.versao}.`}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
