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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

function LinhaIntegracao({ saude }: { saude: SaudeContrato }) {
  return (
    <TableRow>
      <TableCell className="text-sm font-medium">{saude.integracao}</TableCell>
      <TableCell>
        <Situacao saude={saude} />
      </TableCell>
      <TableCell className="text-sm">
        {saude.total}
        <span className="block text-xs text-muted-foreground">
          {saude.invalidosReais} recusado(s)
          {saude.sondaLegado > 0
            ? ` · ${saude.sondaLegado} de teste interno`
            : ""}
        </span>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {saude.latenciaMediaMs !== null ? `${saude.latenciaMediaMs} ms` : "—"}
      </TableCell>
      <TableCell className="text-sm">
        {saude.ultimoEm ? formatDateTime(saude.ultimoEm) : "—"}
        {saude.ultimoErro && (
          <span className="block text-xs text-destructive">
            {saude.ultimoErro}
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}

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
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Integração</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead>Validações</TableHead>
              <TableHead>Latência média</TableHead>
              <TableHead>Última · último erro</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {linhas.map((l) => (
              <LinhaIntegracao key={l.integracao} saude={l} />
            ))}
          </TableBody>
        </Table>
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
