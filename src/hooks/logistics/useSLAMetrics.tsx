import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useSLAMetrics() {
  return useQuery({
    queryKey: ["sla-metrics"],
    queryFn: async () => {
      // Fetch performance metrics from the new table
      const { data: metrics, error: metricsError } = await supabase
        .from("performance_metrics")
        .select("*")
        .order("period_end", { ascending: false });

      if (metricsError) throw metricsError;

      // Also fetch pending SLA alerts
      const { data: alerts, error: alertsError } = await supabase
        .from("sla_alerts")
        .select("*")
        .is("resolved_at", null)
        .order("created_at", { ascending: false });

      if (alertsError) throw alertsError;

      // Nome real da transportadora, em vez de `Entity 1a2b3c4d`. Uma consulta
      // só, com os ids que apareceram nas métricas (ficha 09-03).
      const carrierIds = [
        ...new Set(
          metrics
            .filter((m) => m.entity_type === "carrier")
            .map((m) => m.entity_id),
        ),
      ];
      const nomePorId = new Map<string, string>();
      if (carrierIds.length > 0) {
        const { data: transportadoras } = await supabase
          .from("transportadoras_publicas")
          .select("id, nome_fantasia")
          .in("id", carrierIds);
        for (const t of transportadoras ?? []) {
          if (t.id && t.nome_fantasia) nomePorId.set(t.id, t.nome_fantasia);
        }
      }

      // Aggregating for dashboard
      const totalEntregas = metrics.reduce(
        (acc, m) => acc + (m.total_freights || 0),
        0,
      );
      const deliveriesOnTime = metrics.reduce(
        (acc, m) => acc + (m.on_time_deliveries || 0),
        0,
      );
      const deliveriesLate = metrics.reduce(
        (acc, m) => acc + (m.late_deliveries || 0),
        0,
      );
      const avgLeadTime =
        metrics.length > 0
          ? metrics.reduce(
              (acc, m) => acc + Number(m.average_lead_time_hours || 0),
              0,
            ) / metrics.length
          : 0;

      const taxaOTIF =
        totalEntregas > 0 ? (deliveriesOnTime / totalEntregas) * 100 : 0;

      // Group by entity for transportadoras
      const carriers = metrics.filter((m) => m.entity_type === "carrier");
      const performancePorTransportadora = carriers.map((c) => ({
        // `Transportadora removida` em vez de um id picado: a métrica pode
        // sobreviver à exclusão lógica da transportadora.
        nome: nomePorId.get(c.entity_id) ?? "Transportadora removida",
        totalEntregas: c.total_freights,
        taxaOTIF: Number(c.sla_compliance_rate || 0),
      }));

      // Tendência semanal real: agrupa as métricas por período (period_end) e
      // devolve a taxa de OTIF de cada um, do mais antigo para o mais recente.
      // Era `[]` fixo, então todo gráfico de tendência vinha vazio.
      const porPeriodo = new Map<string, { total: number; noPrazo: number }>();
      for (const m of metrics) {
        const chave = m.period_end;
        if (!chave) continue;
        const atual = porPeriodo.get(chave) ?? { total: 0, noPrazo: 0 };
        atual.total += m.total_freights || 0;
        atual.noPrazo += m.on_time_deliveries || 0;
        porPeriodo.set(chave, atual);
      }
      const tendenciaSemanal = [...porPeriodo.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        // Mesma forma que SLADashboard.tsx:30-34 já espera (`data`, `total`,
        // `taxaOTIF`): a tela do gráfico de tendência existia pronta e só
        // recebia lista vazia.
        .map(([periodo, v]) => ({
          data: periodo,
          total: v.total,
          taxaOTIF: v.total > 0 ? (v.noPrazo / v.total) * 100 : 0,
        }));

      return {
        totalEntregas,
        entregasNoPrazo: deliveriesOnTime,
        entregasAtrasadas: deliveriesLate,
        tempoMedioEntrega: avgLeadTime,
        taxaOTIF,
        performancePorTransportadora,
        alerts,
        tendenciaSemanal,
      };
    },
  });
}
