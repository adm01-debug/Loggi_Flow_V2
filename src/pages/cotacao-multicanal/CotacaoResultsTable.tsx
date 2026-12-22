import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { CheckCircle2, Clock, AlertCircle, DollarSign, Globe, MessageCircle, Mail, Star } from "lucide-react";
import type { CotacaoMulticanal } from "@/hooks/logistics/useCotacoesMulticanal";
import { formatCurrency } from "@/lib/formatters";

function canalBadge(canal: string) {
  switch (canal) {
    case 'api': return <Badge className="bg-success/10 text-success border-success/20"><Globe className="w-3 h-3 mr-1" />API</Badge>;
    case 'whatsapp': return <Badge className="bg-success/10 text-success border-success/20"><MessageCircle className="w-3 h-3 mr-1" />WhatsApp</Badge>;
    case 'email': return <Badge className="bg-primary/10 text-primary border-primary/20"><Mail className="w-3 h-3 mr-1" />Email</Badge>;
    default: return null;
  }
}

function statusBadge(status: string) {
  switch (status) {
    case 'respondido': return <Badge variant="default" className="bg-success"><CheckCircle2 className="w-3 h-3 mr-1" />Respondido</Badge>;
    case 'pendente': return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" />Pendente</Badge>;
    case 'expirado': return <Badge variant="destructive"><AlertCircle className="w-3 h-3 mr-1" />Expirado</Badge>;
    case 'selecionado': return <Badge className="bg-primary/10 text-primary border-primary/20"><Star className="w-3 h-3 mr-1" />Selecionada</Badge>;
    default: return null;
  }
}

interface CotacaoResultsTableProps {
  cotacoes: CotacaoMulticanal[];
  melhorCotacao: CotacaoMulticanal | null;
  onRegistrar: (cotacaoId: string) => void;
  onEscolher: (cotacaoId: string) => void;
}

function nomeTransportadora(cotacao: CotacaoMulticanal) {
  return (
    cotacao.transportadora?.nome_fantasia ||
    cotacao.transportadora?.razao_social ||
    "Transportadora não identificada"
  );
}

export function CotacaoResultsTable({ cotacoes, melhorCotacao, onRegistrar, onEscolher }: CotacaoResultsTableProps) {
  if (cotacoes.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <DollarSign className="w-5 h-5 text-success" />
          Cotações Recebidas ({cotacoes.length})
        </CardTitle>
        {melhorCotacao && (
          <CardDescription>
            🏆 Melhor cotação: <strong>{nomeTransportadora(melhorCotacao)}</strong> — R${" "}
            {melhorCotacao.valor_cotado?.toFixed(2)}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        <ResponsiveTable
          ariaLabel="Cotações recebidas"
          data={[...cotacoes].sort((a, b) => {
            if (a.valor_cotado === null) return 1;
            if (b.valor_cotado === null) return -1;
            return a.valor_cotado - b.valor_cotado;
          })}
          keyExtractor={(cot) => cot.id}
          rowClassName={(cot) => (melhorCotacao?.id === cot.id ? "bg-success/5" : undefined)}
          columns={[
            {
              key: "transportadora",
              header: "Transportadora",
              className: "font-medium",
              render: (cot) => (
                <>
                  {melhorCotacao?.id === cot.id && (
                    <Star className="w-4 h-4 text-warning inline mr-1" />
                  )}
                  {nomeTransportadora(cot)}
                </>
              ),
            },
            {
              key: "valor",
              header: "Valor",
              className: "font-semibold",
              render: (cot) =>
                cot.valor_cotado !== null ? formatCurrency(cot.valor_cotado) : "-",
            },
            {
              key: "status",
              header: "Status",
              render: (cot) => statusBadge(cot.status),
            },
            {
              key: "prazo",
              header: "Prazo",
              priority: 2,
              render: (cot) => (cot.prazo_dias !== null ? `${cot.prazo_dias} dias` : "-"),
            },
            {
              key: "canal",
              header: "Canal",
              priority: 2,
              render: (cot) => canalBadge(cot.canal),
            },
            {
              key: "obs",
              header: "Obs",
              priority: 3,
              className: "text-xs text-muted-foreground max-w-[200px] truncate",
              render: (cot) => cot.observacoes ?? "",
            },
            {
              key: "acao",
              header: "",
              headClassName: "w-10",
              render: (cot) => (
                <>
                  {cot.status === "pendente" && (
                    <Button size="sm" variant="outline" onClick={() => onRegistrar(cot.id)}>
                      Registrar
                    </Button>
                  )}
                  {cot.status === "respondido" && (
                    <Button size="sm" onClick={() => onEscolher(cot.id)}>
                      Escolher
                    </Button>
                  )}
                </>
              ),
            },
          ]}
        />
      </CardContent>
    </Card>
  );
}
