import { useState } from "react";
import { AlertTriangle, FileCheck2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ResponsiveTable, type ResponsiveColumn } from "@/components/common/ResponsiveTable";
import {
  useReceiptAudit,
  rotuloOcr,
  rotuloUpload,
  type FiltroComprovante,
  type RegistroComprovante,
} from "@/hooks/security/useReceiptAudit";
import { formatDateTime, formatFileSize } from "@/lib/formatters";

/**
 * Trilha de upload de comprovante de entrega (`delivery_receipt_audit`):
 * quem enviou, qual arquivo, em qual entrega, se subiu e como ficou o OCR.
 */

function Traco() {
  return <span className="text-muted-foreground">—</span>;
}

const COLUNAS: ResponsiveColumn<RegistroComprovante>[] = [
  {
    key: "quando",
    header: "Quando",
    priority: 2,
    render: (r) => <span className="whitespace-nowrap text-sm">{formatDateTime(r.criadoEm)}</span>,
  },
  {
    key: "entrega",
    header: "Entrega",
    priority: 1,
    render: (r) => <span className="text-sm">{r.numeroEntrega ?? <Traco />}</span>,
  },
  {
    key: "arquivo",
    header: "Arquivo",
    priority: 1,
    render: (r) => (
      <span className="text-sm">
        {r.arquivo}
        <span className="block text-xs text-muted-foreground">
          {r.tamanhoBytes !== null ? formatFileSize(r.tamanhoBytes) : ""}
          {r.tipoArquivo ? ` · ${r.tipoArquivo}` : ""}
        </span>
      </span>
    ),
  },
  {
    key: "usuario",
    header: "Enviado por",
    priority: 2,
    render: (r) => <span className="text-sm">{r.usuario ?? <Traco />}</span>,
  },
  {
    key: "upload",
    header: "Upload",
    priority: 1,
    render: (r) => (
      <span>
        <Badge variant={r.falhou ? "destructive" : "secondary"}>{rotuloUpload(r.statusUpload)}</Badge>
        {r.erro && r.destacarErro && (
          <span className="block text-xs text-destructive mt-1">{r.erro}</span>
        )}
      </span>
    ),
  },
  {
    key: "ocr",
    header: "OCR",
    priority: 2,
    render: (r) => <span className="text-sm">{r.falhou ? <Traco /> : rotuloOcr(r.statusOcr)}</span>,
  },
];

export function ReceiptAuditPanel() {
  const [filtro, setFiltro] = useState<FiltroComprovante>("todos");
  const { data, isLoading, isFetching, isError, error, refetch } =
    useReceiptAudit(filtro);
  const registros = data ?? [];
  const mensagemErro =
    error instanceof Error ? error.message : "falha ao ler o histórico";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-primary" />
            Comprovantes de entrega
          </h2>
          <p className="text-sm text-muted-foreground">
            Cada tentativa de envio de comprovante (últimas 200).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={filtro === "todos" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltro("todos")}
          >
            Todos
          </Button>
          <Button
            variant={filtro === "falhas" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltro("falhas")}
          >
            <AlertTriangle className="h-4 w-4 mr-2" />
            Somente falhas
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            aria-label="Recarregar comprovantes"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      {isLoading && (
        <div className="text-center py-8 text-muted-foreground">
          Carregando comprovantes...
        </div>
      )}

      {!isLoading && isError && (
        <Card className="border-destructive/40">
          <CardContent className="py-6 text-center space-y-3">
            <p className="text-sm text-destructive">
              Não foi possível ler o histórico: {mensagemErro}
            </p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Tentar de novo
            </Button>
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && registros.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center">
            <FileCheck2 className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground">
              {filtro === "falhas"
                ? "Nenhum envio de comprovante falhou."
                : "Nenhum comprovante enviado ainda. As linhas aparecem aqui quando alguém anexa um comprovante em uma entrega."}
            </p>
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && registros.length > 0 && (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <ResponsiveTable
              data={registros}
              columns={COLUNAS}
              ariaLabel="Comprovantes de entrega"
              keyExtractor={(r) => r.id}
              carregando={isFetching && registros.length === 0}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
