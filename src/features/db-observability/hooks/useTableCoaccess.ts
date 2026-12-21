import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

export interface TableCoaccessEdge {
  table_a: string;
  table_b: string;
  co_occurrences: number;
  total_calls: number;
  total_time_ms: number;
  avg_mean_ms: number;
}

export function useTableCoaccess(limit = 30) {
  return useQuery({
    queryKey: ["db-observability", "table-coaccess", limit],
    queryFn: async (): Promise<TableCoaccessEdge[]> => {
      const { data, error } = await supabase.rpc(
        "get_table_coaccess_graph",
        { p_limit: limit },
      );
      if (error) throw error;
      return (data ?? []) as unknown as TableCoaccessEdge[];
    },
    staleTime: QUERY_STALE_TIME.STATIC,
  });
}
