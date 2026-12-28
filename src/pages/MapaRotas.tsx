/* Etapa 147: o no recebe role/tabIndex/handler por spread (ACIONAVEL ou propsLinha),
   que o jsx-a11y nao consegue provar; o comportamento existe e esta testado. */
/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable max-lines */
import { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Globe,
  Zap,
  Download,
  FileText,
  Clock,
  History,
  ChevronRight,
  X,
  Navigation,
  LocateFixed,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  useDeliveryRoutes,
  getStatusColor,
  getStatusLabel,
  type DeliveryRoute,
} from "@/hooks/logistics/useDeliveryRoutes";
import { MapboxMap, MapMarker } from "@/components/map";
import { escapeHtml } from "@/components/map/MapboxMap.helpers";
import { ClimaAtualCard } from "@/components/logistics/ClimaAtualCard";
import { useMapWeatherSync } from "@/hooks/logistics/useMapWeatherSync";
import { useFilters, FilterConfig } from "@/hooks/common/useFilters";
import { cn } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";
import { supabase } from "@/integrations/supabase/client";
import { exportToCSV, exportToPDF } from "@/lib/exportUtils";
import { CinematicHUD } from "@/components/map/CinematicHUD";
import { ErrorState } from "@/components/common/ErrorState";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ACIONAVEL, onKeyDownAcionavel } from "@/lib/cardAcionavel";

interface DeliveryPoint {
  id: string;
  address: string;
  status: string;
  lat?: number;
  lng?: number;
  geocoded?: boolean;
  order: number;
}

const EMPTY_ROUTES: DeliveryRoute[] = [];

const filterConfig: FilterConfig<DeliveryPoint> = {
  search: { fields: ["address"], placeholder: "Buscar endereço..." },
};

export default function MapaRotas() {
  const navigate = useNavigate();
  const deliveryRoutes = useDeliveryRoutes();
  const routes = deliveryRoutes?.data ?? EMPTY_ROUTES;

  const [showRouteLines] = useState(true);
  const [mapStyle] = useState<"dark" | "satellite">("dark");
  const [mapPitch] = useState(0);
  const [timeTravelValue, setTimeTravelValue] = useState(100);
  // Zonas vindas do produtor real (`sync-risk-zones` -> OpenWeather), já sem as
  // vencidas. Substituiu 2 zonas fixas em São Paulo que nunca representaram nada.
  const { riskZones: zonasClimaticas } = useMapWeatherSync();
  const riskZones = zonasClimaticas.map((z) => ({
    id: z.id,
    center: z.center,
    radius: z.radius,
    severity: z.severity === "critical" ? "high" : z.severity,
  }));
  const lastSync = deliveryRoutes?.dataUpdatedAt
    ? new Date(deliveryRoutes.dataUpdatedAt)
    : undefined;
  const isLiveData = timeTravelValue === 100;
  const atualizando = deliveryRoutes.isFetching || deliveryRoutes.isGeocoding;
  const [, setBioData] = useState<{
    heart_rate: number;
    fatigue_index: string;
  } | null>(null);
  const [logs, setLogs] = useState<
    {
      id: string;
      time: string;
      msg: string;
      type: "info" | "warn" | "crit";
      vehicle?: string | null;
      event_time: string;
    }[]
  >([]);
  const [vehicleFilter, setVehicleFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedLogTime, setSelectedLogTime] = useState<string | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    let query = supabase
      .from("nexus_tactical_logs")
      .select("*")
      .order("event_time", { ascending: false });

    if (timeTravelValue < 95) {
      const historyDate = new Date();
      historyDate.setMinutes(
        historyDate.getMinutes() - (100 - timeTravelValue),
      );
      const hourAgo = new Date(historyDate);
      hourAgo.setMinutes(hourAgo.getMinutes() - 30);
      query = query
        .lte("event_time", historyDate.toISOString())
        .gte("event_time", hourAgo.toISOString());
    } else {
      query = query.limit(50);
    }

    const { data } = await query;

    if (data) {
      setLogs(
        data.map((l) => ({
          id: l.id,
          time: new Date(l.event_time).toLocaleTimeString([], {
            hour12: false,
          }),
          event_time: l.event_time,
          msg: l.message,
          type: l.type as "info" | "warn" | "crit",
          vehicle: l.target_vehicle,
        })),
      );
    }
  }, [timeTravelValue]);

  useEffect(() => {
    // fetchLogs faz setState; roda depois do render.
    const timer = setTimeout(fetchLogs, 0);
    const channel = supabase
      .channel("tactical-logs")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "nexus_tactical_logs" },
        () => {
          if (timeTravelValue >= 95) fetchLogs();
        },
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [fetchLogs, timeTravelValue]);

  const bioAlertRules = async () => {
    const { data } = await supabase
      .from("bio_sync_alert_rules")
      .select("*")
      .limit(1)
      .maybeSingle();
    return data || { bpm_warning_threshold: 95, bpm_critical_threshold: 110 };
  };

  useEffect(() => {
    const fetchBio = async () => {
      const { data } = await supabase
        .from("bio_sync_telemetry")
        .select("*")
        .order("timestamp", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (data) {
        setBioData({
          heart_rate: data.heart_rate,
          fatigue_index: data.fatigue_index,
        });
        const rules = await bioAlertRules();

        if (rules && data.heart_rate > (rules.bpm_critical_threshold || 110)) {
          toast.error("BIOSYNC_CRITICAL: Limite excedido!", {
            description: `BPM: ${data.heart_rate} (Limite: ${rules.bpm_critical_threshold})`,
            className:
              "bg-red-500/90 border-red-500 text-foreground font-black",
            duration: 8000,
          });
        }
      }
    };
    fetchBio();
    const interval = setInterval(fetchBio, 5000);
    return () => clearInterval(interval);
  }, []);

  const points: DeliveryPoint[] = useMemo(
    () =>
      (routes || []).map((r, i) => ({
        id: r.id,
        address: r.endereco_entrega || "",
        status: r.status,
        lat: r.coordinates?.lat ?? r.latitude ?? undefined,
        lng: r.coordinates?.lng ?? r.longitude ?? undefined,
        geocoded: r.geocoded,
        order: i + 1,
      })),
    [routes],
  );

  const { filteredData } = useFilters(points, filterConfig);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) ?? null,
    [routes, selectedRouteId],
  );

  // `reGeocodeDelivery` existia no hook sem nenhum botao: entrega com endereco
  // corrigido (ou sem coordenada) ficava fora do mapa para sempre.
  const reGeocodingId = deliveryRoutes?.reGeocodingId ?? null;
  const recalcularCoordenadas = useCallback(
    async (entregaId: string) => {
      const ok = await deliveryRoutes?.reGeocodeDelivery(entregaId);
      if (ok) {
        toast.success("Coordenadas atualizadas", {
          description: "A entrega foi reposicionada no mapa.",
        });
      } else {
        toast.error("Não foi possível localizar o endereço", {
          description: "Confira o endereço da entrega e tente de novo.",
        });
      }
    },
    [deliveryRoutes],
  );

  // Sufixo " — Cidade/UF" do cliente da rota selecionada (extraído do JSX: ternário aninhado).
  const clienteLocalizacao = useMemo(() => {
    const cliente = selectedRoute?.cliente;
    if (!cliente) return "";
    if (!cliente.cidade) return "";
    return cliente.estado
      ? " — " + cliente.cidade + "/" + cliente.estado
      : " — " + cliente.cidade;
  }, [selectedRoute]);

  const handleMarkerClick = useCallback((id: string) => {
    setSelectedRouteId(id);
  }, []);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (vehicleFilter !== "all" && log.vehicle !== vehicleFilter)
        return false;
      if (typeFilter !== "all" && log.type !== typeFilter) return false;
      return true;
    });
  }, [logs, vehicleFilter, typeFilter]);

  const jumpToTime = (isoString: string) => {
    const eventDate = new Date(isoString);
    const now = new Date();
    const diffMin = Math.round((now.getTime() - eventDate.getTime()) / 60000);
    const newVal = Math.max(0, Math.min(100, 100 - diffMin));
    setTimeTravelValue(newVal);
    setSelectedLogTime(isoString);
    toast.info("TIME_TRAVEL: Sincronizando mapa", {
      description: `Saltando para ${new Date(isoString).toLocaleTimeString()}`,
    });
  };

  const handleExportCSV = () => {
    const dataToExport = filteredLogs.map((l) => ({
      Timestamp: l.time,
      Unidade: l.vehicle || "N/A",
      Tipo: l.type.toUpperCase(),
      Mensagem: l.msg,
    }));
    exportToCSV(
      dataToExport,
      `nexus_tactical_log_${vehicleFilter}_${new Date().toISOString()}`,
    );
    toast.success("LOG EXPORTADO", {
      description: "Filtros aplicados via Time-Travel e Veículo.",
    });
  };

  const handleExportPDF = async () => {
    const dataToExport = filteredLogs.map((l) => ({
      time: l.time,
      vehicle: l.vehicle || "N/A",
      type: l.type.toUpperCase(),
      msg: l.msg,
    }));
    await exportToPDF(
      dataToExport,
      ["time", "vehicle", "type", "msg"],
      `nexus_tactical_log_${new Date().toISOString()}`,
    );
    toast.success("LOG PDF GERADO", {
      description: "Relatório tático consolidado.",
    });
  };

  const mapMarkers: MapMarker[] = useMemo(
    () =>
      filteredData
        .filter((p) => p.lat && p.lng)
        .map((p) => ({
          id: p.id,
          lat: p.lat!,
          lng: p.lng!,
          // Anomalia sai do status real da entrega (`ocorrencia`), nao da
          // posicao da linha na lista — o `p.order % 5` marcava 20% dos pontos
          // em vermelho sem nenhum evento.
          isAnomaly: p.status === "ocorrencia",
          label: `#${p.order} — ${p.address}`,
          color: getStatusColor(p.status),
          // Balão com endereco e status da entrega. O stub `UNIT_<n>` que
          // sobrescrevia o popup padrao mostrava so o indice da linha.
          // Ficha #46: pino sem coordenada persistida fica no centro do estado
          // (`geocoded:false` em useDeliveryRoutes) — o balão precisa dizer que
          // a posição é aproximada, senão o pino parece o endereço real.
          popupHTML: `<div style="padding:14px;background:#000;border-radius:18px;border:1px solid rgba(255,255,255,0.1);box-shadow:0 16px 32px rgba(0,0,0,0.8);max-width:240px;">
            <div style="font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:1px;color:${getStatusColor(p.status)}">${escapeHtml(getStatusLabel(p.status))}</div>
            <div style="font-size:12px;font-weight:700;color:#fff;margin-top:6px;line-height:1.4">${escapeHtml(p.address || "Endereco nao informado")}</div>
            ${p.geocoded ? "" : `<div style="font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#f59e0b;margin-top:6px">Posição aproximada — endereço ainda não localizado</div>`}
          </div>`,
        })),
    [filteredData],
  );

  if (deliveryRoutes.isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-cyan-500 border-t-transparent" />
      </div>
    );
  }

  // Recarga que falha mantem o mapa na tela; o aviso fica abaixo do cabecalho.
  if (deliveryRoutes.isLoadingError) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <ErrorState
          title="Erro ao carregar rotas"
          description="Não foi possível carregar as rotas de entrega. Tente novamente em instantes."
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between px-4 py-6 bg-card/80 backdrop-blur-3xl rounded-[3rem] border border-border/50 shadow-2xl relative overflow-hidden group">
        <div className="space-y-4 relative z-10">
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-black text-foreground flex flex-col gap-1 tracking-tighter uppercase italic leading-none">
            <span className="text-cyan-500">Nexus</span>
            <span className="flex items-center gap-4">Tactical_Grid</span>
          </h1>
          <p className="text-muted-foreground text-xs font-bold uppercase tracking-[0.4em] flex items-center gap-3">
            <Globe className="w-3.5 h-3.5 text-cyan-500" /> SOBERANIA
            GEOESPACIAL 10/10
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="h-14 px-6 rounded-2xl border-border/50 bg-black/40 font-black uppercase tracking-widest text-xs gap-2 hover:bg-cyan-500/10 transition-all hover:scale-105"
            onClick={() => setTimeTravelValue(100)}
          >
            <Zap
              className={cn(
                "h-4 w-4",
                isLiveData
                  ? "text-cyan-500 animate-pulse"
                  : "text-muted-foreground",
              )}
            />{" "}
            {isLiveData ? "LIVE_GRID_ACTIVE" : "RESTORE_LIVE_SYNC"}
          </Button>
          <Button
            variant="outline"
            className="h-14 px-6 rounded-2xl border-border/50 bg-black/40 font-black uppercase tracking-widest text-xs gap-2 hover:bg-cyan-500/10"
            disabled={atualizando}
            onClick={() => void deliveryRoutes.refetchWithGeocoding()}
          >
            <RefreshCw
              className={cn(
                "h-4 w-4 text-cyan-500",
                atualizando && "animate-spin",
              )}
            />
            {atualizando ? "Atualizando..." : "Atualizar"}
          </Button>
        </div>
      </div>

      {deliveryRoutes.isRefetchError && (
        <p role="alert" className="px-4 text-sm font-bold text-destructive">
          Não foi possível atualizar as rotas. O mapa mostra os dados da última
          atualização que funcionou.
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 lg:grid-rows-[minmax(0,1fr)] gap-6 h-auto lg:h-[70vh]">
        <div className="lg:col-span-3 relative h-[60vh] min-h-[400px] lg:h-auto lg:min-h-0 rounded-[2.5rem] overflow-hidden border border-border/50 bg-black shadow-2xl group">
          <MapboxMap
            markers={mapMarkers}
            showRouteLines={showRouteLines}
            riskZones={riskZones}
            mapStyle={mapStyle}
            pitch={mapPitch}
            onMarkerClick={handleMarkerClick}
            className="h-full"
          />
          <CinematicHUD isLiveData={isLiveData} lastSync={lastSync} />
          {selectedRoute && (
            <div className="absolute top-4 right-4 z-40 w-72 max-h-[calc(100%-11rem)] rounded-2xl bg-black/90 backdrop-blur-xl border border-cyan-500/20 shadow-2xl overflow-y-auto">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-cyan-500/5">
                <div className="flex items-center gap-2">
                  <Navigation className="w-3.5 h-3.5 text-cyan-500" />
                  <span className="text-xs font-black text-cyan-500 uppercase tracking-widest">
                    Rota Selecionada
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRouteId(null)}
                  className="p-1 rounded-lg hover:bg-white/10 transition-colors text-muted-foreground hover:text-foreground"
                  aria-label="Fechar detalhes da rota"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-4 space-y-3">
                <div>
                  <p className="text-xs font-black text-muted-foreground uppercase tracking-widest">
                    Protocolo
                  </p>
                  <p className="text-sm font-black text-foreground uppercase italic">
                    {selectedRoute.numero_entrega}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-black text-muted-foreground uppercase tracking-widest">
                    Destino
                  </p>
                  <p className="text-xs text-foreground/80 font-bold leading-snug line-clamp-2 uppercase">
                    {selectedRoute.endereco_entrega}
                  </p>
                </div>
                {selectedRoute.cliente?.razao_social && (
                  <div>
                    <p className="text-xs font-black text-muted-foreground uppercase tracking-widest">
                      Cliente
                    </p>
                    <p className="text-xs text-foreground/70 font-bold line-clamp-1 uppercase">
                      {selectedRoute.cliente.razao_social}
                      {clienteLocalizacao}
                    </p>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">
                    Status
                  </span>
                  <Badge
                    variant="outline"
                    className="h-6 px-2 rounded-lg text-xs font-black uppercase border-border/50"
                    style={{ color: getStatusColor(selectedRoute.status) }}
                  >
                    {getStatusLabel(selectedRoute.status)}
                  </Badge>
                </div>
                {/* Só coordenada persistida: a de fallback é o centro do estado. */}
                <ClimaAtualCard
                  lat={
                    selectedRoute.geocoded
                      ? selectedRoute.coordinates?.lat
                      : null
                  }
                  lon={
                    selectedRoute.geocoded
                      ? selectedRoute.coordinates?.lng
                      : null
                  }
                />
                <Button
                  size="sm"
                  className="w-full h-10 rounded-xl font-black uppercase tracking-widest text-xs"
                  onClick={() => navigate(`/entregas/${selectedRoute.id}`)}
                >
                  <Navigation className="w-3.5 h-3.5" /> Abrir Tracking
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={reGeocodingId === selectedRoute.id}
                  className="w-full h-10 rounded-xl font-black uppercase tracking-widest text-xs border-border/50 text-foreground/80"
                  onClick={() => void recalcularCoordenadas(selectedRoute.id)}
                >
                  {reGeocodingId === selectedRoute.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="w-3.5 h-3.5" />
                  )}
                  {selectedRoute.geocoded
                    ? "Recalcular Coordenadas"
                    : "Localizar no Mapa"}
                </Button>
              </div>
            </div>
          )}
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 w-[85%] z-30">
            <div className="px-10 py-8 bg-black/80 backdrop-blur-3xl rounded-3xl border border-border/50 shadow-2xl space-y-6 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
                    <Clock className="w-4 h-4 text-cyan-500" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-cyan-500 uppercase tracking-widest">
                      Temporal_Shift
                    </p>
                    <p className="text-xs text-muted-foreground font-bold uppercase">
                      {isLiveData
                        ? "Tempo Real (Nexus_Prime)"
                        : "Restore_Point: " +
                          (lastSync?.toLocaleString() ?? "—")}
                    </p>
                  </div>
                </div>
                <Badge className="bg-cyan-500/10 text-cyan-500 border-cyan-500/20 font-black px-4 h-8 tracking-widest text-xs">
                  {timeTravelValue}%_SYNC
                </Badge>
              </div>
              <Slider
                value={[timeTravelValue]}
                onValueChange={(v) => setTimeTravelValue(v[0])}
                max={100}
                step={1}
                className="[&_[role=slider]]:h-8 [&_[role=slider]]:w-8 [&_[role=slider]]:border-4 [&_[role=slider]]:border-cyan-500 [&_[role=slider]]:bg-black"
              />
            </div>
          </div>
        </div>

        <div className="space-y-6 flex flex-col min-h-0">
          <Card className="flex-1 min-h-0 bg-black/60 backdrop-blur-xl border-border/50 rounded-[2rem] overflow-hidden flex flex-col">
            <CardHeader className="border-b border-border/50 bg-white/[0.02] space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <History className="w-5 h-5 text-cyan-500" />
                  <CardTitle className="text-sm font-black uppercase tracking-widest text-foreground">
                    Event_Timeline
                  </CardTitle>
                </div>
                <Badge
                  variant="outline"
                  className="text-xs font-black border-border/50 uppercase"
                >
                  {filteredLogs.length} LOGS
                </Badge>
              </div>

              <div className="flex gap-2">
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="h-8 bg-black/40 border-border/50 text-xs font-black uppercase tracking-widest">
                    <SelectValue placeholder="TIPO" />
                  </SelectTrigger>
                  <SelectContent className="bg-black border-border/50">
                    <SelectItem value="all">TODOS</SelectItem>
                    <SelectItem value="info">INFO</SelectItem>
                    <SelectItem value="warn">AVISO</SelectItem>
                    <SelectItem value="crit">CRÍTICO</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={vehicleFilter} onValueChange={setVehicleFilter}>
                  <SelectTrigger className="h-8 bg-black/40 border-border/50 text-xs font-black uppercase tracking-widest">
                    <SelectValue placeholder="VEÍCULO" />
                  </SelectTrigger>
                  <SelectContent className="bg-black border-border/50">
                    <SelectItem value="all">FROTA_TOTAL</SelectItem>
                    {Array.from(
                      new Set(logs.map((l) => l.vehicle).filter(Boolean)),
                    ).map((v) => (
                      <SelectItem key={v} value={v!}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="p-0 flex-1 overflow-y-auto">
              <div className="divide-y divide-white/5">
                {filteredLogs.map((log) => (
                  // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
                  <div
                    key={log.id}
                    className={cn(
                      "p-4 hover:bg-muted/50 transition-colors cursor-pointer group relative",
                      selectedLogTime === log.event_time &&
                        "bg-cyan-500/10 border-l-2 border-l-cyan-500",
                    )}
                    onClick={() => jumpToTime(log.event_time)}
                    {...ACIONAVEL}
                    aria-label={`Ir para o evento ${log.event_time}`}
                    onKeyDown={onKeyDownAcionavel(() =>
                      jumpToTime(log.event_time),
                    )}
                  >
                    <div className="flex gap-4">
                      <div
                        className={cn(
                          "w-1 h-full absolute left-0 top-0",
                          (log.type === "crit" && "bg-rose-500") ||
                            (log.type === "warn" && "bg-amber-500") ||
                            "bg-cyan-500/20",
                        )}
                      />
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-muted-foreground uppercase tracking-tighter">
                            {log.time}
                          </span>
                          {log.type === "crit" && (
                            <div className="flex items-center gap-1">
                              <div className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shadow-[0_0_8px_#f43f5e]" />
                              <span className="text-xs font-black text-rose-500 uppercase">
                                Critical
                              </span>
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-foreground/80 font-bold leading-tight line-clamp-2 uppercase group-hover:text-foreground transition-colors tracking-tight">
                          {log.msg}
                        </p>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className="text-xs font-black py-0 px-2 bg-muted/50 border-border/50"
                          >
                            {log.vehicle || "GLOBAL"}
                          </Badge>
                          <div className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity">
                            <ChevronRight className="w-3 h-3 text-cyan-500" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-4">
            <Button
              variant="outline"
              className="h-20 rounded-2xl border-border/50 bg-black/40 flex-col gap-2 hover:bg-muted/50"
              onClick={handleExportCSV}
            >
              <Download className="w-4 h-4 text-cyan-500" />{" "}
              <span className="text-xs font-black uppercase tracking-[0.2em] text-foreground/60">
                Export_CSV
              </span>
            </Button>
            <Button
              variant="outline"
              className="h-20 rounded-2xl border-border/50 bg-black/40 flex-col gap-2 hover:bg-muted/50"
              onClick={handleExportPDF}
            >
              <FileText className="w-4 h-4 text-cyan-500" />{" "}
              <span className="text-xs font-black uppercase tracking-[0.2em] text-foreground/60">
                Export_PDF
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
