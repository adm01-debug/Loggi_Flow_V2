import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, FileText, MapPin, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "@/lib/formatters";
import type { DespachoConcluidoDados } from "@/components/freight/DespacharCotacao";

interface DespachoConcluidoProps {
  dados: DespachoConcluidoDados;
  onVerCotacoes: () => void;
  onNovaCotacao: () => void;
}

/**
 * Etapa 098: o fluxo de cotacao terminava em `resetFlow`, devolvendo o operador
 * ao formulario vazio sem dizer o que foi criado. Esta tela mostra a cotação
 * registrada, o registro onde ela fica e a próxima ação sugerida.
 */
export function DespachoConcluido({
  dados,
  onVerCotacoes,
  onNovaCotacao,
}: DespachoConcluidoProps) {
  return (
    <Card className="border-success/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-success" />
          Despacho registrado com {dados.transportadoraNome}
        </CardTitle>
        <CardDescription>
          A cotação da entrega {dados.entregaNumero} ficou salva e já está
          marcada como selecionada. Código {dados.cotacaoId.slice(0, 8)}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-border/50 p-3">
            <p className="text-[10px] uppercase font-bold text-muted-foreground">
              Valor registrado
            </p>
            <p className="text-lg font-bold text-primary">
              {formatCurrency(dados.valorTotal)}
            </p>
          </div>
          <div className="rounded-lg border border-border/50 p-3">
            <p className="text-[10px] uppercase font-bold text-muted-foreground">
              Prazo
            </p>
            <p className="text-lg font-bold">{dados.prazoDias ?? "-"} dias</p>
          </div>
          <div className="rounded-lg border border-border/50 p-3">
            <p className="text-[10px] uppercase font-bold text-muted-foreground">
              Entrega
            </p>
            <p className="text-sm font-bold truncate">{dados.entregaNumero}</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Próxima ação sugerida: acompanhar a entrega até o despacho. A cotação
          aparece em Cotações Salvas, agrupada por entrega.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onNovaCotacao}>
            <Plus className="w-4 h-4 mr-1" />
            Nova cotação
          </Button>
          <Button variant="outline" asChild>
            <Link to={`/entregas/${dados.entregaId}`}>
              <MapPin className="w-4 h-4 mr-1" />
              Acompanhar entrega
            </Link>
          </Button>
          <Button onClick={onVerCotacoes}>
            <FileText className="w-4 h-4 mr-1" />
            Ver cotações registradas
            <ArrowRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
