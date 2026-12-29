import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { invokeEdge } from "@/lib/edgeClient";
import { descreverFalha } from "@/lib/mensagensErro";

/**
 * Convite, desativacao e reativacao pela edge `gerenciar-usuarios`. A situacao
 * da conta so existe em `auth.users`, entao a lista tambem vem da edge.
 */
export interface SituacaoDaConta {
  id: string;
  desativado: boolean;
  convitePendente: boolean;
}

export interface Convite {
  email: string;
  nome: string;
  papel: "admin" | "user";
}

const FUNCAO = "gerenciar-usuarios";

export function useSituacaoDasContas(enabled: boolean) {
  return useQuery({
    // Sob o prefixo da lista: quem invalida os usuarios refaz a situacao junto.
    queryKey: ["users-with-roles", "situacao"],
    queryFn: async () => {
      const { usuarios } = await invokeEdge<{ usuarios: SituacaoDaConta[] }>(
        FUNCAO,
        { acao: "listar" },
      );
      return new Map(usuarios.map((u) => [u.id, u]));
    },
    enabled,
  });
}

export function useConvidarUsuario() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (convite: Convite) =>
      invokeEdge(FUNCAO, { acao: "convidar", ...convite }),
    // `onSettled`: a conta pode ter sido criada mesmo com o e-mail falhando.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] }),
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "enviar o convite")),
  });
}

export function useMudarAcesso() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (pedido: { userId: string; acao: "desativar" | "reativar" }) =>
      invokeEdge(FUNCAO, pedido),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] }),
    onError: (e) =>
      toast.error("Erro: " + descreverFalha(e, "alterar o acesso")),
  });
}
