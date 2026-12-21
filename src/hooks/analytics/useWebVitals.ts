import { useSyncExternalStore } from "react";
import {
  assinarWebVitals,
  limparWebVitals,
  obterWebVitals,
  type WebVitalMedicao,
} from "@/lib/webVitalsMonitor";
import { resumirPorRota, type ResumoRota } from "@/lib/webVitalsResumo";

const VAZIO: WebVitalMedicao[] = [];

function assinar(ouvinte: () => void) {
  return assinarWebVitals(ouvinte);
}

function instantaneo(): WebVitalMedicao[] {
  return obterWebVitals().length === 0 ? VAZIO : obterWebVitals();
}

/** Lê, em tempo real, as Web Vitals medidas na sessao atual (etapa 175). */
export function useWebVitals(): { medicoes: WebVitalMedicao[]; resumo: ResumoRota[] } {
  const medicoes = useSyncExternalStore(assinar, instantaneo, instantaneo);
  return { medicoes, resumo: resumirPorRota(medicoes) };
}

export { limparWebVitals };
