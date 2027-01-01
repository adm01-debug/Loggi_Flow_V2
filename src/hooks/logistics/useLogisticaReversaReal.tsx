import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { assertGravou } from "@/lib/conflitoVersao";
import type { PayloadReversa } from "./logisticaReversaForm";
import { textoDeFalha } from "@/lib/mensagensErro";
import type { LogisticaReversa } from "./logisticaReversaTipos";

export type { LogisticaReversa };

export interface OpcaoCliente {
  id: string;
  razao_social: string;
  nome_fantasia: string | null;
}

export interface OpcaoEntrega {
  id: string;
  numero_entrega: string;
  codigo_rastreamento: string | null;
  cliente_id: string | null;
}

/** Clientes e entregas ativos para vincular a uma devolução (só carrega com o formulário aberto). */
export const useVinculosReversa = (enabled: boolean) => {
  const clientes = useQuery({
    queryKey: ["logistica-reversa", "opcoes-clientes"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("id, razao_social, nome_fantasia")
        .is("deleted_at", null)
        .order("razao_social", { ascending: true })
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as OpcaoCliente[];
    },
  });

  const entregas = useQuery({
    queryKey: ["logistica-reversa", "opcoes-entregas"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entregas")
        .select("id, numero_entrega, codigo_rastreamento, cliente_id")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as OpcaoEntrega[];
    },
  });

  return { clientes, entregas };
};

export const useLogisticaReversaReal = () => {
  const queryClient = useQueryClient();

  const list = useQuery({
    queryKey: ["logistica-reversa"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("logistica_reversa")
        .select(`
          *,
          clientes (razao_social),
          entregas (id, codigo_rastreamento, numero_entrega, endereco_entrega, contato_cliente)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as LogisticaReversa[];
    },
  });

  const create = useMutation({
    mutationFn: async (newItem: Omit<Partial<LogisticaReversa>, 'entregas' | 'clientes'> & { motivo: string }) => {
      // A abertura so entra sem dinheiro, ate para admin; o estorno de quem tem
      // alcada entra em seguida, como alteracao.
      const { valor_estorno, ...abertura } = newItem;
      const { data: autenticacao } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("logistica_reversa")
        // A alcada no banco exige created_by = auth.uid() para quem nao e admin.
        .insert([{ ...abertura, created_by: autenticacao?.user?.id ?? null }])
        .select()
        .single();

      if (error) throw error;
      if (!valor_estorno) return data;

      const { error: erroEstorno, count } = await supabase
        .from("logistica_reversa")
        .update({ valor_estorno }, { count: "exact" })
        .eq("id", data.id);
      if (erroEstorno || count === 0) {
        toast.warning(
          "A solicitação foi aberta, mas o valor de estorno não foi gravado. Edite a solicitação para informar o valor.",
        );
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistica-reversa"] });
      toast.success("Solicitação de logística reversa criada com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(textoDeFalha("criar a solicitação", error));
    },
  });

  const update = useMutation({
    mutationFn: async ({ id, dados }: { id: string; dados: PayloadReversa }) => {
      const { error, count } = await supabase
        .from("logistica_reversa")
        .update(
          { ...dados, updated_at: new Date().toISOString() },
          { count: "exact" },
        )
        .eq("id", id);

      if (error) throw error;
      assertGravou(count, "Editar a solicitação de logística reversa");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistica-reversa"] });
      toast.success("Solicitação atualizada com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(textoDeFalha("atualizar a solicitação", error));
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { data, error } = await supabase
        .from("logistica_reversa")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistica-reversa"] });
      toast.success("Status atualizado com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(textoDeFalha("atualizar o status", error));
    },
  });

  return { list, create, update, updateStatus };
};
