import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

export interface WalHealth {
  db_size_bytes: number;
  wal_size_bytes: number | null;
  wal_to_db_ratio: number | null;
  checkpoint_timeout_s: number | null;
  max_wal_size_mb: number | null;
  severity: "critical" | "warning" | "ok" | "unknown";
  recommendation: string;
}

export function useWalHealth() {
  return useQuery({
    queryKey: ["wal-health"],
    queryFn: async (): Promise<WalHealth | null> => {
      const { data, error } = await supabase.rpc("get_wal_health");
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return (row ?? null) as WalHealth | null;
    },
    staleTime: QUERY_STALE_TIME.DASHBOARD,
    refetchInterval: 5 * 60_000,
    refetchIntervalInBackground: false,
  });
}
