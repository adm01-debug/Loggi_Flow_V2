import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { toast } from "sonner";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import {
  deslocamentoEstavel,
  getCoordinatesFromEstado,
} from "@/lib/mapFallback";
import { assertGravou } from "@/lib/conflitoVersao";
import { invokeEdge } from "@/lib/edgeClient";

export { getStatusColor, getStatusLabel } from "./deliveryStatus";

export interface DeliveryRoute {
  id: string;
  numero_entrega: string;
  status: string;
  endereco_entrega: string;
  previsao_entrega: string | null;
  data_entrega_efetiva: string | null;
  latitude: number | null;
  longitude: number | null;
  geocoded_at: string | null;
  transportadora: {
    id: string;
    nome_fantasia: string;
  } | null;
  cliente: {
    id: string;
    nome_fantasia: string | null;
    razao_social: string;
    cidade: string | null;
    estado: string | null;
  } | null;
  coordinates?: {
    lat: number;
    lng: number;
  };
  geocoded?: boolean;
}

// Geocode a single address using the edge function
const geocodeAddress = async (
  address: string,
): Promise<{ lat: number; lng: number } | null> => {
  try {
    const data = await invokeEdge("geocode-address", { address });

    if (!data?.coordinates) {
      return null;
    }

    return data.coordinates;
  } catch {
    return null;
  }
};

// Save geocoded coordinates to the database
const saveCoordinatesToDB = async (
  deliveryId: string,
  lat: number,
  lng: number,
): Promise<boolean> => {
  try {
    const geocoded_at = new Date().toISOString();
    const { error, count } = await supabase
      .from("entregas")
      .update(
        { latitude: lat, longitude: lng, geocoded_at },
        { count: "exact" },
      )
      .eq("id", deliveryId);

    // Erro ou zero linha (RLS filtrou o UPDATE) caem no catch -> false.
    if (error) throw error;
    assertGravou(count, "Salvar as coordenadas da entrega");
    return true;
  } catch {
    return false;
  }
};

// `frescas` (ultima busca) manda na lista, no status e no endereco. Do que foi
// localizado na sessao so sobrevive a coordenada do mesmo endereco e mais nova
// que a do banco (ex.: gravacao negada por RLS).
const comCoordenadasLocais = (
  frescas: DeliveryRoute[],
  locais: DeliveryRoute[],
): DeliveryRoute[] => {
  const porId = new Map(locais.map((d) => [d.id, d]));
  return frescas.map((d) => {
    const local = porId.get(d.id);
    if (
      !local?.geocoded_at ||
      local.endereco_entrega !== d.endereco_entrega ||
      Date.parse(local.geocoded_at) <= Date.parse(d.geocoded_at ?? "1970-01-01")
    ) {
      return d;
    }
    const { coordinates, geocoded, latitude, longitude, geocoded_at } = local;
    return { ...d, coordinates, geocoded, latitude, longitude, geocoded_at };
  });
};

export const useDeliveryRoutes = (enableGeocoding = true) => {
  const { user } = useAuth();
  const [geocodedDeliveries, setGeocodedDeliveries] = useState<DeliveryRoute[]>(
    [],
  );
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodingProgress, setGeocodingProgress] = useState({
    current: 0,
    total: 0,
  });
  const [reGeocodingId, setReGeocodingId] = useState<string | null>(null);
  const geocodificando = useRef(false);

  const query = useQuery({
    queryKey: ["delivery-routes", user?.id],
    queryFn: async (): Promise<DeliveryRoute[]> => {
      interface EntregaRaw {
        id: string;
        numero_entrega: string;
        status: string;
        endereco_entrega: string;
        previsao_entrega: string | null;
        data_entrega_efetiva: string | null;
        latitude: number | null;
        longitude: number | null;
        geocoded_at: string | null;
        transportadora: { id: string; nome_fantasia: string } | null;
        cliente: {
          id: string;
          nome_fantasia: string | null;
          razao_social: string;
          cidade: string | null;
          estado: string | null;
        } | null;
      }

      const { data, error } = await supabase
        .from("entregas")
        .select(
          `
          id,
          numero_entrega,
          status,
          endereco_entrega,
          previsao_entrega,
          data_entrega_efetiva,
          latitude,
          longitude,
          geocoded_at,
          transportadora:transportadoras(id, nome_fantasia),
          cliente:clientes(id, nome_fantasia, razao_social, cidade, estado)
        `,
        )
        .not("status", "in", '("entregue","finalizado")')
        .order("created_at", { ascending: false });
      // Sem isto, recarga que falha devolvia [] e esvaziava o mapa sem aviso.
      if (error) throw error;

      // Map deliveries with coordinates from DB or fallback
      return (data || []).map((entrega: EntregaRaw) => {
        // Check if we have persisted coordinates
        if (entrega.latitude && entrega.longitude) {
          return {
            ...entrega,
            coordinates: {
              lat: Number(entrega.latitude),
              lng: Number(entrega.longitude),
            },
            geocoded: true,
          };
        }

        // Use fallback based on estado
        const estado = entrega.cliente?.estado || null;
        const baseCoords = getCoordinatesFromEstado(estado);

        return {
          ...entrega,
          coordinates: baseCoords
            ? deslocamentoEstavel(baseCoords, entrega.id)
            : undefined,
          geocoded: false,
        };
      });
    },
    staleTime: QUERY_STALE_TIME.REALTIME,
    enabled: !!user?.id,
  });

  // Geocode addresses that don't have persisted coordinates
  const geocodeDeliveries = useCallback(
    async (deliveries: DeliveryRoute[]) => {
      if (!enableGeocoding || deliveries.length === 0) return;

      // Only geocode deliveries without persisted coordinates
      const toGeocode = deliveries.filter(
        (d) => !d.geocoded_at && d.endereco_entrega,
      );

      if (toGeocode.length === 0) {
        setGeocodedDeliveries(deliveries);
        return;
      }

      // Efeito e botao Atualizar podem chegar juntos: um lote por vez.
      if (geocodificando.current) return;
      geocodificando.current = true;
      setIsGeocoding(true);
      setGeocodingProgress({ current: 0, total: toGeocode.length });

      const updatedDeliveries = [...deliveries];
      const failedIds = new Set<string>();

      // Process in batches of 3 to avoid rate limiting
      const batchSize = 3;
      for (let i = 0; i < toGeocode.length; i += batchSize) {
        const batch = toGeocode.slice(i, i + batchSize);

        const batchPromises = batch.map(async (delivery) => {
          const fullAddress = [
            delivery.endereco_entrega,
            delivery.cliente?.cidade,
            delivery.cliente?.estado,
            "Brasil",
          ]
            .filter(Boolean)
            .join(", ");

          const coords = await geocodeAddress(fullAddress);

          if (coords) {
            await saveCoordinatesToDB(delivery.id, coords.lat, coords.lng);
          } else {
            failedIds.add(delivery.id);
          }

          return { id: delivery.id, coords };
        });

        const results = await Promise.all(batchPromises);

        results.forEach(({ id, coords }) => {
          const index = updatedDeliveries.findIndex((d) => d.id === id);
          if (index !== -1) {
            if (coords) {
              updatedDeliveries[index] = {
                ...updatedDeliveries[index],
                coordinates: coords,
                geocoded: true,
                latitude: coords.lat,
                longitude: coords.lng,
                geocoded_at: new Date().toISOString(),
              };
            } else {
              updatedDeliveries[index] = {
                ...updatedDeliveries[index],
                geocoded: true,
              };
            }
          }
        });

        setGeocodingProgress({
          current: Math.min(i + batchSize, toGeocode.length),
          total: toGeocode.length,
        });

        if (i + batchSize < toGeocode.length) {
          await new Promise((resolve) => setTimeout(resolve, 300));
        }
      }

      setGeocodedDeliveries(updatedDeliveries);
      setIsGeocoding(false);
      geocodificando.current = false;

      if (failedIds.size > 0) {
        toast.warning(`Geocodificação incompleta`, {
          description: `${failedIds.size} endereços não foram localizados no mapa.`,
        });
      }
    },
    [enableGeocoding],
  );

  // Trigger geocoding when data loads (o disparo roda no timer, fora do corpo do efeito)
  useEffect(() => {
    if (!query.data || query.data.length === 0) return undefined;
    // Ja geocodificado: `geocodeDeliveries` nao roda de novo (sem loop).
    if (geocodedDeliveries.length > 0) return undefined;
    // Disparo no timer: o fetch de geocoding muda estado logo de cara.
    const timer = setTimeout(() => {
      void geocodeDeliveries(query.data);
    }, 0);
    return () => clearTimeout(timer);
  }, [query.data, geocodeDeliveries, geocodedDeliveries.length]);

  const data = useMemo(
    () => query.data && comCoordenadasLocais(query.data, geocodedDeliveries),
    [query.data, geocodedDeliveries],
  );

  // Re-geocode a single delivery (for when address is updated)
  const reGeocodeDelivery = useCallback(
    async (deliveryId: string) => {
      const delivery = data?.find((d) => d.id === deliveryId);

      if (!delivery || !delivery.endereco_entrega) return false;

      setReGeocodingId(deliveryId);

      try {
        // Build full address for geocoding
        const fullAddress = [
          delivery.endereco_entrega,
          delivery.cliente?.cidade,
          delivery.cliente?.estado,
          "Brasil",
        ]
          .filter(Boolean)
          .join(", ");

        const coords = await geocodeAddress(fullAddress);

        if (coords) {
          // A policy de UPDATE em `entregas` exige admin: sem conferir a
          // gravacao, operador via "atualizado" e nada era salvo.
          const salvou = await saveCoordinatesToDB(
            deliveryId,
            coords.lat,
            coords.lng,
          );
          if (!salvou) {
            setReGeocodingId(null);
            return false;
          }

          // Update local state
          const updatedDeliveries = (data || []).map((d) => {
            if (d.id === deliveryId) {
              return {
                ...d,
                coordinates: coords,
                geocoded: true,
                latitude: coords.lat,
                longitude: coords.lng,
                geocoded_at: new Date().toISOString(),
              };
            }
            return d;
          });

          setGeocodedDeliveries(updatedDeliveries);
          setReGeocodingId(null);
          return true;
        }

        setReGeocodingId(null);
        return false;
      } catch {
        setReGeocodingId(null);
        return false;
      }
    },
    [data],
  );

  return {
    ...query,
    data,
    isGeocoding,
    geocodingProgress,
    reGeocodingId,
    reGeocodeDelivery,
    refetchWithGeocoding: async () => {
      const result = await query.refetch();
      // Recarga que falhou traz o dado antigo; o erro fica em `isRefetchError`.
      if (result.isError || !result.data) return;
      await geocodeDeliveries(
        comCoordenadasLocais(result.data, geocodedDeliveries),
      );
    },
  };
};
