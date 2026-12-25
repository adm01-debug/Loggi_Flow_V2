import { useState } from "react";
import { todayISO } from "@/lib/formatters";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Info } from "lucide-react";
import { TelemetriaCabecalho } from "@/components/admin/TelemetriaCabecalho";
import { RealtimeStatus } from "@/components/common/RealtimeStatus";
import { SystemPulse } from "@/components/layout/SystemPulse";
import { TelemetriaAbas } from "@/components/admin/TelemetriaAbas";
import { TelemetriaFiltros } from "@/components/admin/TelemetriaFiltros";
import { TelemetryCharts } from "@/components/admin/telemetry/TelemetryCharts";
import { DORAMetrics } from "@/components/admin/DORAMetrics";
import { PostMortemDashboard } from "@/features/incidents/components/PostMortemDashboard";
import { TelemetryStatsCards } from "./admin-telemetria/TelemetryStatsCards";
import { TelemetryTopOffenders } from "./admin-telemetria/TelemetryTopOffenders";
import {
  TelemetryTable,
  type TelemetryRow,
} from "./admin-telemetria/TelemetryTable";
import { TelemetryViewer } from "@/components/admin/TelemetryViewer";
import { BioSyncConfig } from "@/components/admin/telemetry/BioSyncConfig";
import { NavegacaoIndicadores } from "@/features/telemetria/NavegacaoIndicadores";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { CHAVES_CONSULTA } from "@/lib/chavesDeConsulta";
import { QUERY_REFETCH_INTERVAL, QUERY_STALE_TIME } from "@/lib/queryConfig";

type SeverityFilter = "all" | "slow" | "very_slow" | "error";
type TimeFilter = "1h" | "6h" | "24h" | "7d" | "custom";

export default function AdminTelemetriaPage() {
  const { confirm } = useConfirm();

  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");

  const [timeFilter, setTimeFilter] = useState<TimeFilter>("24h");
  const [customDateFrom, setCustomDateFrom] = useState<Date | undefined>();
  const [customDateTo, setCustomDateTo] = useState<Date | undefined>();

  const getTimeThreshold = (): { from: string; to: string } => {
    const now = new Date();
    const to = now.toISOString();
    if (timeFilter === "custom" && customDateFrom) {
      const fromDate = new Date(customDateFrom);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = customDateTo ? new Date(customDateTo) : new Date();
      toDate.setHours(23, 59, 59, 999);
      return { from: fromDate.toISOString(), to: toDate.toISOString() };
    }
    const msMap: Record<string, number> = {
      "1h": 3600000,
      "6h": 21600000,
      "24h": 86400000,
      "7d": 604800000,
    };
    const ms = msMap[timeFilter] || 86400000;
    return { from: new Date(now.getTime() - ms).toISOString(), to };
  };

  const {
    data: rows = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<TelemetryRow[]>({
    queryKey: [
      CHAVES_CONSULTA.TELEMETRIA_CONSULTAS,
      severityFilter,
      timeFilter,
      customDateFrom?.toISOString(),
      customDateTo?.toISOString(),
    ],
    queryFn: async () => {
      const { from, to } = getTimeThreshold();
      let query = supabase
        .from("query_telemetry")
        .select("*")
        .gte("created_at", from)
        .lte("created_at", to)
        .order("created_at", { ascending: false })
        .limit(500);
      if (severityFilter !== "all")
        query = query.eq("severity", severityFilter);
      const { data, error } = await query;
      if (error) throw error;
      return (data as unknown as TelemetryRow[]) || [];
    },
    refetchInterval: QUERY_REFETCH_INTERVAL.NOTIFICATIONS,
    refetchIntervalInBackground: false,
    staleTime: QUERY_STALE_TIME.REALTIME,
  });

  const handleCleanup = () => {
    // Etapa 072: limpeza em massa nao pode sair com um clique.
    confirm({
      title: "Limpar telemetria antiga",
      description:
        "Todos os registros de telemetria com mais de 7 dias serão excluídos. Esta ação não pode ser desfeita.",
      confirmText: "Limpar",
      cancelText: "Cancelar",
      type: "danger",
      verb: "Limpar",
      onConfirm: async () => {
        const threshold = new Date(
          Date.now() - 7 * 24 * 60 * 60 * 1000,
        ).toISOString();
        const { error } = await supabase
          .from("query_telemetry")
          .delete()
          .lt("created_at", threshold);
        if (error) toast.error("Erro ao limpar dados antigos");
        else {
          toast.success("Dados com mais de 7 dias removidos");
          refetch();
        }
      },
    });
  };

  const handleExportCSV = () => {
    if (rows.length === 0) {
      toast.error("Nenhum dado para exportar");
      return;
    }
    const headers = [
      "Data/Hora",
      "Operação",
      "Tabela/RPC",
      "Duração (ms)",
      "Severidade",
      "Registros",
      "Limit",
      "Offset",
      "Count Mode",
      "Erro",
    ];
    const csvRows = rows.map((r) => [
      new Date(r.created_at).toLocaleString("pt-BR"),
      r.operation,
      r.rpc_name || r.table_name || "-",
      r.duration_ms,
      r.severity,
      r.record_count ?? "-",
      r.query_limit ?? "-",
      r.query_offset ?? "-",
      r.count_mode ?? "-",
      `"${(r.error_message || "").replace(/"/g, '""')}"`,
    ]);
    const csvContent = [
      headers.join(";"),
      ...csvRows.map((r) => r.join(";")),
    ].join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `telemetria_${todayISO()}_${timeFilter}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exportado!");
  };

  const handleExportPDF = async () => {
    if (rows.length === 0) {
      toast.error("Nenhum dado");
      return;
    }
    try {
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });
      doc.setFontSize(16);
      doc.text("Telemetria de Queries", 14, 15);
      doc.setFontSize(9);
      doc.text(`${rows.length} registros`, 14, 22);
      autoTable(doc, {
        head: [
          [
            "Data",
            "Op",
            "Tabela",
            "Duração",
            "Sev",
            "Records",
            "Limit",
            "Offset",
            "Count",
            "Erro",
          ],
        ],
        body: rows.map((r) => [
          new Date(r.created_at).toLocaleString("pt-BR"),
          r.operation,
          r.rpc_name || r.table_name || "-",
          `${r.duration_ms}ms`,
          r.severity,
          String(r.record_count ?? "-"),
          String(r.query_limit ?? "-"),
          String(r.query_offset ?? "-"),
          r.count_mode ?? "-",
          (r.error_message || "-").substring(0, 60),
        ]),
        startY: 28,
        styles: { fontSize: 7, cellPadding: 1.5 },
        headStyles: { fillColor: [41, 37, 36] },
      });
      doc.save(
        `telemetria_${todayISO()}_${timeFilter}.pdf`,
      );
      toast.success("PDF exportado!");
    } catch {
      toast.error("Erro ao gerar PDF");
    }
  };

  const verySlow = rows.filter((r) => r.severity === "very_slow").length;
  const slow = rows.filter((r) => r.severity === "slow").length;
  const errors = rows.filter((r) => r.severity === "error").length;
  const avgDuration =
    rows.length > 0
      ? Math.round(rows.reduce((s, r) => s + r.duration_ms, 0) / rows.length)
      : 0;

  const tableStats = new Map<
    string,
    { count: number; totalMs: number; maxMs: number }
  >();
  for (const r of rows) {
    const key = r.rpc_name || r.table_name || "unknown";
    const prev = tableStats.get(key) || { count: 0, totalMs: 0, maxMs: 0 };
    tableStats.set(key, {
      count: prev.count + 1,
      totalMs: prev.totalMs + r.duration_ms,
      maxMs: Math.max(prev.maxMs, r.duration_ms),
    });
  }
  const topOffenders = [...tableStats.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 8);

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      <TelemetriaCabecalho
        semRegistros={rows.length === 0}
        recarregando={isRefetching}
        onExportCSV={handleExportCSV}
        onExportPDF={handleExportPDF}
        onLimpar={handleCleanup}
        onAtualizar={() => refetch()}
      />
      {/* E004: conexao em tempo real e pulso do sistema sairam do cabecalho global. */}
      <div className="flex flex-wrap items-center gap-4">
        <RealtimeStatus />
        <SystemPulse />
      </div>

      <Tabs defaultValue="database" className="space-y-4">
        <TelemetriaAbas />

        <TabsContent value="database" className="space-y-6">
          <TelemetryStatsCards
            verySlow={verySlow}
            slow={slow}
            errors={errors}
            avgDuration={avgDuration}
          />
          <TelemetryTopOffenders topOffenders={topOffenders} />
          <TelemetryCharts rows={rows} timeFilter={timeFilter} />

          <TelemetriaFiltros
            severidade={severityFilter}
            onSeveridade={(v) => setSeverityFilter(v as SeverityFilter)}
            periodo={timeFilter}
            onPeriodo={(v) => setTimeFilter(v as TimeFilter)}
            de={customDateFrom}
            ate={customDateTo}
            onDe={setCustomDateFrom}
            onAte={setCustomDateTo}
            total={rows.length}
          />

          <TelemetryTable rows={rows} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="biosync" className="space-y-6">
          <BioSyncConfig />
        </TabsContent>

        <TabsContent value="navegacao" className="space-y-6">
          <NavegacaoIndicadores />
        </TabsContent>

        <TabsContent value="application" className="space-y-6">
          <div className="flex flex-col gap-4">
            <div className="p-4 rounded-lg bg-info/5 border border-info/20 text-sm text-muted-foreground">
              <p className="flex items-center gap-2 font-medium text-foreground mb-1">
                <Info className="h-4 w-4" />
                Logs de Telemetria da Aplicação
              </p>
              Rastreamento proativo de erros no frontend, exceções de integração
              e eventos críticos do sistema capturados em tempo real.
            </div>
            <TelemetryViewer />
          </div>
        </TabsContent>
        <TabsContent value="devops" className="space-y-6">
          <DORAMetrics />
        </TabsContent>
        <TabsContent value="incidents" className="space-y-6">
          <PostMortemDashboard />
        </TabsContent>
      </Tabs>
    </div>
  );
}
