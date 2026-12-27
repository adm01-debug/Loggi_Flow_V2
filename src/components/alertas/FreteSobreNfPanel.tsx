import { Badge } from "@/components/ui/badge";
import { formatCurrency, todayISO } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorState } from "@/components/common/ErrorState";
import { Download, Loader2, Scale } from "lucide-react";
import { Link } from "react-router-dom";
import { useFreteSobreNf } from "@/hooks/logistics/useFreteSobreNf";
import { agruparFreteSobreNfPorMes, type TipoFrete } from "@/lib/freteSobreNf";
import { exportToPDF } from "@/lib/exportUtils";

const TIPOS: Array<{ chave: TipoFrete; rotulo: string }> = [
  { chave: "cif", rotulo: "CIF" },
  { chave: "fob", rotulo: "FOB" },
  { chave: "cortesia", rotulo: "Cortesia" },
];

/**
 * Etapa 100: frete acima de X% do valor da NF, com limite por tipo de frete.
 * Caso real: NF de R$ 5 com frete de R$ 96,89.
 */
export function FreteSobreNfPanel() {
  const { alertas, limites, setLimites, isLoading, isError, refetch } =
    useFreteSobreNf();
  const semLeitura = isError && alertas.length === 0;
  const criticos = alertas.filter((a) => a.severidade === "critico").length;
  const porMes = agruparFreteSobreNfPorMes(alertas);

  const exportar = async () => {
    await exportToPDF(
      porMes.map((m) => ({
        Mes: m.mes,
        Ocorrencias: m.total,
        Criticos: m.criticos,
        "Pior percentual": `${m.pior_percentual.toFixed(1)}%`,
      })),
      ["Mes", "Ocorrencias", "Criticos", "Pior percentual"],
      `frete-sobre-nf-${todayISO()}`,
    );
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Scale className="w-4 h-4" />
          Frete acima do valor da NF
        </CardTitle>
        <div className="flex items-center gap-2">
          {criticos > 0 && (
            <Badge variant="destructive">{criticos} crítico(s)</Badge>
          )}
          {!isLoading && !semLeitura && (
            <Badge variant="outline">{alertas.length} no limite</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {TIPOS.map(({ chave, rotulo }) => (
            <div key={chave} className="grid gap-1">
              <Label htmlFor={`limite-${chave}`} className="text-xs">
                Limite {rotulo} (% da NF)
              </Label>
              <Input
                id={`limite-${chave}`}
                type="number"
                min={1}
                value={limites[chave]}
                onChange={(e) =>
                  setLimites({
                    ...limites,
                    [chave]: Number(e.target.value) || 1,
                  })
                }
              />
            </div>
          ))}
        </div>

        {isLoading && <Loader2 className="w-5 h-5 animate-spin mx-auto" />}

        {!isLoading && semLeitura && (
          <ErrorState
            size="sm"
            title="Não foi possível conferir o frete sobre a NF"
            description="As entregas não foram lidas, então não há como afirmar se algum frete passou do limite."
            onRetry={() => void refetch()}
          />
        )}

        {!isLoading && !semLeitura && alertas.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-3">
            Nenhuma entrega com frete acima do limite nos últimos 180 dias.
          </p>
        )}

        {!isLoading && porMes.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
            <div className="flex flex-wrap gap-2">
              {porMes.slice(0, 6).map((m) => (
                <Badge key={m.mes} variant="secondary">
                  {m.mes}: {m.total} ({m.criticos} crítico(s))
                </Badge>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={exportar}>
              <Download className="w-4 h-4 mr-2" />
              Relatório mensal (PDF)
            </Button>
          </div>
        )}

        {!isLoading && alertas.length > 0 && (
          <ul className="divide-y">
            {alertas.slice(0, 10).map((a) => (
              <li
                key={a.entrega_id}
                className="py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <Link
                    to={`/entregas/${a.entrega_id}`}
                    className="font-medium hover:underline"
                  >
                    {a.numero_entrega}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {a.cliente_nome} · frete {formatCurrency(a.valor_frete)}{" "}
                    sobre NF {formatCurrency(a.valor_nf)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">
                    {a.tipo_frete?.toUpperCase() ?? "CIF"}
                  </Badge>
                  <Badge
                    variant={
                      a.severidade === "critico" ? "destructive" : "outline"
                    }
                  >
                    {a.percentual.toFixed(1)}% (limite {a.limite}%)
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
