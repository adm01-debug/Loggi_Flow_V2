import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import type { AlertaCustoEdicao } from "@/lib/alertaCustoValidacao";

/**
 * Edição completa de um alerta de custo. UPDATE de `alertas_custo` é só para
 * admin: sem `count` o RLS que esconde a linha responde sucesso com zero
 * linhas e a tela avisaria "atualizado" sem ter gravado nada.
 */
export function useEditarAlertaCusto() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...dados
    }: AlertaCustoEdicao & { id: string }) => {
      const { error, count } = await supabase
        .from("alertas_custo")
        .update(dados, { count: "exact" })
        .eq("id", id);

      if (error) throw error;
      assertGravou(count, "Salvar o alerta de custo");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alertas-custo"] });
      toast.success("Alerta de custo atualizado!");
    },
    onError: (error: Error) => {
      toast.error("Erro ao salvar alerta: " + error.message);
    },
  });
}
