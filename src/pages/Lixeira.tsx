import { useMemo, useState } from "react";
import { AlertTriangle, Inbox, RotateCcw, Trash2 } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { EmptyState } from "@/components/common/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSoftDelete } from "@/hooks/data/useSoftDelete";
import {
  CONFIG_LIXEIRA,
  TABELAS_LIXEIRA,
  useDeletedRecords,
  type TabelaLixeira,
} from "@/hooks/data/useDeletedRecords";

const formatarData = (iso: string): string => {
  if (!iso) return "—";
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? "—" : data.toLocaleString("pt-BR");
};

export default function Lixeira() {
  const [filtro, setFiltro] = useState<TabelaLixeira | "todas">("todas");
  const { data: registros, isLoading, isError, refetch } = useDeletedRecords();

  // Um `useSoftDelete` por tabela: a chamada precisa da tabela no momento do
  // hook, e cada restauração invalida a lista da entidade e a lixeira.
  const clientes = useSoftDelete("clientes", [["clientes"], ["lixeira"]]);
  const coletas = useSoftDelete("coletas", [["coletas"], ["lixeira"]]);
  const entregas = useSoftDelete("entregas", [["entregas"], ["lixeira"]]);
  const fornecedores = useSoftDelete("fornecedores", [
    ["fornecedores"],
    ["lixeira"],
  ]);
  const fretesInternos = useSoftDelete("fretes_internos", [
    ["fretes_internos"],
    ["lixeira"],
  ]);
  const transportadoras = useSoftDelete("transportadoras", [
    ["transportadoras"],
    ["lixeira"],
  ]);

  const restauradores: Record<TabelaLixeira, ReturnType<typeof useSoftDelete>> =
    {
      clientes,
      coletas,
      entregas,
      fornecedores,
      fretes_internos: fretesInternos,
      transportadoras,
    };

  const visiveis = useMemo(
    () =>
      (registros ?? []).filter(
        (registro) => filtro === "todas" || registro.tabela === filtro,
      ),
    [registros, filtro],
  );

  const conteudo = () => {
    if (isLoading) {
      return (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      );
    }

    if (isError) {
      return (
        <EmptyState
          variant="error"
          icon={AlertTriangle}
          title="Erro ao carregar a lixeira"
          description="Não foi possível ler os registros excluídos."
          action={{ label: "Tentar novamente", onClick: () => refetch() }}
        />
      );
    }

    if (visiveis.length === 0) {
      return (
        <EmptyState
          variant="inbox"
          icon={Inbox}
          title="Nenhum registro excluído"
          description={
            filtro === "todas"
              ? "Nada foi excluído por aqui — ou tudo já foi restaurado."
              : `Nenhum registro excluído em ${CONFIG_LIXEIRA[filtro].label}.`
          }
        />
      );
    }

    return (
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Registro</TableHead>
              <TableHead>Origem</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Excluído em</TableHead>
              <TableHead className="text-right">Ação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visiveis.map((registro) => {
              const restaurador = restauradores[registro.tabela];
              return (
                <TableRow key={`${registro.tabela}-${registro.id}`}>
                  <TableCell className="font-medium">
                    {registro.descricao}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{registro.label}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {registro.status || "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground whitespace-nowrap">
                    {formatarData(registro.deletedAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Restaurar ${registro.descricao}`}
                      disabled={restaurador.isRestoring}
                      onClick={() => restaurador.restore(registro.id)}
                    >
                      <RotateCcw className="h-4 w-4 mr-1" />
                      Restaurar
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    );
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold flex items-center gap-2">
              <Trash2 className="h-6 w-6 text-primary" />
              Lixeira
            </h1>
            <p className="text-sm text-muted-foreground">
              Registros excluídos das tabelas com exclusão lógica. Restaurar
              devolve o registro para as telas do sistema.
            </p>
          </div>
          <Select
            value={filtro}
            onValueChange={(valor) =>
              setFiltro(valor as TabelaLixeira | "todas")
            }
          >
            <SelectTrigger className="w-full sm:w-64" aria-label="Filtrar por origem">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as origens</SelectItem>
              {TABELAS_LIXEIRA.map((tabela) => (
                <SelectItem key={tabela} value={tabela}>
                  {CONFIG_LIXEIRA[tabela].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              {visiveis.length} registro(s) na lixeira
            </CardTitle>
          </CardHeader>
          <CardContent>{conteudo()}</CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
