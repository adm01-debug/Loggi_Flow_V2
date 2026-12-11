import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  MapPin,
  Package,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ErrorState } from "@/components/common/ErrorState";
import { EmptyState } from "@/components/common/EmptyState";
import { useDespacharCotacao } from "@/hooks/logistics/useDespacharCotacao";
import { formatCurrency } from "@/lib/formatters";
import type { QuotationResult } from "@/hooks/logistics/useFreightQuotation";

interface DespacharCotacaoProps {
  result: QuotationResult;
  destino?: string;
  pesoKg?: number;
  volumes?: number;
  onVoltar: () => void;
  onConcluir: () => void;
}

/**
 * Etapa 086: o `selectAndAdvance` do fluxo de cotacao levava o passo para
 * "despachar" e a tela nao desenhava nada -- "Selecionar" parece nao fazer
 * efeito. Este cartao fecha o passo: escolhe a entrega que recebe a
 * transportadora escolhida e grava a cotacao em `cotacoes_frete`.
 */
export function DespacharCotacao({
  result,
  destino,
  pesoKg,
  volumes,
  onVoltar,
  onConcluir,
}: DespacharCotacaoProps) {
  const { entregas, isLoading, isError, refetch, confirmar } =
    useDespacharCotacao();
  const [entregaId, setEntregaId] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const handleConfirmar = () => {
    if (!entregaId) return;
    confirmar.mutate(
      {
        entrega_id: entregaId,
        transportadora_id: result.transportadora_id,
        valor: result.valor_total,
        prazo_dias: result.prazo_dias ?? null,
        observacoes: observacoes.trim() || null,
      },
      { onSuccess: () => onConcluir() },
    );
  };

  let conteudoEntregas: ReactNode;
  if (isError) {
    conteudoEntregas = (
      <ErrorState
        title="Erro ao carregar entregas"
        description="Nao foi possivel listar as entregas disponiveis para despacho."
        onRetry={() => refetch()}
      />
    );
  } else if (isLoading) {
    conteudoEntregas = (
      <p className="text-sm text-muted-foreground">Carregando entregas...</p>
    );
  } else if (entregas.length === 0) {
    conteudoEntregas = (
      <EmptyState
        icon={Package}
        title="Nenhuma entrega aguardando despacho"
        description="Cadastre ou mova uma entrega para despacho e volte aqui."
      />
    );
  } else {
    conteudoEntregas = (
      <div className="space-y-2">
        <Label htmlFor="entrega-despacho">Entrega</Label>
        <Select value={entregaId} onValueChange={setEntregaId}>
          <SelectTrigger id="entrega-despacho">
            <SelectValue placeholder="Selecione a entrega" />
          </SelectTrigger>
          <SelectContent>
            {entregas.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.numero_entrega} - {e.endereco_entrega}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  return (
    <Card className="border-primary/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Truck className="w-5 h-5 text-primary" />
          Despachar com {result.transportadora_nome}
        </CardTitle>
        <CardDescription>
          Escolha a entrega que vai com esta transportadora para registrar a
          cotacao escolhida.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-lg border border-border/50 p-3">
            <p className="text-[10px] uppercase font-bold text-muted-foreground">
              Valor total
            </p>
            <p className="text-lg font-bold text-primary">
              {formatCurrency(result.valor_total)}
            </p>
          </div>
          <div className="rounded-lg border border-border/50 p-3">
            <p className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" /> Prazo
            </p>
            <p className="text-lg font-bold">{result.prazo_dias ?? "-"} dias</p>
          </div>
          <div className="rounded-lg border border-border/50 p-3">
            <p className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
              <MapPin className="w-3 h-3" /> Destino
            </p>
            <p className="text-sm font-bold truncate">
              {destino || result.regiao_destino || "-"}
            </p>
          </div>
          <div className="rounded-lg border border-border/50 p-3">
            <p className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
              <Package className="w-3 h-3" /> Carga
            </p>
            <p className="text-sm font-bold">
              {pesoKg ?? "-"} kg
              {volumes ? ` / ${volumes} vol.` : ""}
            </p>
          </div>
        </div>

        {conteudoEntregas}

        <div className="space-y-2">
          <Label htmlFor="observacoes-despacho">Observacoes (opcional)</Label>
          <Textarea
            id="observacoes-despacho"
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Instrucoes para a transportadora"
            rows={2}
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onVoltar}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            Voltar aos resultados
          </Button>
          <Button
            onClick={handleConfirmar}
            disabled={!entregaId || confirmar.isPending}
          >
            <CheckCircle className="w-4 h-4 mr-1" />
            {confirmar.isPending ? "Registrando..." : "Confirmar despacho"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
