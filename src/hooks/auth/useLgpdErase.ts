import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";
import { invokeEdge } from "@/lib/edgeClient";

/**
 * Direito ao esquecimento (LGPD, art. 18, VI).
 *
 * A edge `lgpd-erase-user` ja existia e exige papel admin do chamador: apaga a
 * linha de `profiles`, apaga o usuario em `auth.users` e registra a acao em
 * `audit_logs` com `action = 'lgpd_erase'`. Nao havia nenhuma chamada em `src/`:
 * o titular so podia ser atendido por requisicao manual na API. Este hook e a
 * ponte da tela de usuarios para essa rotina.
 *
 * O apagamento e definitivo e nao tem desfazer.
 */
export function useLgpdErase() {
  const { session } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userId: string) => {
      const data = await invokeEdge("lgpd-erase-user", { userId, confirm: true }, { headers: session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : undefined,
        },
      );
      return data as { message?: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] } });
    },
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "apagar os dados do titular")),
  });
}
