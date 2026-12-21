import type { WebVitalMedicao, WebVitalMetric } from "@/lib/webVitalsMonitor";

/** Etapa 175: limites "bom" do Core Web Vitals (75o percentil). */
export const LIMITES: Record<WebVitalMetric, { bom: number; ruim: number }> = {
  LCP: { bom: 2500, ruim: 4000 },
  INP: { bom: 200, ruim: 500 },
  CLS: { bom: 0.1, ruim: 0.25 },
};

export type Classificacao = "bom" | "atencao" | "ruim" | "sem-dados";

export interface ResumoRota {
  rota: string;
  p75: Record<WebVitalMetric, number | null>;
  pior: Record<WebVitalMetric, number | null>;
  amostras: Record<WebVitalMetric, number>;
  classificacao: Record<WebVitalMetric, Classificacao>;
  /** Pior classificacao entre as tres metricas — ordena a tabela. */
  gravidade: number;
}

const PESO: Record<Classificacao, number> = { ruim: 3, atencao: 2, bom: 1, "sem-dados": 0 };

function percentil(valores: number[], p: number): number | null {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const posicao = Math.ceil((p / 100) * ordenados.length) - 1;
  return ordenados[Math.min(Math.max(posicao, 0), ordenados.length - 1)];
}

export function classificar(metric: WebVitalMetric, valor: number | null): Classificacao {
  if (valor === null) return "sem-dados";
  const limite = LIMITES[metric];
  if (valor <= limite.bom) return "bom";
  if (valor <= limite.ruim) return "atencao";
  return "ruim";
}

/** Agrupa as medicoes por rota e calcula p75, pior caso e classificacao. */
export function resumirPorRota(medicoes: WebVitalMedicao[]): ResumoRota[] {
  const porRota = new Map<string, WebVitalMedicao[]>();
  medicoes.forEach((medicao) => {
    const rota = medicao.rota || "/";
    porRota.set(rota, [...(porRota.get(rota) ?? []), medicao]);
  });

  const metricas: WebVitalMetric[] = ["LCP", "INP", "CLS"];
  const resumo = Array.from(porRota.entries()).map(([rota, lista]) => {
    const p75 = {} as ResumoRota["p75"];
    const pior = {} as ResumoRota["pior"];
    const amostras = {} as ResumoRota["amostras"];
    const classificacao = {} as ResumoRota["classificacao"];
    let gravidade = 0;
    metricas.forEach((metric) => {
      const valores = lista.filter((item) => item.metric === metric).map((item) => item.value);
      const p75Valor = percentil(valores, 75);
      p75[metric] = p75Valor;
      pior[metric] = valores.length > 0 ? Math.max(...valores) : null;
      amostras[metric] = valores.length;
      classificacao[metric] = classificar(metric, p75Valor);
      gravidade = Math.max(gravidade, PESO[classificacao[metric]]);
    });
    return { rota, p75, pior, amostras, classificacao, gravidade };
  });

  return resumo.sort(
    (a, b) => b.gravidade - a.gravidade || a.rota.localeCompare(b.rota),
  );
}

/** Formata o numero para exibir: segundos para LCP/INP, adimensional para CLS. */
export function formatarVital(metric: WebVitalMetric, valor: number | null): string {
  if (valor === null) return "—";
  if (metric === "CLS") return valor.toFixed(2).replace(".", ",");
  return (valor / 1000).toFixed(1).replace(".", ",") + " s";
}
