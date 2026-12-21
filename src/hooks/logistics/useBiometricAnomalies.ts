import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Anomaly {
  id: string;
  level: 'info' | 'warn' | 'crit';
  cause: string;
  action: string;
  unit: string;
  time: string;
  vehicle_id: string;
  telemetry?: { bpm: number }[];
}

export function useBiometricAnomalies() {
  return useQuery({
    queryKey: ['biometric-anomalies'],
    queryFn: async (): Promise<Anomaly[]> => {
      const { data, error } = await supabase
        .from('bio_sync_telemetry')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(20);

      if (error) throw error;

      const leituras = data || [];

      // A sparkline tem de sair das leituras gravadas. Agrupa por veiculo e
      // monta a serie em ordem cronologica (a consulta vem decrescente).
      const seriesPorVeiculo = new Map<string, number[]>();
      for (const leitura of leituras) {
        const veiculo = String(leitura.vehicle_id || "");
        if (!veiculo) continue;
        const serie = seriesPorVeiculo.get(veiculo) || [];
        serie.unshift(Number(leitura.heart_rate) || 0);
        seriesPorVeiculo.set(veiculo, serie);
      }

      return leituras.map(entry => {
        const heartRate = Number(entry.heart_rate) || 0;
        return {
          id: entry.id,
          level: (() => { if (entry.severity === 'critical') { return 'crit'; } if (entry.severity === 'warning') { return 'warn'; } return 'info'; })(),
          cause: entry.cause || (heartRate > 100 ? 'Frequência Cardíaca Elevada' : 'Fadiga Detectada'),
          action: entry.suggested_action || (heartRate > 100 ? 'Solicitar Parada Imediata' : 'Monitoramento Reforçado'),
          unit: entry.vehicle_id || 'UNKNOWN',
          time: new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          vehicle_id: entry.vehicle_id || '',
          telemetry: (() => {
            const serie = seriesPorVeiculo.get(String(entry.vehicle_id || "")) || [];
            return serie.length > 1 ? serie.map(bpm => ({ bpm })) : undefined;
          })()
        };
      });
    },
    refetchInterval: 30000,
    refetchIntervalInBackground: false
  });
}
