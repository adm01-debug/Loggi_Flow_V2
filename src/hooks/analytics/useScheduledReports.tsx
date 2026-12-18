import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";

export interface ScheduledReport {
  id: string;
  user_id: string;
  name: string;
  report_type: string;
  frequency: "daily" | "weekly" | "monthly";
  day_of_week?: number;
  day_of_month?: number;
  time_of_day: string;
  recipients: string[];
  filters: Record<string, unknown>;
  is_active: boolean;
  last_sent_at?: string;
  next_send_at?: string;
  created_at: string;
  updated_at: string;
}

export interface ScheduledReportFormData {
  name: string;
  report_type: string;
  frequency: "daily" | "weekly" | "monthly";
  day_of_week?: number;
  day_of_month?: number;
  time_of_day: string;
  recipients: string[];
  // `filters` saiu daqui de proposito: nenhuma consulta de relatorio o aplica
  // (supabase/functions/scheduled-reports/index.ts, generateReportData), e a
  // edge recusa a gravacao com filtro (422 `filters`). Enquanto ele nao
  // funcionar de verdade, a tela nao tem como oferecer o campo — aceitar e
  // dizer "Relatorio agendado criado!" para um agendamento que nunca envia e
  // pior do que nao ter o filtro.
  is_active?: boolean;
}

/**
 * Mensagem que a edge function devolveu, em vez de um texto genérico.
 *
 * Cadastro recusado volta como 422 `{ error, field, message }`
 * (supabase/functions/_shared/validate.ts). O `FunctionsHttpError` do
 * supabase-js guarda a resposta em `context`: sem ler esse corpo, o dono via
 * só "Erro ao criar relatório" e não ficava sabendo o que corrigir.
 */
async function mensagemDoErro(erro: unknown, padrao: string): Promise<string> {
  const contexto = (erro as { context?: unknown } | null)?.context;
  if (contexto instanceof Response) {
    try {
      const corpo = (await contexto.clone().json()) as { message?: unknown };
      if (
        typeof corpo.message === "string" &&
        corpo.message.trim().length > 0
      ) {
        return corpo.message;
      }
    } catch {
      // Corpo não-JSON (ou já consumido): fica o texto padrão.
    }
  }
  return padrao;
}

export const useScheduledReports = () => {
  const { user, session } = useAuth();
  const queryClient = useQueryClient();
  const authHeaders = {
    Authorization: `Bearer ${session?.access_token ?? ""}`,
  };

  const { data: reports, isLoading } = useQuery({
    queryKey: ["scheduled-reports", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase.functions.invoke(
        "scheduled-reports",
        {
          body: { action: "list" },
          headers: authHeaders,
        },
      );

      if (error) throw error;
      return (data?.reports || []) as ScheduledReport[];
    },
    enabled: !!user?.id,
  });

  const createReport = useMutation({
    mutationFn: async (reportData: ScheduledReportFormData) => {
      const { data, error } = await supabase.functions.invoke(
        "scheduled-reports",
        {
          body: { action: "create", reportData },
          headers: authHeaders,
        },
      );
      if (error) {
        throw new Error(await mensagemDoErro(error, "Erro ao criar relatório"));
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scheduled-reports"] });
      toast.success("Relatório agendado criado!");
    },
    onError: (erro) => {
      toast.error(erro.message || "Erro ao criar relatório");
    },
  });

  const updateReport = useMutation({
    mutationFn: async ({
      id,
      ...reportData
    }: ScheduledReportFormData & { id: string }) => {
      const { data, error } = await supabase.functions.invoke(
        "scheduled-reports",
        {
          body: {
            action: "update",
            reportId: id,
            reportData,
          },
          headers: authHeaders,
        },
      );
      if (error) {
        throw new Error(
          await mensagemDoErro(error, "Erro ao atualizar relatório"),
        );
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scheduled-reports"] });
      toast.success("Relatório atualizado!");
    },
    onError: (erro) => {
      toast.error(erro.message || "Erro ao atualizar relatório");
    },
  });

  const deleteReport = useMutation({
    mutationFn: async (reportId: string) => {
      const { data, error } = await supabase.functions.invoke(
        "scheduled-reports",
        {
          body: { action: "delete", reportId },
          headers: authHeaders,
        },
      );
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scheduled-reports"] });
      toast.success("Relatório removido!");
    },
    onError: () => {
      toast.error("Erro ao remover relatório");
    },
  });

  const generateReport = useMutation({
    mutationFn: async (reportData: {
      report_type: string;
      filters?: Record<string, unknown>;
    }) => {
      const { data, error } = await supabase.functions.invoke(
        "scheduled-reports",
        {
          body: { action: "generate", reportData },
          headers: authHeaders,
        },
      );
      if (error) throw error;
      return data;
    },
      onError: (e) => toast.error("Erro: " + descreverFalha(e, "gerar o relatório")),
});

  return {
    reports: reports || [],
    isLoading,
    createReport,
    updateReport,
    deleteReport,
    generateReport,
  };
};
