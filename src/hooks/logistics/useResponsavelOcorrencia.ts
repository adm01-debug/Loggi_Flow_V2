import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { enfileirar } from "@/lib/filaPendencias";
import { assertGravou } from "@/lib/conflitoVersao";

/** Pessoas que podem ser responsáveis. Só o admin consegue listar (RLS). */
export function usePerfisResponsaveis(ativo: boolean) {
  const consulta = useQuery({
    queryKey: ["perfis-responsaveis"],
    enabled: ativo,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .order("full_name")
        .limit(1000);
      if (error) throw error;
      return (data ?? []).map((p) => ({
        id: p.id,
        nome: p.full_name || p.email || "Sem nome",
      }));
    },
  });
  const nomes = useMemo(
    () => new Map((consulta.data ?? []).map((p) => [p.id, p.nome])),
    [consulta.data],
  );
  return { ...consulta, pessoas: consulta.data ?? [], nomes };
}

/** Atribui, troca ou (com `null`) remove o responsável. UPDATE é só de admin. */
export function useDefinirResponsavel(options?: {
  onDefinido?: (id: string, responsavelId: string | null) => void;
}) {
  const queryClient = useQueryClient();

  return useMutation({
    // Sem isto o TanStack Query pausa a mutação quando o navegador avisa que
    // está offline, e a fila do aparelho abaixo nunca é chamada.
    networkMode: "always",
    mutationFn: async ({
      id,
      responsavelId,
    }: {
      id: string;
      responsavelId: string | null;
    }) => {
      const campos = { responsavel_id: responsavelId };
      // Sem internet a alteração vai para a fila do aparelho, como as demais.
      if (!navigator.onLine) {
        enfileirar("update", "ocorrencias", { id, ...campos });
        return { offline: true };
      }
      const { error, count } = await supabase
        .from("ocorrencias")
        // A coluna entra em `types.ts` (gerado do banco) depois da migration.
        .update(campos as never, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(
        count,
        responsavelId ? "Definir o responsável" : "Remover o responsável",
      );
      return { offline: false };
    },
    onSuccess: (res, { id, responsavelId }) => {
      queryClient.invalidateQueries({ queryKey: ["ocorrencias"] });
      if (res.offline) {
        toast.success(
          "Alteração salva no aparelho. Ela vai ao servidor quando a internet voltar.",
        );
      } else {
        toast.success(
          responsavelId ? "Responsável definido!" : "Responsável removido!",
        );
      }
      options?.onDefinido?.(id, responsavelId);
    },
    onError: (error: Error) => {
      toast.error("Erro no responsável: " + error.message);
    },
  });
}
