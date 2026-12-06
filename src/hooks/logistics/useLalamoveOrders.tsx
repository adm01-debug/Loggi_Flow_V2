import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { assertCircuitoFechado } from "@/lib/circuitoAberto";
import { useFeatureFlags } from "@/hooks/security/useFeatureFlags";
import { isFlagDisabled, type FeatureFlagRow } from "@/lib/featureFlagValue";

interface LalamoveStop {
  lat: number;
  lng: number;
  address: string;
}

interface LalamoveQuotationResult {
  quotationId: string;
  priceBreakdown: {
    total: string;
    currency: string;
  };
  expiresAt: string;
}

interface LalamoveOrderResult {
  orderId: string;
  status: string;
}

export function useLalamoveOrders() {
  // A flag `lalamove_enabled` esta no banco (hoje desligada) e nenhum codigo a
  // lia: cada pedido na Lalamove custa dinheiro e era disparado mesmo com a
  // integracao desligada nas configuracoes. Enquanto as flags carregam tambem
  // barra, para nao chamar a API antes de saber se pode.
  const { flags, isLoading: carregandoFlags } = useFeatureFlags();
  const exigirIntegracaoAtiva = () => {
    if (carregandoFlags) {
      throw new Error("Verificando se a integração Lalamove está ativa");
    }
    if (isFlagDisabled(flags as FeatureFlagRow[], "lalamove_enabled")) {
      throw new Error("Integração Lalamove desativada nas configurações");
    }
  };

  // Get a quotation for a delivery
  const getQuotation = useMutation({
    mutationFn: async (params: {
      vehicleType?: string;
      stops: LalamoveStop[];
    }) => {
      exigirIntegracaoAtiva();
      const { data, error } = await supabase.functions.invoke("lalamove-api", {
        body: {
          path: "/quotations",
          method: "POST",
          vehicleType: params.vehicleType || "MOTORCYCLE",
          stops: params.stops,
        },
      });
      if (error) throw error;
      assertCircuitoFechado(data, "Lalamove");
      return data as LalamoveQuotationResult;
    },
    onError: (e: Error) =>
      toast.error(`Erro na cotação Lalamove: ${e.message}`),
  });

  // Create an order
  const createOrder = useMutation({
    mutationFn: async (orderData: Record<string, unknown>) => {
      exigirIntegracaoAtiva();
      const { data, error } = await supabase.functions.invoke("lalamove-api", {
        body: {
          path: "/orders",
          method: "POST",
          ...orderData,
        },
      });
      if (error) throw error;
      assertCircuitoFechado(data, "Lalamove");
      const pedido = data as LalamoveOrderResult;
      // Ficha 05-02: sem isto o pedido só existia na resposta HTTP. O webhook
      // já grava cada evento em `rastreamento_historico`, então esta primeira
      // linha é o que faz o pedido constar na base e o rastreamento achar o
      // vínculo. Falha aqui não invalida o pedido (ele já foi criado no
      // Lalamove); fica registrada no console.
      const { error: persistError } = await supabase
        .from("rastreamento_historico")
        .insert({
          lalamove_order_id: pedido.orderId,
          order_status: `pedido_criado:${pedido.status}`,
          latitude: 0,
          longitude: 0,
          recorded_at: new Date().toISOString(),
        });
      if (persistError) {
        console.error(
          "[lalamove] pedido criado sem registro local",
          persistError.message,
        );
      }
      return pedido;
    },
    onSuccess: (data) =>
      toast.success(`Pedido Lalamove criado: ${data.orderId}`),
    onError: (e: Error) => toast.error(`Erro ao criar pedido: ${e.message}`),
  });

  // Get order details
  const getOrder = useMutation({
    mutationFn: async (orderId: string) => {
      exigirIntegracaoAtiva();
      const { data, error } = await supabase.functions.invoke("lalamove-api", {
        body: {
          path: `/orders/${orderId}`,
          method: "GET",
        },
      });
      if (error) throw error;
      assertCircuitoFechado(data, "Lalamove");
      return data;
    },
    onError: (e: Error) => toast.error(`Erro ao buscar pedido: ${e.message}`),
  });

  // Cancel an order
  const cancelOrder = useMutation({
    mutationFn: async (orderId: string) => {
      exigirIntegracaoAtiva();
      const { data, error } = await supabase.functions.invoke("lalamove-api", {
        body: {
          path: `/orders/${orderId}/cancel`,
          method: "PUT",
        },
      });
      if (error) throw error;
      assertCircuitoFechado(data, "Lalamove");
      return data;
    },
    onSuccess: () => toast.success("Pedido Lalamove cancelado"),
    onError: (e: Error) => toast.error(`Erro ao cancelar: ${e.message}`),
  });

  return {
    getQuotation,
    createOrder,
    getOrder,
    cancelOrder,
  };
}
