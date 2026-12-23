import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Etapa 088 do plano Braspress — trilha no rastreio público.
 *
 * A página pública não pode ler `eventos_rastreio` direto (o role `anon` não tem
 * SELECT na tabela, e não deve ter): a trilha vem pelo RPC
 * `get_public_tracking_events`, que devolve só instante, fase e descrição.
 *
 * Erro **não quebra a tela**: enquanto a migration da função não for aplicada, o
 * RPC não existe e a consulta falha — a página continua mostrando o estado
 * atual e a seção de trilha simplesmente não aparece.
 */
export interface EventoPublico {
  ocorrido_em: string;
  fase: string | null;
  descricao: string | null;
}

/**
 * `src/integrations/supabase/types.ts` é **gerado do banco ao vivo** pelo
 * types-sync, então a função desta migration só entra na união de RPCs depois
 * que o dono aplicar `20261218021000_get_public_tracking_events.sql`. Até lá o
 * nome não existe para o TypeScript.
 *
 * Em vez de `@ts-expect-error` (que passaria a falhar sozinho no dia em que o
 * tipo aparecesse) ou de relaxar o cliente inteiro, o desvio fica aqui, em uma
 * linha, com o contrato declarado: nome da função, parâmetro e retorno. Quando
 * o types-sync rodar, basta trocar por `supabase.rpc(...)` direto.
 */
type ChamadaDeTrilhaPublica = (
  nome: "get_public_tracking_events",
  args: { p_code: string },
) => Promise<{ data: EventoPublico[] | null; error: unknown }>;

export function useRastreioPublicoEventos(codigo: string | null | undefined) {
  const { data, isLoading } = useQuery({
    queryKey: ["rastreio-publico-eventos", codigo],
    queryFn: async () => {
      if (!codigo) return [] as EventoPublico[];
      const chamar = supabase.rpc as unknown as ChamadaDeTrilhaPublica;
      const { data, error } = await chamar("get_public_tracking_events", {
        p_code: codigo,
      });
      // Função ausente (migration não aplicada) ou qualquer outra falha: a
      // trilha some, o resto da página fica de pé.
      if (error) return [] as EventoPublico[];
      return data ?? [];
    },
    enabled: !!codigo,
    retry: false,
  });

  return { eventos: data ?? [], isLoading };
}
