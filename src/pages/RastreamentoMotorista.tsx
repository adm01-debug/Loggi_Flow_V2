import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Navigation,
  Truck,
  Phone,
  RefreshCw,
  Loader2,
  Radio,
} from "lucide-react";
import { useLalamoveTracking } from "@/hooks/logistics/useLalamoveTracking";
import { useRealtime } from "@/hooks/data/useRealtime";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { MapaUtilizavel } from "@/components/common/MapaUtilizavel";
import { Marker, NavigationControl } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  FalhaRastreio,
  LinhaTrajeto,
  MapaDoTrajeto,
  PosicoesGravadas,
} from "@/components/logistics/TrajetoMotorista";
import { montarTrajeto } from "@/lib/trajetoMotorista";

export default function RastreamentoMotorista() {
  const [selectedOrder, setSelectedOrder] = useState<string>("");
  const {
    driverLocation,
    orderDetails,
    isLoading,
    isTracking,
    rastreioAtivo,
    startTracking,
    stopTracking,
    refetchDriverLocation,
    error,
    locationHistory,
    savedHistory,
    isLoadingHistory,
    historyError,
    refetchSavedHistory,
  } = useLalamoveTracking(selectedOrder || null);
  // "Parar Live" precisa segurar o inicio automatico abaixo.
  const [parado, setParado] = useState(false);

  // Fetch orders from coletas table
  interface ColetaWithFornecedor {
    id: string;
    numero_coleta: string;
    codigo_rastreamento: string | null;
    fornecedor: { razao_social: string } | null;
  }

  const { data: orders = [], refetch: refetchOrders } = useQuery({
    queryKey: ["lalamove-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("coletas")
        .select(
          "id, numero_coleta, codigo_rastreamento, fornecedor:fornecedores(razao_social)",
        )
        .is("deleted_at", null)
        .eq("tipo_coleta", "lalamove")
        .not("codigo_rastreamento", "is", null)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (
        (data as unknown as ColetaWithFornecedor[])?.map((c) => ({
          id: c.codigo_rastreamento || c.id,
          cliente: c.fornecedor?.razao_social || c.numero_coleta,
        })) || []
      );
    },
  });

  // Referencia estavel: esta tela ja renderiza em ciclo curto (setInterval de 10s),
  // entao arrow inline aqui reassina o canal sem parar (contrato no hook).
  const onColetaTracking = useCallback(() => {
    refetchOrders();
  }, [refetchOrders]);

  // `coletas` não está na publication supabase_realtime: sem o `onPoll` a tela
  // nunca atualizava sozinha (ficha 09-04).
  useRealtime({
    table: "coletas",
    onUpdate: onColetaTracking,
    onPoll: onColetaTracking,
  });

  useEffect(() => {
    if (selectedOrder && !isTracking && rastreioAtivo && !parado) {
      startTracking();
    }
  }, [selectedOrder, isTracking, rastreioAtivo, parado, startTracking]);

  const selecionarPedido = (pedido: string) => {
    setSelectedOrder(pedido);
    setParado(false);
  };

  const alternarLive = () => {
    if (isTracking) {
      setParado(true);
      stopTracking();
      return;
    }
    setParado(false);
    // Vindo de "parado", o inicio automatico religa; aqui so a falha anterior.
    if (!parado) startTracking();
  };

  const tentarDeNovo = () => {
    // Parado, so reconsulta: quem religa o acompanhamento e "Iniciar Live".
    if (isTracking || parado) refetchDriverLocation();
    else startTracking();
  };

  const driver = driverLocation || {
    name: "",
    phone: "",
    plateNumber: "",
    coordinates: { lat: 0, lng: 0 },
  };
  const location = driverLocation?.coordinates || { lat: 0, lng: 0 };
  const status = orderDetails?.status || "unknown";
  const trajeto = montarTrajeto(savedHistory, locationHistory);
  const temPosicao = location.lat !== 0;
  const centro = temPosicao ? location : trajeto[trajeto.length - 1];

  const statusColors: Record<string, string> = {
    em_rota: "bg-primary",
    coletando: "bg-warning",
    entregando: "bg-success",
    aguardando: "bg-muted",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
        <div className="space-y-2">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white flex items-center gap-4 tracking-tighter uppercase italic">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-info to-info/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
              <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-white/10 shadow-2xl transition-transform hover:scale-110">
                <Navigation className="w-8 h-8 sm:w-10 sm:h-10 text-info animate-pulse" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="drop-shadow-2xl">Telemetria Viva</span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-info/10 border border-info/20">
                  <div className="w-2 h-2 rounded-full bg-info animate-ping" />
                  <span className="text-xs font-black text-info uppercase tracking-[0.3em]">
                    Driver_Monitor_Nexus
                  </span>
                </div>
                <span className="text-xs font-black text-muted-foreground uppercase tracking-[0.5em]">
                  LAST MILE • REAL-TIME TRACKING
                </span>
              </div>
            </div>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={selectedOrder} onValueChange={selecionarPedido}>
            <SelectTrigger className="w-56 h-14 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl font-black uppercase tracking-widest text-xs">
              <SelectValue placeholder="Selecione pedido" />
            </SelectTrigger>
            <SelectContent className="rounded-2xl border-white/10 bg-black/90 backdrop-blur-xl">
              {(orders || []).map((o) => (
                <SelectItem
                  key={o.id}
                  value={o.id}
                  className="text-xs font-bold"
                >
                  #{o.id.slice(0, 8)} - {o.cliente}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant={isTracking ? "destructive" : "default"}
            size="lg"
            disabled={!rastreioAtivo || !selectedOrder || isLoading}
            onClick={alternarLive}
            className="h-14 px-8 rounded-2xl font-black uppercase tracking-widest text-xs gap-3 transition-all shadow-lg"
          >
            <Radio className={cn("w-4 h-4", isTracking && "animate-pulse")} />
            {isTracking ? "Parar Live" : "Iniciar Live"}
          </Button>
          <Button
            variant="outline"
            size="lg"
            disabled={!rastreioAtivo}
            onClick={() => refetchDriverLocation?.()}
            className="h-14 w-14 p-0 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl"
          >
            <RefreshCw className="w-4 h-4 text-primary" />
          </Button>
        </div>
      </div>
      {!rastreioAtivo && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
          Rastreamento Lalamove desativado em Configurações: nenhuma consulta de
          posição é enviada e nada é gravado. O histórico já salvo continua
          visível.
        </div>
      )}
      {error && selectedOrder && rastreioAtivo && (
        <FalhaRastreio
          erro={error}
          comPosicao={!!driverLocation}
          onTentarDeNovo={tentarDeNovo}
        />
      )}
      {selectedOrder ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <MapaUtilizavel className="lg:col-span-2 card-base p-0 h-[60vh] min-h-[320px] max-h-[520px] lg:h-auto lg:min-h-[500px] lg:max-h-none overflow-hidden relative border-none bg-black">
            {(() => {
              if (isLoading) {
                return (
                  <div className="absolute inset-0 flex items-center justify-center bg-muted/20 backdrop-blur-sm z-10">
                    <Loader2 className="w-10 h-10 animate-spin text-primary" />
                  </div>
                );
              }
              if (centro) {
                return (
                  <MapaDoTrajeto
                    // Remonta na 1a posicao ao vivo: o centro so vale na montagem.
                    key={`${selectedOrder}:${temPosicao}`}
                    initialViewState={{
                      latitude: centro.lat,
                      longitude: centro.lng,
                      zoom: 14,
                    }}
                  >
                    <LinhaTrajeto pontos={trajeto} />
                    {temPosicao && (
                      <Marker
                        latitude={location.lat}
                        longitude={location.lng}
                        anchor="bottom"
                      >
                        <div className="relative">
                          <div className="absolute -inset-4 bg-primary/20 rounded-full animate-ping" />
                          <div className="relative p-2 rounded-full bg-primary border-2 border-white shadow-lg">
                            <Truck className="w-5 h-5 text-white" />
                          </div>
                        </div>
                      </Marker>
                    )}
                    <NavigationControl position="top-right" />

                    {temPosicao && (
                      <div className="absolute bottom-4 left-4 right-4 bg-black/80 backdrop-blur-xl border border-white/10 p-3 rounded-xl z-20 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
                            <Radio className="w-4 h-4 text-primary animate-pulse" />
                          </div>
                          <div>
                            <p className="text-xs font-black text-primary uppercase tracking-widest">
                              {isTracking && !error
                                ? "Sinal de Telemetria Ativo"
                                : "Última posição conhecida"}
                            </p>
                            <p className="text-xs font-bold text-white uppercase truncate max-w-[150px] md:max-w-none">
                              Lat: {location.lat.toFixed(5)} • Lng:{" "}
                              {location.lng.toFixed(5)}
                            </p>
                          </div>
                        </div>
                        {isTracking && (
                          <Badge
                            variant="outline"
                            className="bg-destructive/10 text-destructive border-destructive/30 animate-pulse uppercase text-xs font-black"
                          >
                            LIVE
                          </Badge>
                        )}
                      </div>
                    )}
                  </MapaDoTrajeto>
                );
              }
              return (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-4">
                  <Navigation className="w-16 h-16 opacity-20" />
                  <div className="text-center">
                    <p className="font-bold uppercase tracking-widest text-sm">
                      Aguardando coordenadas...
                    </p>
                    <p className="text-xs opacity-50">
                      Integração Lalamove API 2.0
                    </p>
                  </div>
                </div>
              );
            })()}
          </MapaUtilizavel>
          <div className="space-y-4">
            <div className="card-base p-4">
              <div className="flex items-center gap-3 mb-4">
                <div
                  className={cn(
                    "w-3 h-3 rounded-full animate-pulse",
                    statusColors[status] || "bg-gray-500",
                  )}
                />
                <span className="font-semibold">Status: {status}</span>
              </div>
              {driver.name ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                      <Truck className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold">{driver.name}</p>
                      <p className="text-sm text-muted-foreground">Motorista</p>
                    </div>
                  </div>
                  {driver.phone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="w-4 h-4 text-muted-foreground" />
                      <span>{driver.phone}</span>
                    </div>
                  )}
                  {driver.plateNumber && (
                    <div className="flex items-center gap-2 text-sm">
                      <Truck className="w-4 h-4 text-muted-foreground" />
                      <span>Placa: {driver.plateNumber}</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Aguardando motorista...
                </p>
              )}
            </div>
            <div className="card-base p-4">
              <h3 className="font-semibold mb-3">Timeline</h3>
              <div className="space-y-3">
                {(orderDetails?.stops || []).map((stop, i: number) => (
                  <div key={i} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div
                        className={cn(
                          "w-3 h-3 rounded-full",
                          i === 0 ? "bg-primary" : "bg-muted",
                        )}
                      />
                      {i < (orderDetails?.stops?.length || 0) - 1 && (
                        <div className="w-0.5 h-full bg-muted" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        {stop.name || `Parada ${i + 1}`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {stop.address}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <PosicoesGravadas
              registros={savedHistory}
              carregando={isLoadingHistory}
              erro={historyError}
              onTentarDeNovo={refetchSavedHistory}
            />
          </div>
        </div>
      ) : (
        <div className="card-base p-12 text-center">
          <Navigation className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
          <p className="text-lg font-semibold">Selecione um pedido</p>
          <p className="text-muted-foreground">
            Escolha um pedido Lalamove para rastrear
          </p>
        </div>
      )}
    </div>
  );
}
