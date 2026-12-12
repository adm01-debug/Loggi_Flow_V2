import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { History } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface RetomadaRascunhoProps {
  /** Nome do fluxo, no texto que o usuario le ("cotação", "coleta"). */
  fluxo: string;
  /** O que exatamente ficou guardado (ex.: nome do arquivo importado). */
  detalhe?: string;
  salvoEm: number;
  onContinuar: () => void;
  onComecarDeNovo: () => void;
}

/**
 * Etapa 093 do plano de UX: rascunho nunca volta sozinho. O usuario ve quando
 * parou e escolhe entre retomar e comecar do zero.
 */
export function RetomadaRascunho({
  fluxo,
  detalhe,
  salvoEm,
  onContinuar,
  onComecarDeNovo,
}: RetomadaRascunhoProps) {
  const quando = format(new Date(salvoEm), "dd/MM 'às' HH:mm", {
    locale: ptBR,
  });
  return (
    <Alert className="border-primary/40 bg-primary/5">
      <History className="h-4 w-4" />
      <AlertTitle>Rascunho de {fluxo} salvo em {quando}</AlertTitle>
      <AlertDescription className="space-y-3">
        {detalhe && (
          <p className="text-xs font-medium text-muted-foreground break-all">
            {detalhe}
          </p>
        )}
        <p>
          Você começou este preenchimento e saiu antes de concluir. Pode
          continuar de onde parou ou começar do zero.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={onContinuar}>
            Continuar de onde parei
          </Button>
          <Button size="sm" variant="outline" onClick={onComecarDeNovo}>
            Começar de novo
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
