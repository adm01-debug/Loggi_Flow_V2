import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { uniqueChannelName } from "@/lib/realtimeChannel";
import { log } from "@/utils/logSeguro";

export interface RiskZone {
  id: string;
  center: [number, number];
  radius: number;
  severity: "low" | "medium" | "high" | "critical";
  cause?: string;
  action?: string;
  expiresAt: string | null;
}

/**
 * Zonas de risco que o produtor (`sync-risk-zones`, cron `risk-zones-sync`)
 * grava a partir do clima real do OpenWeather nos pontos das rotas abertas.
 *
 * O nome do hook é histórico — ele NÃO chama o OpenWeather; lê `risk_zones` e
 * assina os INSERTs. Zona vencida (`expires_at` no passado) não entra na lista.
 * Detalhe: docs/pendencias/05-09-openweather.md.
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
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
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
            expiresAt: z.expires_at ?? null,
          })),
        );
      }
    } catch (err) {
      log.error("Error fetching risk zones:", err);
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
