import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * Ponte com a edge function `external-db-bridge`, que consulta o banco externo
 * com a service key dele e grava telemetria (query lenta, erro).
 *
 * O contrato aqui seguia divergente do da function: mandava `operation` onde ela
 * exige `action` (`supabase/functions/external-db-bridge/index.ts:290`
 * `requireEnum(body, "action", ...)`) e `filters` como objeto onde ela exige
 * array de `{column, operator, value}` (`:214-234`). Como nenhuma tela chamava o
 * hook, a divergencia nunca apareceu: qualquer chamada voltaria 422.
 */

/** Operadores que a function aceita (`ALLOWED_OPERATORS`, index.ts:29-39). */
export type OperadorBancoExterno =
  "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "like" | "ilike" | "in" | "is";

export interface FiltroBancoExterno {
  column: string;
  operator: OperadorBancoExterno;
  value: unknown;
}

export interface ConsultaBancoExterno {
  /** `ALLOWED_ACTIONS` da function (index.ts:14-20). */
  action: "select" | "insert" | "update" | "delete" | "rpc";
  table?: string;
  rpcName?: string;
  selectColumns?: string;
  filters?: FiltroBancoExterno[];
  data?: Record<string, unknown> | Record<string, unknown>[];
  limit?: number;
  offset?: number;
  countMode?: "none" | "exact" | "planned" | "estimated";
  orderBy?: string;
  ascending?: boolean;
}

export interface RespostaBancoExterno {
  data: Record<string, unknown>[] | null;
  count?: number | null;
  duration_ms?: number;
}

/**
 * `functions.invoke` resume qualquer 4xx como "non-2xx status code". O motivo
 * util (tabela fora da allowlist, allowlist nao configurada) vem no corpo, que
 * so se le pelo `context`.
 */
async function motivoDoErro(erro: unknown): Promise<string> {
  const contexto = (erro as { context?: Response }).context;
  if (contexto && typeof contexto.clone === "function") {
    const corpo = (await contexto
      .clone()
      .json()
      .catch(() => null)) as { message?: string; error?: string } | null;
    const detalhe = corpo?.message ?? corpo?.error;
    if (typeof detalhe === "string" && detalhe.trim() !== "") return detalhe;
  }
  return erro instanceof Error ? erro.message : String(erro);
}

export function useExternalDbBridge() {
  const query = useMutation<RespostaBancoExterno, Error, ConsultaBancoExterno>({
    mutationFn: async (params) => {
      const { data, error } = await supabase.functions.invoke(
        "external-db-bridge",
        { body: params },
      );
      if (error) throw new Error(await motivoDoErro(error));
      return data as RespostaBancoExterno;
    },
    onError: (e: Error) => toast.error(`Erro no banco externo: ${e.message}`),
  });

  return {
    queryExternalDb: query.mutate,
    queryExternalDbAsync: query.mutateAsync,
    isQuerying: query.isPending,
    result: query.data,
    error: query.error,
  };
}
