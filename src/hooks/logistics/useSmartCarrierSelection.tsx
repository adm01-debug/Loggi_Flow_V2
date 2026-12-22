import { useState, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useTelemetry } from "@/hooks/analytics/useTelemetry";
import { invokeEdge } from "@/lib/edgeClient";

export interface CarrierRecommendation {
  id: string;
  nome: string;
  scorePerformance: number;
  prazoDias: number;
  /** Etapa 162: prazo que a transportadora prometeu na cotacao. */
  prazoPrometido?: number;
  /** Etapa 162: prazo corrigido pelo desvio medio do historico. */
  prazoRealMedio?: number | null;
  valorTotal: number;
  precoPorKg: number;
  taxaFixa: number;
  onTimeRate: number | null;
  totalEntregas: number;
  regiao: string;
  /** Etapa 159: "real" veio da API agora, "tabela" e preco de tabela. */
  fonte?: "real" | "tabela";
  rank: number;
  aiReason: string;
  confidence: number;
}

/** Etapa 156: transportadora barrada por restricao, com o motivo legivel. */
export interface CarrierDescartada {
  carrierId: string;
  nome: string;
  custo: number;
  prazoDias: number;
  fonte: "real" | "tabela";
  motivo: string;
}

/** Etapa 159: cotacao real que falhou e caiu para a tabela, com motivo legivel. */
export interface CarrierComFalha {
  carrierId: string;
  nome: string;
  motivo: string;
}

export interface SmartSelectionResult {
  success: boolean;
  recommendations: CarrierRecommendation[];
  descartadas?: CarrierDescartada[];
  falhasCotacao?: CarrierComFalha[];
  /** Etapa 157: regras que a edge aplicou nesta analise. */
  regrasAplicadas?: string[];
  generalAnalysis?: string;
  analysisType?: "ai" | "algorithmic";
  error?: string;
}

import type { RegrasPreferenciaPayload } from "@/lib/regrasPreferencia";

export interface SmartSelectionRequest {
  estado_destino: string;
  peso_kg: number;
  urgencia?: "baixa" | "normal" | "alta" | "urgente";
  tipo_carga?: string;
  /** Etapa 157: preferencias do cliente/produto aplicadas na edge. */
  regras?: RegrasPreferenciaPayload;
}

export const useSmartCarrierSelection = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<SmartSelectionResult | null>(null);
  const { logTelemetry } = useTelemetry();
  const cacheRef = useRef<{
    [key: string]: { data: SmartSelectionResult; timestamp: number };
  }>({});
  const CACHE_TTL = 1000 * 60 * 10; // 10 minutos de cache para recomendações fixas

  const analyzeCarriers = useCallback(
    async (request: SmartSelectionRequest, forceRefresh = false) => {
      const cacheKey = JSON.stringify(request);

      if (
        !forceRefresh &&
        cacheRef.current[cacheKey] &&
        Date.now() - cacheRef.current[cacheKey].timestamp < CACHE_TTL
      ) {
        const cached = cacheRef.current[cacheKey].data;
        setResult(cached);
        return cached;
      }

      setIsLoading(true);
      setResult(null);

      try {
        const data = await invokeEdge("smart-carrier-selection", request);

        if (error) {
          toast.error("Erro ao analisar transportadoras");
          const errorResult: SmartSelectionResult = {
            success: false,
            recommendations: [],
            error: error.message,
          };
          setResult(errorResult);
          return errorResult;
        }

        if (data.success) {
          toast.success(
            data.analysisType === "ai"
              ? "Análise IA concluída!"
              : "Análise concluída!",
          );
        } else if (data.message) {
          toast.info(data.message);
        }

        const selectionResult = data as SmartSelectionResult;
        setResult(selectionResult);

        // Armazenar no cache
        cacheRef.current[cacheKey] = {
          data: selectionResult,
          timestamp: Date.now(),
        };

        logTelemetry({
          severity: "info",
          category: "carrier_selection",
          message: "Seleção inteligente de transportadora realizada",
          metadata: {
            request,
            result_count: selectionResult.recommendations?.length,
            type: selectionResult.analysisType,
          },
        });

        return selectionResult;
      } catch (err) {
        toast.error("Erro ao processar seleção inteligente");
        const errorResult: SmartSelectionResult = {
          success: false,
          recommendations: [],
          error: (err as Error).message,
        };
        setResult(errorResult);
        return errorResult;
      } finally {
        setIsLoading(false);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [logTelemetry],
  );

  const clearResult = () => {
    setResult(null);
  };

  return {
    isLoading,
    result,
    analyzeCarriers,
    clearResult,
  };
};
