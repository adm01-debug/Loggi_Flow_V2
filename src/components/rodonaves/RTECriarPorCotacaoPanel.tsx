import { Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RTECriarPorCotacaoPanelProps {
  valor: string;
  onValorChange: (valor: string) => void;
  onCancelar: () => void;
  onCriar: () => void;
}

// Etapa 078: a criacao por cotacao abre como painel dentro do dialogo de
// detalhe da coleta. Antes era um Dialog proprio, empilhado sobre ele.
export function RTECriarPorCotacaoPanel({
  valor,
  onValorChange,
  onCancelar,
  onCriar,
}: RTECriarPorCotacaoPanelProps) {
  return (
    <div className="p-3 rounded-lg border space-y-3">
      <div className="font-semibold text-sm flex items-center gap-1">
        <Package className="w-4 h-4" />
        Criar coleta na RTE pela cotação
      </div>
      <div className="space-y-2">
        <Label htmlFor="rte-cotacao-id">ID da cotação (protocolo)</Label>
        <Input
          id="rte-cotacao-id"
          value={valor}
          onChange={(e) => onValorChange(e.target.value)}
          placeholder="Ex: QT-12345"
        />
        <p className="text-xs text-muted-foreground">
          O protocolo devolvido pela RTE fica salvo nesta coleta.
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button size="sm" onClick={onCriar}>
          Criar coleta
        </Button>
      </div>
    </div>
  );
}
