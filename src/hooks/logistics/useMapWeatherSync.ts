import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { uniqueChannelName } from "@/lib/realtimeChannel";

export interface RiskZone {
  id: string;
  center: [number, number];
  radius: number;
  severity: "low" | "medium" | "high" | "critical";
  cause?: string;
  action?: string;
}

/**
 * ATENCAO: apesar do nome, este hook NAO busca clima (nenhuma chamada a
 * OpenWeather/get-weather-data). Ele so le a tabela `risk_zones` e assina os
 * INSERTs dela.
 *
 * Sem consumidor hoje: `LogisticsMapWidget` chamava o hook e descartava o
 * retorno, pagando um canal realtime por aba sem desenhar nada (removido).
 * Medido em 2026-12-02 no banco oficial: `risk_zones` tem 0 linhas e so a
 * policy de SELECT ("Users can view risk zones"), ou seja, nenhum caminho de
 * INSERT pelo app e nenhuma edge function escreve nela. Enquanto nao existir
 * esse produtor, qualquer camada no mapa fica vazia para sempre.
 * Detalhe e proximos passos: docs/pendencias/05-09-openweather.md.
 */
export function useMapWeatherSync() {
  const [riskZones, setRiskZones] = useState<RiskZone[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchRiskZones = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("risk_zones")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (data) {
        setRiskZones(
          data.map((z) => ({
            id: z.id,
            center: [z.center_lng, z.center_lat] as [number, number],
            radius: z.radius,
            severity: (z.severity ?? "low") as
              "low" | "medium" | "high" | "critical",
            cause: z.cause || undefined,
            action: z.suggested_action || undefined,
          })),
        );
      }
    } catch (err) {
      console.error("Error fetching risk zones:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Nome unico por instancia: o nome fixo anterior fazia a segunda montagem
  // do hook perder os INSERTs de zonas de risco (achado R-09).
  const [canalZonas] = useState(() => uniqueChannelName("risk-zones-changes"));

  useEffect(() => {
    // O fetch e a primeira coisa que muda estado; disparado no timer para nao
    // chamar setState sincrono no corpo do efeito.
    const disparo = setTimeout(() => {
      void fetchRiskZones();
    }, 0);

    // Subscribe to new risk zones
    const channel = supabase
      .channel(canalZonas)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "risk_zones" },
        () => {
          fetchRiskZones();
        },
      )
      .subscribe();

    return () => {
      clearTimeout(disparo);
      supabase.removeChannel(channel);
    };
  }, [canalZonas]);

  return { riskZones, isLoading, refetch: fetchRiskZones };
}
