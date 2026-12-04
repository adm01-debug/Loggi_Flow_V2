// Lista de cenarios salvos do WhatIfPanel (extraida para respeitar max-lines).
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SavedScenario } from "@/lib/predictions/whatIfScenarios";

interface WhatIfScenarioListProps {
  scenarios: readonly SavedScenario[];
  onRestore: (scenario: SavedScenario) => void;
  onDelete: (id: string) => void;
}

export function WhatIfScenarioList({
  scenarios,
  onRestore,
  onDelete,
}: WhatIfScenarioListProps) {
  return (
    <ul className="space-y-2">
      {scenarios.map((s) => {
        const gain = s.totalGain;
        return (
          <li
            key={s.id}
            className="flex items-start justify-between gap-2 rounded-md border bg-background p-2"
          >
            <button
              type="button"
              onClick={() => onRestore(s)}
              className="min-w-0 flex-1 text-left"
            >
              <p className="truncate text-sm font-medium">{s.name}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(s.createdAt).toLocaleString("pt-BR")} ·{" "}
                {s.categories.length} mitigação(ões)
              </p>
              <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
                <Badge variant="outline">
                  Base {s.baselineOtif.toFixed(1)}%
                </Badge>
                <Badge variant={gain >= 0 ? "default" : "destructive"}>
                  Proj {s.projectedOtif.toFixed(1)}% ({gain >= 0 ? "+" : ""}
                  {gain.toFixed(1)})
                </Badge>
                <Badge variant="secondary">
                  Conf {Math.round(s.confidence * 100)}%
                </Badge>
              </div>
            </button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(s.id)}
              aria-label={`Remover cenário ${s.name}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
