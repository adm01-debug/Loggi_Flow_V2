import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, LayoutGrid, ShieldCheck, ShieldX } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/common/ErrorState";
import { EmptyState } from "@/components/common/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useSaudeTransportadoras } from "@/hooks/logistics/useSaudeTransportadoras";
import type { CadastroTransportadora } from "@/lib/saudeTransportadoras";
import {
  CAPACIDADES,
  capacidadesSemCobertura,
  celulaDaMatriz,
  linhasDaMatriz,
  resumoDaMatriz,
} from "@/lib/matrizCapacidades";

export default function MatrizCapacidades() {
  const saude = useSaudeTransportadoras();

  const cadastros = useQuery({
    queryKey: ["matriz-capacidades-cadastros"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transportadoras_publicas")
        .select(
          "codigo_integracao, nome_fantasia, razao_social, homologada, api_disponivel",
        )
        .is("deleted_at", null)
        .limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as CadastroTransportadora[];
    },
  });

  const linhas = useMemo(
    () => linhasDaMatriz(saude.catalogo, cadastros.data ?? []),
    [saude.catalogo, cadastros.data],
  );

  const resumo = resumoDaMatriz(linhas.map((linha) => linha.operacoes));
  const lacunas = capacidadesSemCobertura(linhas);

  if (saude.isLoading || cadastros.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (saude.isError) {
    return (
      <ErrorState
        title="Não deu para ler as capacidades das transportadoras"
        description={saude.erro ?? undefined}
        onRetry={() => void saude.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Matriz de Capacidades"
        description="O que cada transportadora faz de verdade no gateway: cotação, coleta, rastreio, comprovante e fatura."
        icon={LayoutGrid}
        actions={
          <Button variant="outline" asChild>
            <Link to="/integracoes-transportadoras">
              Saúde das integrações
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <Badge variant="info">
          {resumo.disponiveis} de {resumo.total} capacidades ligadas
        </Badge>
        {lacunas.length > 0 && (
          <span>
            Sem nenhuma transportadora:{" "}
            {lacunas.map((coluna) => coluna.label).join(", ")}
          </span>
        )}
      </div>

      {linhas.length === 0 ? (
        <EmptyState
          variant="data"
          icon={LayoutGrid}
          title="Nenhuma transportadora no gateway"
          description="O catálogo do carrier-gateway voltou vazio; confira as credenciais das integrações."
        />
      ) : (
        <div className="rounded-xl border border-border/60 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 bg-background">
                  Transportadora
                </TableHead>
                {CAPACIDADES.map((coluna) => (
                  <TableHead key={coluna.operacao} className="text-center">
                    {coluna.label}
                  </TableHead>
                ))}
                <TableHead className="text-center">Homologada</TableHead>
                <TableHead className="text-center">API</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {linhas.map((linha) => (
                <TableRow key={linha.slug}>
                  <TableCell className="sticky left-0 bg-background">
                    <div className="font-medium">{linha.label}</div>
                    <div className="text-xs text-muted-foreground">
                      {linha.nomeDoCadastro ??
                        "sem cadastro apontando para a integração"}
                    </div>
                  </TableCell>
                  {CAPACIDADES.map((coluna) => {
                    const celula = celulaDaMatriz(
                      linha.operacoes,
                      coluna.operacao,
                    );
                    return (
                      <TableCell
                        key={coluna.operacao}
                        className="text-center"
                        title={celula.rotulo}
                        aria-label={celula.rotulo}
                      >
                        <span
                          className={
                            celula.disponivel
                              ? "text-emerald-500"
                              : "text-muted-foreground"
                          }
                          aria-hidden="true"
                        >
                          {celula.disponivel ? "●" : "—"}
                        </span>
                      </TableCell>
                    );
                  })}
                  <TableCell className="text-center">
                    <SeloHomologacao homologada={linha.homologada} />
                  </TableCell>
                  <TableCell className="text-center text-xs">
                    {textoDaApi(linha.apiDisponivel)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function SeloHomologacao({ homologada }: { homologada: boolean | null }) {
  if (homologada === null) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  if (!homologada) {
    return (
      <ShieldX
        className="mx-auto h-4 w-4 text-amber-500"
        aria-label="Não homologada"
      />
    );
  }
  return (
    <ShieldCheck
      className="mx-auto h-4 w-4 text-emerald-500"
      aria-label="Homologada"
    />
  );
}

function textoDaApi(apiDisponivel: boolean | null): string {
  if (apiDisponivel === null) return "—";
  return apiDisponivel ? "disponível" : "indisponível";
}
