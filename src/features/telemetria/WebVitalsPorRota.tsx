/**
 * Etapa 175: LCP/INP/CLS visiveis por rota.
 *
 * Fonte: buffer de `usePerformanceMonitor` (sessao atual) + `telemetry_logs`
 * (`performance_lcp|performance_inp|performance_cls`, ultimos 7 dias) para o
 * historico. A rota sai do `pathname` do `url` gravado, entao telas diferentes
 * nao se misturam.
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Gauge, Loader2, RotateCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { useWebVitals } from "@/hooks/analytics/useWebVitals";
import type { WebVitalMetric } from "@/lib/webVitalsMonitor";
import {
  formatarVital,
  resumirPorRota,
  type Classificacao,
  type ResumoRota,
} from "@/lib/webVitalsResumo";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

const CATEGORIAS: Record<WebVitalMetric, string> = {
  LCP: "performance_lcp",
  INP: "performance_inp",
  CLS: "performance_cls",
};

const ROTULO_CATEGORIA: Record<string, WebVitalMetric> = {
  performance_lcp: "LCP",
  performance_inp: "INP",
  performance_cls: "CLS",
};

interface LinhaBanco {
  category: string | null;
  metadata: { value?: number } | null;
  url: string | null;
  created_at: string;
}

const VARIANTE: Record<Classificacao, "default" | "secondary" | "destructive" | "outline"> = {
  bom: "secondary",
  atencao: "outline",
  ruim: "destructive",
  "sem-dados": "outline",
};

function rotuloJanela(dias: number): string {
  return dias === 1 ? "24 h" : `${dias} dias`;
}

const TEXTO: Record<Classificacao, string> = {
  bom: "Bom",
  atencao: "Atencao",
  ruim: "Ruim",
  "sem-dados": "—",
};

function rotaDoUrl(url: string | null): string {
  if (!url) return "/";
  try {
    return new URL(url).pathname || "/";
  } catch {
    return url;
  }
}

async function buscarHistorico(dias: number): Promise<LinhaBanco[]> {
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("telemetry_logs")
    .select("category, metadata, url, created_at")
    .in("category", Object.values(CATEGORIAS))
    .gte("created_at", desde)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) throw new Error(error.message);
  return (data ?? []) as LinhaBanco[];
}

function ConteudoHistorico({
  carregando,
  erro,
  resumo,
  janela,
  aoTentarDeNovo,
}: {
  carregando: boolean;
  erro: string | null;
  resumo: ResumoRota[];
  janela: string;
  aoTentarDeNovo: () => void;
}) {
  if (carregando) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-6 justify-center">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando metricas...
      </div>
    );
  }
  if (erro) {
    return (
      <div className="flex flex-col gap-2 p-3 rounded-lg border border-destructive/30 bg-destructive/5">
        <p className="flex items-center gap-2 text-xs text-destructive">
          <AlertCircle className="h-4 w-4" />
          Nao foi possivel carregar as metricas: {erro}
        </p>
        <Button size="sm" variant="outline" onClick={aoTentarDeNovo}>
          <RotateCw className="h-3.5 w-3.5 mr-1.5" />
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (resumo.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Nenhuma rota passou dos limites nos ultimos {janela} — o app esta dentro do bom.
      </p>
    );
  }
  return <LinhasDaTabela resumo={resumo} />;
}

function Celula({ metric, valor }: { metric: WebVitalMetric; valor: number | null }) {
  return <span className="tabular-nums text-xs">{formatarVital(metric, valor)}</span>;
}

function LinhasDaTabela({ resumo }: { resumo: ResumoRota[] }) {
  const metricas: WebVitalMetric[] = ["LCP", "INP", "CLS"];
  return (
    <ResponsiveTable
      data={resumo.map((linha) => ({ id: linha.rota, linha }))}
      keyExtractor={(item) => item.id}
      ariaLabel="Web Vitals por rota"
      columns={[
        {
          key: "rota",
          header: "Rota",
          priority: 1,
          className: "text-xs font-mono",
          render: (item) => item.linha.rota,
        },
        ...metricas.map((metric) => ({
          key: metric,
          header: metric,
          priority: 2 as const,
          mobileLabel: metric,
          render: (item: { linha: ResumoRota }) => (
            <span className="flex items-center gap-1.5">
              <Celula metric={metric} valor={item.linha.p75[metric]} />
              <Badge variant={VARIANTE[item.linha.classificacao[metric]]} className="text-[10px]">
                {TEXTO[item.linha.classificacao[metric]]}
              </Badge>
            </span>
          ),
        })),
        {
          key: "amostras",
          header: "Amostras",
          priority: 3 as const,
          mobileLabel: "Amostras",
          className: "text-xs tabular-nums",
          render: (item) =>
            `LCP ${item.linha.amostras.LCP} · INP ${item.linha.amostras.INP} · CLS ${item.linha.amostras.CLS}`,
        },
      ]}
    />
  );
}

export function WebVitalsPorRota() {
  const { medicoes, resumo: resumoAoVivo } = useWebVitals();
  const [dias, setDias] = useState(7);

  const historico = useQuery({
    queryKey: ["web-vitals", dias],
    queryFn: () => buscarHistorico(dias),
    staleTime: QUERY_STALE_TIME.DASHBOARD,
    refetchOnWindowFocus: false,
  });

  const resumoHistorico = useMemo(() => {
    const convertidas = (historico.data ?? [])
      .map((linha) => {
        const metric = ROTULO_CATEGORIA[linha.category ?? ""];
        const value = linha.metadata?.value;
        if (!metric || typeof value !== "number") return null;
        return {
          metric,
          value,
          rota: rotaDoUrl(linha.url),
          quando: new Date(linha.created_at).getTime(),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    return resumirPorRota(convertidas);
  }, [historico.data]);

  const gravidade = (lista: ResumoRota[]) => lista.filter((linha) => linha.gravidade >= 2).length;
  const pioresAoVivo = gravidade(resumoAoVivo);
  const pioresHistorico = gravidade(resumoHistorico);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Gauge className="h-4 w-4" />
            Web Vitals por rota
          </CardTitle>
          <div className="ml-auto flex items-center gap-2">
            {[1, 7, 30].map((janela) => (
              <Button
                key={janela}
                size="sm"
                variant={dias === janela ? "default" : "outline"}
                onClick={() => setDias(janela)}
              >
                {rotuloJanela(janela)}
              </Button>
            ))}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void historico.refetch()}
              disabled={historico.isFetching}
            >
              <RotateCw className="h-3.5 w-3.5 mr-1.5" />
              Atualizar
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          LCP, INP e CLS no 75o percentil. Limites bons: LCP ate 2,5 s, INP ate 200 ms,
          CLS ate 0,10.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-medium">Nesta sessao</h4>
            {pioresAoVivo > 0 && (
              <Badge variant="destructive" className="text-[10px]">
                {pioresAoVivo} rota(s) acima do bom
              </Badge>
            )}
          </div>
          {medicoes.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nenhuma metrica medida ainda nesta sessao. Abra as telas desejadas e volte
              a este painel.
            </p>
          ) : (
            <LinhasDaTabela resumo={resumoAoVivo} />
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-medium">Historico do banco</h4>
            {pioresHistorico > 0 && (
              <Badge variant="destructive" className="text-[10px]">
                {pioresHistorico} rota(s) acima do bom
              </Badge>
            )}
          </div>
          <ConteudoHistorico
            carregando={historico.isLoading}
            erro={historico.error ? String(historico.error.message) : null}
            resumo={resumoHistorico}
            janela={rotuloJanela(dias)}
            aoTentarDeNovo={() => void historico.refetch()}
          />
        </div>
      </CardContent>
    </Card>
  );
}
