import { useState } from "react";
import { DetailSheet } from "@/components/common/DetailSheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Copy, Check, Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { useQueryDetail, useQueryIndexSuggestion } from "../hooks/useQueryDetail";
import { useProposeIndex } from "../hooks/useIndexProposals";

interface Props {
  queryid: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const confidenceColor: Record<string, string> = {
  high: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  medium: "bg-amber-500/15 text-amber-600 border-amber-500/30",
  low: "bg-muted text-muted-foreground",
};

export function QueryDetailDialog({ queryid, open, onOpenChange }: Props) {
  const { data: detail, isLoading } = useQueryDetail(open ? queryid : null);
  const { data: suggestions } = useQueryIndexSuggestion(open ? queryid : null);
  const propose = useProposeIndex();
  const [copied, setCopied] = useState<string | null>(null);

  const copy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    toast.success("Copiado para a área de transferência");
    setTimeout(() => setCopied(null), 2000);
  };

  const campos = detail
    ? [
        {
          label: "Query",
          fullWidth: true,
          value: (
            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase">SQL</span>
                <Button size="sm" variant="ghost" aria-label="Copiar a query" onClick={() => copy(detail.query_text, "q")}>
                  {copied === "q" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                </Button>
              </div>
              <pre className="text-xs font-mono whitespace-pre-wrap break-all max-h-40 overflow-y-auto">
                {detail.query_text}
              </pre>
            </div>
          ),
        },
        { label: "Chamadas", value: <span className="text-sm font-semibold tabular-nums">{detail.calls.toLocaleString("pt-BR")}</span> },
        { label: "Média", value: <span className="text-sm font-semibold tabular-nums">{`${Number(detail.mean_exec_ms).toFixed(2)} ms`}</span> },
        { label: "Total", value: <span className="text-sm font-semibold tabular-nums">{`${Number(detail.total_exec_ms).toFixed(0)} ms`}</span> },
        { label: "Máx", value: <span className="text-sm font-semibold tabular-nums">{`${Number(detail.max_exec_ms).toFixed(2)} ms`}</span> },
        { label: "Mín", value: <span className="text-sm font-semibold tabular-nums">{`${Number(detail.min_exec_ms).toFixed(2)} ms`}</span> },
        { label: "Desvio", value: <span className="text-sm font-semibold tabular-nums">{`${Number(detail.stddev_exec_ms).toFixed(2)} ms`}</span> },
        { label: "Linhas", value: <span className="text-sm font-semibold tabular-nums">{detail.rows_returned.toLocaleString("pt-BR")}</span> },
        { label: "Cache hit", value: <span className="text-sm font-semibold tabular-nums">{detail.cache_hit_pct !== null ? `${detail.cache_hit_pct}%` : "—"}</span> },
      ]
    : [];

  return (
    <DetailSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Query #${queryid}`}
      subtitle="Estatísticas de execução + sugestão heurística de índice."
      size="lg"
      fields={campos}
    >
        {isLoading && <Skeleton className="h-40 w-full" />}

        {detail && suggestions && suggestions.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-amber-500" />
                  Sugestões de otimização
                </h4>
                {suggestions.map((s, i) => (
                  <div key={i} className="rounded-lg border bg-card p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={confidenceColor[s.confidence]}>
                        {s.confidence}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{s.suggestion_type}</span>
                    </div>
                    <p className="text-sm">{s.rationale}</p>
                    <div className="flex items-center justify-between gap-2 rounded bg-muted/50 p-2">
                      <code className="text-xs font-mono break-all">{s.recommended_ddl}</code>
                      <div className="flex gap-1 shrink-0">
                        <Button size="sm" variant="ghost" onClick={() => copy(s.recommended_ddl, `s-${i}`)}>
                          {copied === `s-${i}` ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        </Button>
                        {s.suggestion_type !== "manual_review" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={propose.isPending}
                            onClick={() =>
                              propose.mutate({
                                queryid,
                                target_table: s.target_table,
                                target_columns: s.target_columns,
                                ddl: s.recommended_ddl,
                                rationale: s.rationale,
                                confidence: s.confidence,
                              })
                            }
                          >
                            Propor
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
        )}
    </DetailSheet>
  );
}
