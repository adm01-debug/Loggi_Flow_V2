import type { MEOrder } from "./types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { ResponsiveColumn } from "@/components/common/ResponsiveTable";
import { Info, Printer } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";

export function statusColor(
  status: string,
): "default" | "secondary" | "outline" | "destructive" {
    switch (status) {
      case "released":
        return "default";
      case "posted":
        return "secondary";
      case "delivered":
        return "outline";
      case "canceled":
        return "destructive";
      default:
        return "secondary";
    }
  };


interface Props {
  selecionado: (id: string) => boolean;
  aoAlternarSelecao: (id: string) => void;
  verDetalhe: (id: string) => void;
  imprimirArquivo: (id: string) => void;
  verDetalhePendente: boolean;
  imprimirPendente: boolean;
}

/** Colunas da tabela de etiquetas (extraidas por max-lines). */
export const colunasDasEtiquetas = ({
  selecionado,
  aoAlternarSelecao,
  verDetalhe,
  imprimirArquivo,
  verDetalhePendente,
  imprimirPendente,
}: Props): ResponsiveColumn<MEOrder>[] =>
    [
    {
      key: "selecao",
      header: "Selecionar",
      priority: 1,
      className: "w-10",
      headClassName: "w-10",
      mobileLabel: "Selecionar",
      render: (o) => (
        <Checkbox
          checked={selecionado(o.id)}
          onCheckedChange={() => aoAlternarSelecao(o.id)}
          aria-label={`Selecionar etiqueta ${o.id?.substring(0, 8)}`}
        />
      ),
    },
    {
      key: "id",
      header: "ID",
      priority: 3,
      mobileLabel: "ID",
      className: "font-mono text-xs",
      render: (o) => `${o.id?.substring(0, 8)}...`,
    },
    {
      key: "servico",
      header: "Serviço",
      priority: 1,
      render: (o) => o.service || "-",
    },
    {
      key: "destino",
      header: "Destino",
      priority: 2,
      mobileLabel: "Destino",
      className: "text-xs",
      render: (o) => o.to?.postal_code || "-",
    },
    {
      key: "status",
      header: "Status",
      priority: 1,
      render: (o) => (
        <Badge variant={statusColor(o.status || "")}>
          {o.status || "-"}
        </Badge>
      ),
    },
    {
      key: "valor",
      header: "Valor",
      priority: 2,
      mobileLabel: "Valor",
      className: "font-semibold",
      render: (o) =>
        o.price ? formatCurrency(parseFloat(o.price)) : "-",
    },
    {
      key: "rastreio",
      header: "Rastreio",
      priority: 2,
      mobileLabel: "Rastreio",
      className: "font-mono text-xs",
      render: (o) => o.tracking || "-",
    },
    {
      key: "acoes",
      header: "",
      priority: 1,
      className: "w-20",
      headClassName: "w-20",
      mobileLabel: "Ações",
      render: (o) => (
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Detalhes da etiqueta"
            onClick={() => verDetalhe(o.id)}
            disabled={verDetalhePendente}
          >
            <Info className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Imprimir etiqueta"
            onClick={() => imprimirArquivo(o.id)}
            disabled={imprimirPendente}
          >
            <Printer className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ] as ResponsiveColumn<MEOrder>[];
