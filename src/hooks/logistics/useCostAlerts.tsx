import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { toast } from "sonner";
import { useEffect, useState, useCallback } from "react";
import { startOfMonth, endOfMonth } from "date-fns";
import { assertGravou } from "@/lib/conflitoVersao";
import { descreverFalha, textoDeFalha } from "@/lib/mensagensErro";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { formatCurrency } from "@/lib/formatters";

export interface AlertaCusto {
  id: string;
  tipo: "transportadora" | "rota" | "global";
  transportadora_id: string | null;
  estado_destino: string | null;
  limite_mensal: number;
  limite_por_entrega: number | null;
  ativo: boolean;
  notificar_percentual: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  transportadora?: {
    id: string;
    nome_fantasia: string;
  };
}

export interface NotificacaoCusto {
  id: string;
  alerta_id: string;
  tipo_notificacao: "warning" | "critical" | "exceeded";
  mensagem: string;
  valor_atual: number;
  limite: number;
  percentual_atingido: number;
  lida: boolean;
  created_at: string;
}

export interface CostCheckResult {
  alerta: AlertaCusto;
  valor_atual: number;
  percentual: number;
  status: "ok" | "warning" | "critical" | "exceeded";
}

export const useCostAlerts = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [costCheckResults, setCostCheckResults] = useState<CostCheckResult[]>(
    [],
  );

  // Fetch all cost alerts
  const {
    data: alertas,
    isLoading: isLoadingAlertas,
    isError: isErrorAlertas,
  } = useQuery({
    queryKey: ["alertas-custo"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("alertas_custo")
        .select(
          `
          *,
          transportadora:transportadoras(id, nome_fantasia)
        `,
        )
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as AlertaCusto[];
    },
    staleTime: QUERY_STALE_TIME.STATIC,
    enabled: !!user?.id,
  });

  // Fetch unread notifications
  const { data: notificacoes, refetch: refetchNotificacoes } = useQuery({
    queryKey: ["notificacoes-custo"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notificacoes_custo")
        .select("*")
        .eq("lida", false)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data as NotificacaoCusto[];
    },
    staleTime: QUERY_STALE_TIME.LOGS,
    enabled: !!user?.id,
  });

  // Fetch transportadoras for dropdown
  const { data: transportadoras } = useQuery({
    queryKey: ["transportadoras-alertas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transportadoras")
        .select("id, nome_fantasia")
        .is("deleted_at", null)
        .eq("homologada", true)
        .order("nome_fantasia");

      if (error) throw error;
      return data;
    },
    staleTime: QUERY_STALE_TIME.STATIC,
    enabled: !!user?.id,
  });

  // Check costs against limits
  const checkCosts = useCallback(async () => {
    if (!alertas || alertas.length === 0) return;

    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    // Fetch current month deliveries
    const { data: entregas, error } = await supabase
      .from("entregas")
      .select(
        `
        id,
        valor_frete,
        transportadora_id,
        cliente:clientes(estado)
      `,
      )
      .gte("created_at", monthStart.toISOString())
      .lte("created_at", monthEnd.toISOString())
      .not("valor_frete", "is", null);

    if (error) {
      return;
    }

    const results: CostCheckResult[] = [];

    for (const alerta of alertas.filter((a) => a.ativo)) {
      let valorAtual = 0;

      if (alerta.tipo === "transportadora" && alerta.transportadora_id) {
        valorAtual = entregas
          .filter((e) => e.transportadora_id === alerta.transportadora_id)
          .reduce((sum, e) => sum + (Number(e.valor_frete) || 0), 0);
      } else if (alerta.tipo === "rota" && alerta.estado_destino) {
        valorAtual = entregas
          .filter((e) => e.cliente?.estado === alerta.estado_destino)
          .reduce((sum, e) => sum + (Number(e.valor_frete) || 0), 0);
      } else if (alerta.tipo === "global") {
        valorAtual = entregas.reduce(
          (sum, e) => sum + (Number(e.valor_frete) || 0),
          0,
        );
      }

      const percentual = (valorAtual / alerta.limite_mensal) * 100;

      let status: "ok" | "warning" | "critical" | "exceeded" = "ok";
      if (percentual >= 100) {
        status = "exceeded";
      } else if (percentual >= 95) {
        status = "critical";
      } else if (percentual >= alerta.notificar_percentual) {
        status = "warning";
      }

      results.push({
        alerta,
        valor_atual: valorAtual,
        percentual,
        status,
      });
    }

    setCostCheckResults(results);
    return results;
  }, [alertas]);

  // Run cost check on mount and when alertas change. Agenda para depois do
  // render: checkCosts faz setState e nao pode rodar sincrono no efeito.
  useEffect(() => {
    const timer = setTimeout(() => {
      void checkCosts();
    }, 0);
    return () => clearTimeout(timer);
  }, [checkCosts]);

  // Poll for cost notifications instead of Realtime (table removed from publication for security)
  useEffect(() => {
    let lastCheckedAt = new Date().toISOString();

    const interval = setInterval(async () => {
      const { data } = await supabase
        .from("notificacoes_custo")
        .select("*")
        .gt("created_at", lastCheckedAt)
        .order("created_at", { ascending: false })
        .limit(10);

      if (data && data.length > 0) {
        lastCheckedAt = data[0].created_at;
        for (const notif of data as NotificacaoCusto[]) {
          if (notif.tipo_notificacao === "exceeded") {
            toast.error(notif.mensagem, { duration: 10000, icon: "🚨" });
          } else if (notif.tipo_notificacao === "critical") {
            toast.warning(notif.mensagem, { duration: 8000, icon: "⚠️" });
          } else {
            toast.info(notif.mensagem, { duration: 5000, icon: "💰" });
          }
        }
        refetchNotificacoes();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [refetchNotificacoes]);

  // Create alert
  const createAlerta = useMutation({
    mutationFn: async (
      data: Omit<
        AlertaCusto,
        "id" | "created_at" | "updated_at" | "transportadora"
      >,
    ) => {
      const { data: result, error } = await supabase
        .from("alertas_custo")
        .insert(data)
        .select().single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alertas-custo"] });
      toast.success("Alerta de custo criado com sucesso!");
    },
    onError: (error) => {
      toast.error("Erro ao criar alerta: " + error.message);
    },
  });

  // Update alert
  const updateAlerta = useMutation({
    mutationFn: async ({
      id,
      ...data
    }: Omit<Partial<AlertaCusto>, "transportadora"> & { id: string }) => {
      const { data: result, error } = await supabase
        .from("alertas_custo")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alertas-custo"] });
      toast.success("Alerta atualizado com sucesso!");
    },
    onError: (error) => {
      toast.error("Erro ao atualizar alerta: " + error.message);
    },
  });

  // Delete alert
  const deleteAlerta = useMutation({
    mutationFn: async (id: string) => {
      // UPDATE/DELETE de alertas_custo é só para admin: sem `count` o RLS que
      // esconde a linha responde 204 sem erro e a tela avisa sucesso à toa.
      const { error, count } = await supabase
        .from("alertas_custo")
        .delete({ count: "exact" })
        .eq("id", id);

      if (error) throw error;
      assertGravou(count, "Remover o alerta");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alertas-custo"] });
      toast.success("Alerta removido com sucesso!");
    },
    onError: (error) => {
      toast.error("Erro ao remover alerta: " + error.message);
    },
  });

  // Mark notification as read
  const markAsRead = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("notificacoes_custo")
        .update({ lida: true }, { count: "exact" })
        .eq("id", id);

      if (error) throw error;
      assertGravou(count, "Marcar a notificação como lida");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notificacoes-custo"] });
    },
    onError: (error: Error) => {
      toast.error(textoDeFalha("registrar o alerta de custo", error));
    },
  });

  // Mark all notifications as read
  const markAllAsRead = useMutation({
    mutationFn: async () => {
      // Zero linha aqui é legítimo (nada pendente): conta em vez de lançar.
      const { error, count } = await supabase
        .from("notificacoes_custo")
        .update({ lida: true }, { count: "exact" })
        .eq("lida", false);

      if (error) throw error;
      return count ?? 0;
    },
    onSuccess: (quantidade) => {
      queryClient.invalidateQueries({ queryKey: ["notificacoes-custo"] });
      if (quantidade === 0) {
        toast.info("Nenhuma notificação pendente para marcar");
        return;
      }
      toast.success(
        quantidade === 1
          ? "1 notificação marcada como lida"
          : `${quantidade} notificações marcadas como lidas`,
      );
    },
    onError: (e) =>
      toast.error(
        "Erro: " + descreverFalha(e, "marcar as notificações de custo como lidas"),
      ),
  });

  // Generate notification for an alert
  const generateNotification = useMutation({
    mutationFn: async (result: CostCheckResult) => {
      if (result.status === "ok") return null;

      let tipoNotificacao: "warning" | "critical" | "exceeded" = "warning";
      let mensagem: string;

      const nome = (() => {
        if (result.alerta.tipo === "transportadora")
          return result.alerta.transportadora?.nome_fantasia;
        if (result.alerta.tipo === "rota")
          return `Rota ${result.alerta.estado_destino}`;
        return "Total Geral";
      })();

      if (result.status === "exceeded") {
        tipoNotificacao = "exceeded";
        mensagem = `🚨 LIMITE EXCEDIDO: ${nome} atingiu ${result.percentual.toFixed(1)}% do limite mensal (${formatCurrency(result.valor_atual)} de ${formatCurrency(result.alerta.limite_mensal)})`;
      } else if (result.status === "critical") {
        tipoNotificacao = "critical";
        mensagem = `⚠️ ALERTA CRÍTICO: ${nome} está em ${result.percentual.toFixed(1)}% do limite mensal`;
      } else {
        mensagem = `💰 Atenção: ${nome} atingiu ${result.percentual.toFixed(1)}% do limite de custo mensal`;
      }

      const { data, error } = await supabase
        .from("notificacoes_custo")
        .insert({
          alerta_id: result.alerta.id,
          tipo_notificacao: tipoNotificacao,
          mensagem,
          valor_atual: result.valor_atual,
          limite: result.alerta.limite_mensal,
          percentual_atingido: result.percentual,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
      onError: (e) => toast.error("Erro: " + descreverFalha(e, "marcar as notificações de custo como lidas")),
});
  return {
    alertas,
    notificacoes,
    transportadoras,
    costCheckResults,
    isLoadingAlertas,
    isErrorAlertas,
    checkCosts,
    createAlerta,
    updateAlerta,
    deleteAlerta,
    markAsRead,
    markAllAsRead,
    generateNotification,
  };
};
