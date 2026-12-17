import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveTable, type ResponsiveColumn } from "@/components/common/ResponsiveTable";
import {
  useContractHealth,
  type SaudeContrato,
} from "@/hooks/integrations/useContractHealth";
import { formatDateTime } from "@/lib/formatters";

/**
 * Cada integração de entrada valida o payload recebido e grava o resultado em
 * `contract_test_logs`. Quando um parceiro muda o formato, o erro ficava só no banco
 * e a primeira pista era a entrega que não atualizava.
 */

const ROTULO: Record<SaudeContrato["situacao"], string> = {
  ok: "Contrato em dia",
  alerta: "Payload recusado",
  ruido: "Só teste interno",
};

const VARIANTE: Record<
  SaudeContrato["situacao"],
  "destructive" | "outline" | "secondary"
> = { alerta: "destructive", ruido: "outline", ok: "secondary" };

function Situacao({ saude }: { saude: SaudeContrato }) {
  return (
    <Badge variant={VARIANTE[saude.situacao]}>{ROTULO[saude.situacao]}</Badge>
  );
}

/** Cabeçalho: só afirma "nenhuma recusa" quando a leitura de fato deu certo. */
function subtitulo(semLeitura: boolean, comAlerta: number): string {
  if (semLeitura) {
    return "Validação do formato dos dados que as integrações recebem (últimos 90 dias).";
  }
  if (comAlerta > 0) return `${comAlerta} integração(ões) recusando payload`;
  return "Nenhuma integração recusando payload de parceiro";
}

const COLUNAS: ResponsiveColumn<SaudeContrato>[] = [
  {
    key: "integracao",
    header: "Integração",
    priority: 1,
    render: (l) => <span className="text-sm font-medium">{l.integracao}</span>,
  },
  {
    key: "situacao",
    header: "Situação",
    priority: 1,
    mobileLabel: "Situação",
    render: (l) => <Situacao saude={l} />,
  },
  {
    key: "validacoes",
    header: "Validações",
    priority: 2,
    mobileLabel: "Validações",
    render: (l) => (
      <div className="text-sm">
        {l.total}
        <span className="block text-xs text-muted-foreground">
          {l.invalidosReais} recusado(s)
          {l.sondaLegado > 0 ? ` · ${l.sondaLegado} de teste interno` : ""}
        </span>
      </div>
    ),
  },
  {
    key: "latencia",
    header: "Latência média",
    priority: 3,
    mobileLabel: "Latência média",
    className: "text-sm text-muted-foreground",
    render: (l) =>
      l.latenciaMediaMs !== null ? `${l.latenciaMediaMs} ms` : "—",
  },
  {
    key: "ultimo",
    header: "Última · último erro",
    priority: 3,
    mobileLabel: "Última validação",
    render: (l) => (
      <div className="text-sm">
        {l.ultimoEm ? formatDateTime(l.ultimoEm) : "—"}
        {l.ultimoErro && (
          <span className="block text-xs text-destructive">{l.ultimoErro}</span>
        )}
      </div>
    ),
  },
];

interface CorpoProps {
  isLoading: boolean;
  isError: boolean;
  mensagemErro: string;
  linhas: SaudeContrato[];
}

function Corpo({ isLoading, isError, mensagemErro, linhas }: CorpoProps) {
  if (isLoading) return <Skeleton className="h-32 w-full" />;
  if (isError) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="py-6 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">
              Não foi possível ler a saúde dos contratos.
            </p>
            <p className="text-sm text-muted-foreground">
              {mensagemErro}. Esta leitura é só para administradores.
            </p>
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
            Nenhuma validação registrada nos últimos 90 dias.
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
          keyExtractor={(l) => l.integracao}
          ariaLabel="Saúde dos contratos de integração"
        />
      </CardContent>
    </Card>
  );
}

export function ContractHealthPanel() {
  const { data, isLoading, isFetching, isError, error, refetch } =
    useContractHealth();

  const linhas = data ?? [];
  const comAlerta = linhas.filter((l) => l.situacao === "alerta").length;
  const mensagemErro =
    error instanceof Error
      ? error.message
      : "falha ao ler a saúde dos contratos";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Saúde dos contratos de integração
          </h2>
          <p className="text-sm text-muted-foreground">
            {subtitulo(isLoading || isError, comAlerta)}
          </p>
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
      />
    </div>
  );
}

export default ContractHealthPanel;
