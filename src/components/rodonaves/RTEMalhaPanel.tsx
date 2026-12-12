import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Loader2, MapPinned, RefreshCw } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { resumoDaMalha, type FaixaDaMalha } from "@/lib/rodonaves/coberturaEstados";
import { useRodonavesTracking } from "@/hooks/logistics/useRodonavesTracking";

/** Quantas faixas a reconsulta manual cobre por clique (custo de API). */
const FAIXAS_POR_RECONSULTA = 5;

type FaixaGravada = FaixaDaMalha & { cep_inicial: string };

const diasDe = (iso: string | null | undefined) => {
  if (!iso) return null;
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return null;
  return Math.floor((Date.now() - data.getTime()) / 86_400_000);
};

/**
 * Etapa 093 — malha de atendimento por UF e revisao periodica.
 *
 * A malha muda: faixa conferida ha mais de 30 dias e reconsultada aqui, sem
 * precisar de script. `malha_cep` e alimentada pela cotacao (etapa 091).
 */
export function RTEMalhaPanel() {
  const qc = useQueryClient();
  const rte = useRodonavesTracking();

  const { data: faixas = [], isLoading, error } = useQuery({
    queryKey: ["rte-malha-cep"],
    queryFn: async () => {
      const { data, error: falha } = await supabase
        .from("malha_cep")
        .select("cep_inicial, atendido, consultado_em")
        .limit(2000);
      if (falha) throw falha;
      return (data ?? []) as FaixaGravada[];
    },
  });

  const resumo = useMemo(() => resumoDaMalha(faixas), [faixas]);

  const vencidas = useMemo(
    () =>
      faixas.filter((faixa) => {
        const dias = diasDe(faixa.consultado_em);
        return dias === null || dias > 30;
      }),
    [faixas],
  );

  const reconsultar = async () => {
    for (const faixa of vencidas.slice(0, FAIXAS_POR_RECONSULTA)) {
      await rte.checkCoverageAsync({ cep: faixa.cep_inicial }).catch(() => null);
    }
    qc.invalidateQueries({ queryKey: ["rte-malha-cep"] });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-muted-foreground inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando malha...
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          <span className="inline-flex items-center gap-2">
            <MapPinned className="w-5 h-5" /> Malha de atendimento
          </span>
          <Badge variant="outline" className="font-normal">
            {resumo.faixas} faixa(s)
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {error && (
          <p className="text-destructive">
            Nao foi possivel ler a malha: {(error as Error).message}
          </p>
        )}

        {resumo.faixas === 0 && !error && (
          <p className="text-muted-foreground">
            Nenhuma faixa conferida ainda. A malha e gravada ao consultar a
            cobertura de um CEP na cotacao ou no cadastro do cliente.
          </p>
        )}

        {resumo.atendidas.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Atende:</span>
            {resumo.atendidas.map((uf) => (
              <Badge
                key={uf}
                className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
              >
                {uf}
              </Badge>
            ))}
          </div>
        )}

        {resumo.naoAtendidas.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Nao atende:</span>
            {resumo.naoAtendidas.map((uf) => (
              <Badge
                key={uf}
                className="bg-red-500/15 text-red-600 border-red-500/30"
              >
                {uf}
              </Badge>
            ))}
          </div>
        )}

        {resumo.precisaRevisao && (
          <Alert variant="default" className="border-amber-500/40">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <AlertTitle>Revisao mensal pendente</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center gap-3">
              <span>
                {resumo.faixasVencidas} faixa(s) conferida(s) ha mais de 30 dias.
              </span>
              <Button
                size="sm"
                variant="outline"
                className="gap-2"
                disabled={rte.isLoadingCoverage}
                onClick={() => void reconsultar()}
              >
                {rte.isLoadingCoverage ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                Reconsultar {Math.min(vencidas.length, FAIXAS_POR_RECONSULTA)}
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
