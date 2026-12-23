import { AlertTriangle, CheckCircle2, Layers, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveTable, type ResponsiveColumn } from "@/components/common/ResponsiveTable";
import {
  useVersoesDeContrato,
  type VersaoDoParceiro,
} from "@/hooks/integrations/useVersoesDeContrato";
import { formatDateTime } from "@/lib/formatters";

/**
 * Etapa 123: quem ainda manda v1 e qual campo o parceiro está deixando de mandar.
 *
 * Sem esta tela a descontinuação do v1 (etapa 124) seria no escuro — e a recusa
 * por campo só existia no log da edge function, que ninguém lê.
 */

function Versoes({ versoes }: { versoes: Record<string, number> }) {
  const entradas = Object.entries(versoes).sort((a, b) => b[1] - a[1]);
  if (entradas.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {entradas.map(([versao, total]) => (
        <Badge
          key={versao}
          variant={versao === "v1" ? "outline" : "secondary"}
        >
          {versao} · {total}
        </Badge>
      ))}
    </div>
  );
}

function Recusas({ campos }: { campos: VersaoDoParceiro["camposRecusados"] }) {
  if (campos.length === 0) {
    return <span className="text-sm text-muted-foreground">Nenhuma recusa</span>;
  }
  return (
    <div className="text-sm space-y-0.5">
      {campos.slice(0, 3).map((c) => (
        <span key={c.campo} className="block text-destructive">
          {c.campo} · {c.total}
        </span>
      ))}
      {campos.length > 3 && (
        <span className="block text-xs text-muted-foreground">
          +{campos.length - 3} campo(s)
        </span>
      )}
    </div>
  );
}

const COLUNAS: ResponsiveColumn<VersaoDoParceiro>[] = [
  {
    key: "parceiro",
    header: "Parceiro",
    priority: 1,
    render: (l) => <span className="text-sm font-medium">{l.parceiro}</span>,
  },
  {
    key: "versoes",
    header: "Versões usadas",
    priority: 1,
    mobileLabel: "Versões",
    render: (l) => <Versoes versoes={l.versoes} />,
  },
  {
    key: "ultima",
    header: "Última versão",
    priority: 2,
    mobileLabel: "Última versão",
    render: (l) => (
      <div className="text-sm">
        {l.ultima ?? "—"}
        {l.ultimaEm && (
          <span className="block text-xs text-muted-foreground">
            {formatDateTime(l.ultimaEm)}
          </span>
        )}
      </div>
    ),
  },
  {
    key: "recusas",
    header: "Campos recusados",
    priority: 2,
    mobileLabel: "Campos recusados",
    render: (l) => <Recusas campos={l.camposRecusados} />,
  },
];

interface CorpoProps {
  isLoading: boolean;
  isError: boolean;
  mensagemErro: string;
  linhas: VersaoDoParceiro[];
  onRetry: () => void;
}

function Corpo({ isLoading, isError, mensagemErro, linhas, onRetry }: CorpoProps) {
  if (isLoading) return <Skeleton className="h-32 w-full" />;
  if (isError) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="py-6 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div className="space-y-2">
            <p className="font-medium">
              Não foi possível ler as versões dos contratos.
            </p>
            <p className="text-sm text-muted-foreground">
              {mensagemErro}. Esta leitura é só para administradores.
            </p>
            <Button variant="outline" size="sm" onClick={onRetry}>
              Tentar de novo
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }
  if (linhas.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
          <p className="text-muted-foreground">
            Nenhuma entrega de webhook registrada nos últimos 30 dias.
          </p>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardContent className="p-0">
        <ResponsiveTable
          data={linhas}
          columns={COLUNAS}
          keyExtractor={(l) => l.parceiro}
          ariaLabel="Versões de contrato por parceiro"
        />
      </CardContent>
    </Card>
  );
}

/** `true` quando algum parceiro ainda entrega em v1 — a pergunta da etapa 124. */
export function aindaUsaV1(linhas: VersaoDoParceiro[]): string[] {
  return linhas
    .filter((l) => (l.versoes.v1 ?? 0) > 0)
    .map((l) => l.parceiro);
}

export function ContractVersionsPanel() {
  const { data, isLoading, isFetching, isError, error, refetch } =
    useVersoesDeContrato();

  const linhas = data ?? [];
  const emV1 = aindaUsaV1(linhas);
  const mensagemErro =
    error instanceof Error ? error.message : "falha ao ler as versões";

  const subtitulo = isError
    ? "Versão do contrato usada por cada parceiro (últimos 30 dias)."
    : emV1.length > 0
      ? `${emV1.length} parceiro(s) ainda em v1: ${emV1.join(", ")}`
      : "Nenhum parceiro em v1 — a descontinuação pode ser avaliada";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            Versões de contrato
          </h2>
          <p className="text-sm text-muted-foreground">{subtitulo}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw
            className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`}
          />
          Atualizar
        </Button>
      </div>

      <Corpo
        isLoading={isLoading}
        isError={isError}
        mensagemErro={mensagemErro}
        linhas={linhas}
        onRetry={() => void refetch()}
      />
    </div>
  );
}
