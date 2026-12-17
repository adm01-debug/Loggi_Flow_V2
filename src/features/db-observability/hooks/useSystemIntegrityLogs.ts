import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useServerPagination } from "@/hooks/common/useServerPagination";

/**
 * Histórico do auto-reparo (`system_integrity_logs`).
 *
 * Quem dispara é a própria aplicação: `src/components/common/RealtimeStatus.tsx:43`
 * invoca a edge `nexus-auto-healing`, que **corrige dados de produção** e grava uma
 * linha por reparo em `system_integrity_logs`
 * (`supabase/functions/nexus-auto-healing/index.ts:86-95`). Nenhuma tela lia a tabela:
 * o usuário via o aviso "N inconsistências reparadas" e nunca descobria **quais**.
 *
 * Colunas conferidas em `docs/contexto/supabase/tables/public/system_integrity_logs.md`
 * (coleta de 2026-12-06): id, action_type, description, entity_affected, severity,
 * success (NOT NULL, default true), error_message, metadata (jsonb), created_at.
 *
 * Leitura liberada pela policy `Admins can manage system logs` (ALL,
 * `has_role(auth.uid(), 'admin')`) — nenhum DDL foi preciso. A tela vive dentro de
 * `/admin/telemetria`, que já é `requiredRole="admin"` em `src/App.tsx`.
 */

export interface ReparoSistema {
  id: string;
  criadoEm: string;
  tipo: string;
  descricao: string;
  entidade: string | null;
  severidade: string;
  sucesso: boolean;
  erro: string | null;
  /** Id da linha corrigida, quando a edge o registra em `metadata.entity_id`. */
  entidadeId: string | null;
}

/** "falhas" é o filtro que muda decisão: reparo que não funcionou. */
export type FiltroReparo = "todos" | "falhas";

const COLUNAS =
  "id, action_type, description, entity_affected, severity, success, error_message, metadata, created_at";

interface LinhaReparo {
  id: string;
  action_type: string;
  description: string;
  entity_affected: string | null;
  severity: string;
  success: boolean | null;
  error_message: string | null;
  metadata: unknown;
  created_at: string;
}

/** Só o identificador sai do `metadata`; o resto do jsonb não vai para a tela. */
export function idDaEntidade(metadata: unknown): string | null {
  if (typeof metadata !== "object" || metadata === null) return null;
  const valor = (metadata as Record<string, unknown>).entity_id;
  if (typeof valor === "string" && valor.trim() !== "") return valor;
  if (typeof valor === "number") return String(valor);
  return null;
}

export function mapearReparo(linha: LinhaReparo): ReparoSistema {
  return {
    id: linha.id,
    criadoEm: linha.created_at,
    tipo: linha.action_type,
    descricao: linha.description,
    entidade: linha.entity_affected,
    severidade: linha.severity,
    // `success` é NOT NULL com default true no banco; o `!== false` cobre linha antiga
    // de antes do default sem inventar sucesso onde o valor é explicitamente false.
    sucesso: linha.success !== false,
    erro: linha.error_message,
    entidadeId: idDaEntidade(linha.metadata),
  };
}

export interface ContagensReparo {
  total: number;
  falhas: number;
}

/**
 * Página do histórico de reparos, com filtro e contagem no servidor.
 *
 * Segue o contrato de `src/hooks/common/useServerPagination.ts`: faixa `.range(from, to)`,
 * total de `{ count: "exact" }` e ordenação com desempate por `id` — a edge grava os
 * reparos de uma rodada em um único INSERT em lote, todos com o mesmo `created_at`;
 * sem o desempate a faixa repete e some linha entre páginas.
 */
export function useSystemIntegrityLogs(
  filtro: FiltroReparo = "todos",
  pageSize = 10,
) {
  const buscarPagina = useCallback(
    async ({ from, to }: { from: number; to: number }) => {
      let query = supabase
        .from("system_integrity_logs")
        .select(COLUNAS, { count: "exact" });
      if (filtro === "falhas") query = query.eq("success", false);
      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to);
      return {
        data: (data ?? []) as unknown as LinhaReparo[],
        count,
        error,
      };
    },
    [filtro],
  );

  const pagina = useServerPagination<LinhaReparo>(
    ["system_integrity_logs", { filtro }],
    buscarPagina,
    { pageSize },
  );

  const {
    data: contagens = { total: 0, falhas: 0 },
    // Sem esta flag o default zerado viraria "nenhum reparo falhou" quando o que houve
    // foi erro na contagem — tela mentindo no número que o dono lê primeiro.
    isError: contagensFalhou,
    refetch: recarregarContagens,
  } = useQuery({
    queryKey: ["system_integrity_logs", "contagens"],
    queryFn: async (): Promise<ContagensReparo> => {
      const [todos, comFalha] = await Promise.all([
        supabase
          .from("system_integrity_logs")
          .select("id", { count: "exact", head: true }),
        supabase
          .from("system_integrity_logs")
          .select("id", { count: "exact", head: true })
          .eq("success", false),
      ]);
      if (todos.error) throw todos.error;
      if (comFalha.error) throw comFalha.error;
      return { total: todos.count ?? 0, falhas: comFalha.count ?? 0 };
    },
  });

  return {
    ...pagina,
    reparos: pagina.rows.map(mapearReparo),
    contagens,
    contagensFalhou,
    recarregar: async () => {
      await Promise.all([pagina.refetch(), recarregarContagens()]);
    },
  };
}

export default useSystemIntegrityLogs;
