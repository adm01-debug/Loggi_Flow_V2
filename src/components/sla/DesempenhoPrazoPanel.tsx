import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { CalendarCheck, MapPin, Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDesempenhoPrazo } from "@/hooks/logistics/useDesempenhoPrazo";
import type { FatiaDePrazo } from "@/lib/desempenhoPrazo";

/**
 * Etapa 092 do plano Braspress — % no prazo por UF, mês e transportadora.
 *
 * Só entra na conta a entrega que **fechou** e que tinha previsão: a tela diz
 * isso em letras, porque uma nota de prazo sem essa ressalva faz o mês corrente
 * parecer pior do que é (todo frete em trânsito contaria como fora do prazo).
 *
 * O recorte por **rota** que o plano pede não existe aqui: não há campo de rota
 * em `entregas`. A UF é a do cadastro do cliente, não a do endereço de entrega
 * (que é texto livre) — e o rótulo avisa.
 */
function corDaNota(percentual: number | null): string {
  if (percentual === null) return "text-muted-foreground";
  if (percentual >= 90) return "text-success";
  if (percentual >= 75) return "text-warning";
  return "text-destructive";
}

function Linha({ fatia, rotulo }: { fatia: FatiaDePrazo; rotulo?: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium">{rotulo ?? fatia.chave}</span>
        <span className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {fatia.noPrazo}/{fatia.total}
          </span>
          <span
            className={cn("font-semibold", corDaNota(fatia.percentualNoPrazo))}
          >
            {fatia.percentualNoPrazo === null
              ? "—"
              : `${fatia.percentualNoPrazo}%`}
          </span>
        </span>
      </div>
      <Progress value={fatia.percentualNoPrazo ?? 0} className="h-1.5" />
    </div>
  );
}

function Secao({
  titulo,
  icone: Icone,
  fatias,
  vazio,
}: {
  titulo: string;
  icone: React.ElementType;
  fatias: FatiaDePrazo[];
  vazio: string;
}) {
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icone className="h-3.5 w-3.5" />
        {titulo}
      </p>
      {fatias.length === 0 ? (
        <p className="text-xs text-muted-foreground">{vazio}</p>
      ) : (
        fatias.map((fatia) => <Linha key={fatia.chave} fatia={fatia} />)
      )}
    </div>
  );
}

export function DesempenhoPrazoPanel() {
  const {
    geral,
    porUf,
    porMes,
    porTransportadora,
    isLoading,
    isError,
    refetch,
  } = useDesempenhoPrazo();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <CalendarCheck className="h-5 w-5 text-primary" />
          Desempenho de prazo
        </CardTitle>
        <CardDescription>
          Entregou até a previsão = no prazo. Conta só entrega que já fechou e
          que tinha previsão — frete em trânsito fica de fora. A UF é a do
          cadastro do cliente.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {isError && (
          <ErrorState
            title="Erro ao carregar o desempenho de prazo"
            detail="Não foi possível ler as entregas fechadas."
            onRetry={() => refetch()}
          />
        )}

        {isLoading && !isError && (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-4 animate-pulse rounded bg-muted" />
            ))}
          </div>
        )}

        {!isLoading && !isError && geral.total === 0 && (
          <EmptyState
            icon={CalendarCheck}
            title="Nenhuma entrega fechada com previsão"
            description="A nota aparece quando houver entrega concluída que tinha previsão registrada."
          />
        )}

        {!isLoading && !isError && geral.total > 0 && (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Geral</p>
                <p
                  className={cn(
                    "text-3xl font-bold leading-tight",
                    corDaNota(geral.percentualNoPrazo),
                  )}
                >
                  {geral.percentualNoPrazo}%
                </p>
              </div>
              <div className="flex gap-2">
                <Badge variant="outline" className="text-[10px]">
                  {geral.noPrazo} no prazo
                </Badge>
                <Badge
                  variant={geral.atrasadas > 0 ? "destructive" : "outline"}
                  className="text-[10px]"
                >
                  {geral.atrasadas} atrasada(s)
                </Badge>
              </div>
            </div>

            <Secao
              titulo="Por mês de entrega"
              icone={CalendarCheck}
              fatias={porMes}
              vazio="Sem mês fechado ainda."
            />
            <Secao
              titulo="Por UF do cliente"
              icone={MapPin}
              fatias={porUf}
              vazio="Nenhum cliente com estado cadastrado."
            />
            <Secao
              titulo="Por transportadora"
              icone={Truck}
              fatias={porTransportadora}
              vazio="Nenhuma transportadora ligada às entregas fechadas."
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
