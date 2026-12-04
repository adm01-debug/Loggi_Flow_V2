// Subcomponentes de apresentacao do WhatIfPanel, extraidos para manter o
// componente dentro do limite de 400 linhas (max-lines).
import { Badge } from "@/components/ui/badge";
import {
  ROOT_CAUSE_LABELS,
  type RootCauseCategory,
} from "@/lib/predictions/rootCauseAnalyzer";
import { cn } from "@/lib/utils";

export interface MetricProps {
  label: string;
  value: number;
  suffix?: string;
  digits?: number;
  neutral?: boolean;
}
export function Metric({
  label,
  value,
  suffix = "",
  digits = 2,
  neutral = false,
}: MetricProps) {
  const positive = value > 0.005;
  const negative = value < -0.005;
  let color: string;
  if (neutral) color = "text-foreground";
  else if (positive) color = "text-success";
  else if (negative) color = "text-destructive";
  else color = "text-muted-foreground";
  return (
    <div className="rounded border bg-muted/20 p-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className={cn("font-semibold tabular-nums", color)}>
        {positive ? "+" : ""}
        {value.toFixed(digits)}
        {suffix}
      </p>
    </div>
  );
}

export function CatList({
  title,
  items,
}: {
  title: string;
  items: readonly RootCauseCategory[];
}) {
  return (
    <div className="rounded border bg-muted/10 p-2">
      <p className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      {items.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">—</p>
      ) : (
        <div className="flex flex-wrap gap-1">
          {items.map((c) => (
            <Badge key={c} variant="outline" className="text-[10px]">
              {ROOT_CAUSE_LABELS[c]}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
