/* eslint-disable max-lines */
/* eslint-disable jsx-a11y/no-static-element-interactions
   Etapa 147: o no recebe role/tabIndex/handler por spread (ACIONAVEL ou propsLinha),
   o que o jsx-a11y nao consegue provar; o comportamento ja existe e esta testado. */
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Conciliacao } from "@/hooks";
import { ACIONAVEL, onKeyDownAcionavel } from "@/lib/cardAcionavel";

const TIPOS_CONCILIACAO = [
  { value: "faturas_entregas", label: "Faturas x Entregas" },
  { value: "custos_previstos_realizados", label: "Custos Previstos x Realizados" },
  { value: "pagamentos_notas", label: "Pagamentos x Notas Fiscais" },
];

interface ConciliacaoListProps {
  conciliacoes: Conciliacao[];
  isLoading: boolean;
  selectedId: string | undefined;
  onSelect: (c: Conciliacao) => void;
  /** Etapa 105: retomar uma conciliacao em rascunho/andamento de onde parou. */
  onRetomar?: (c: Conciliacao) => void;
}

export function ConciliacaoList({ conciliacoes, isLoading, selectedId, onSelect, onRetomar }: ConciliacaoListProps) {
  return (
    <div className="card-base">
      <h3 className="font-semibold mb-4">Conciliações</h3>
      {(() => {
        if (isLoading) {
          return (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          );
        }
        if (conciliacoes.length === 0) {
          return <p className="text-sm text-muted-foreground text-center py-8">Nenhuma conciliação</p>;
        }
        return (
        <ScrollArea className="h-[400px]">
          <div className="space-y-2 pr-4">
            {conciliacoes.map((c) => (
              // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
              <div
                key={c.id}
                onClick={() => onSelect(c)}
                {...ACIONAVEL}
                aria-label={`Selecionar conciliação ${c.nome}`}
                onKeyDown={onKeyDownAcionavel(() => onSelect(c))}
                className={cn(
                  "p-3 rounded-lg cursor-pointer transition-all border",
                  selectedId === c.id
                    ? "border-primary bg-primary/5"
                    : "border-transparent hover:bg-muted/50"
                )}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{c.nome}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {TIPOS_CONCILIACAO.find((t) => t.value === c.tipo)?.label}
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className={cn("text-xs",
                      c.status === "concluida" && "bg-success/20 text-success",
                      c.status === "em_andamento" && "bg-primary/20 text-primary"
                    )}
                  >
                    {c.status === "rascunho" && "Rascunho"}
                    {c.status === "em_andamento" && "Em andamento"}
                    {c.status === "concluida" && "Concluída"}
                    {c.status === "arquivada" && "Arquivada"}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                  <span>{c.total_itens_importados} itens</span>
                  {c.total_divergencias > 0 && (
                    <span className="text-warning">{c.total_divergencias} diverg.</span>
                  )}
                </div>
                {(c.status === "rascunho" || c.status === "em_andamento") && (
                  <button
                    type="button"
                    className="mt-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={(evento) => {
                      evento.stopPropagation();
                      (onRetomar ?? onSelect)(c);
                    }}
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    {c.total_itens_importados > 0
                      ? "Retomar de onde parou"
                      : "Retomar rascunho"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </ScrollArea>
        );
      })()}
    </div>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export { TIPOS_CONCILIACAO };
