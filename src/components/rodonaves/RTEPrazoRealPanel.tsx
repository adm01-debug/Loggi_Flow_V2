import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, Loader2, TrendingUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import {
  mediasPorDestino,
  type EntregaDoHistorico,
} from "@/lib/rodonaves/prazoRealista";

/** Amostra minima para uma media por UF ser publicada na tela. */
const AMOSTRA_MINIMA = 3;

const leituraBadge = (atraso: number | null) => {
  if (atraso === null) return { texto: "sem previsao", cor: "bg-muted text-muted-foreground" };
  if (atraso >= 1) return { texto: `+${atraso} d de atraso`, cor: "bg-red-500/15 text-red-600 border-red-500/30" };
  if (atraso <= -1) return { texto: `${atraso} d adiantado`, cor: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30" };
  return { texto: "no prazo", cor: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30" };
};

/**
 * Etapa 094 — prazo real por rota a partir do historico.
 *
 * Compara o ciclo despacho -> entrega e a data prevista -> entrega efetiva das
 * entregas ja concluidas da Rodonaves. UF vem do endereco gravado na entrega;
 * sem amostra suficiente a linha nao aparece (media de 1 entrega mente).
 */
export function RTEPrazoRealPanel() {
  const { data: entregas = [], isLoading, error } = useQuery({
    queryKey: ["rte-prazo-real"],
    queryFn: async () => {
      const { data: transportadora, error: falhaTransportadora } = await supabase
        .from("transportadoras_publicas")
        .select("id")
        .eq("codigo_integracao", "rodonaves")
        .maybeSingle();
      if (falhaTransportadora) throw falhaTransportadora;
      if (!transportadora?.id) return [];

      const { data, error: falha } = await supabase
        .from("entregas")
        .select(
          "endereco_entrega, data_despacho, data_entrega_efetiva, previsao_entrega",
        )
        .eq("transportadora_id", transportadora.id)
        .in("status", ["entregue", "finalizado"])
        .is("deleted_at", null)
        .not("data_entrega_efetiva", "is", null)
        .limit(2000);
      if (falha) throw falha;
      return (data ?? []) as EntregaDoHistorico[];
    },
  });

  const rotas = useMemo(
    () =>
      mediasPorDestino(entregas).filter(
        (rota) => rota.amostra >= AMOSTRA_MINIMA,
      ),
    [entregas],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          <span className="inline-flex items-center gap-2">
            <Clock className="w-5 h-5" /> Prazo real por destino
          </span>
          <Badge variant="outline" className="font-normal">
            {entregas.length} entrega(s) concluida(s)
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {isLoading && (
          <p className="text-muted-foreground inline-flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Calculando historico...
          </p>
        )}

        {error && (
          <p className="text-destructive">
            Nao foi possivel ler o historico: {(error as Error).message}
          </p>
        )}

        {!isLoading && !error && rotas.length === 0 && (
          <p className="text-muted-foreground">
            Ainda nao ha amostra suficiente ({AMOSTRA_MINIMA} entregas por UF).
            O painel se preenche conforme a Rodonaves conclui entregas com data de
            despacho e data efetiva gravadas.
          </p>
        )}

        {rotas.map((rota) => {
          const badge = leituraBadge(rota.atrasoMedio);
          return (
            <div
              key={rota.uf}
              className="flex items-center justify-between rounded-lg border p-3"
            >
              <div className="flex items-center gap-2">
                <span className="font-semibold">{rota.uf}</span>
                <span className="text-muted-foreground text-xs">
                  {rota.amostra} entrega(s)
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 text-xs">
                  <TrendingUp className="w-3 h-3" />
                  media {rota.mediaDias} d · mediana {rota.medianaDias} d
                </span>
                <Badge variant="outline" className={badge.cor}>
                  {badge.texto}
                </Badge>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
