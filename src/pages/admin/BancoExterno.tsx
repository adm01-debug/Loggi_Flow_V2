import { useState } from "react";
import { Database, Loader2, Search } from "lucide-react";
import {
  useExternalDbBridge,
  type ConsultaBancoExterno,
  type FiltroBancoExterno,
  type OperadorBancoExterno,
  type RespostaBancoExterno,
} from "@/hooks/integrations/useExternalDbBridge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Pagination } from "@/components/common/Pagination";

/**
 * Consulta de leitura ao banco externo pela edge function `external-db-bridge`
 * (ficha `docs/pendencias/05-10-external-db-bridge.md`, item 3).
 *
 * A function exige papel admin e so aceita as tabelas listadas no secret
 * `EXTERNAL_DB_ALLOWED_TABLES`; com o secret vazio ela nega tudo, e o motivo
 * aparece aqui em vez de virar erro mudo.
 */

const OPERADORES: OperadorBancoExterno[] = [
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "like",
  "ilike",
];

const SEM_FILTRO = "nenhum";

const consultaVazia = {
  table: "",
  selectColumns: "*",
  limit: "50",
  orderBy: "",
  filtroColuna: "",
  filtroOperador: SEM_FILTRO,
  filtroValor: "",
};

/** Limite digitado dentro da faixa da tela; vazio ou invalido volta a 50. */
function limiteValido(texto: string): number {
  return Math.min(500, Math.max(1, Math.trunc(Number(texto)) || 50));
}

/** Celula de tabela: objeto e array viram JSON; null vira travessao. */
function textoDaCelula(valor: unknown): string {
  if (valor === null || valor === undefined) return "—";
  if (typeof valor === "object") return JSON.stringify(valor);
  return String(valor);
}

export default function BancoExterno() {
  const [consulta, setConsulta] = useState(consultaVazia);
  // Ultima consulta enviada: paginar usa ela, nao o formulario ja editado.
  const [enviada, setEnviada] = useState<ConsultaBancoExterno | null>(null);
  const [pagina, setPagina] = useState(1);
  // Ultima resposta: fica na tela durante a paginacao (o foco nao se perde).
  const [tela, setTela] = useState<{
    resposta: RespostaBancoExterno;
    consulta: ConsultaBancoExterno;
    pagina: number;
  } | null>(null);
  const { queryExternalDb, isQuerying, error } = useExternalDbBridge();

  const linhas = tela?.resposta.data ?? [];
  const colunas = linhas.length > 0 ? Object.keys(linhas[0]) : [];

  const porPagina = tela?.consulta.limit ?? 50;
  const paginaNaTela = tela?.pagina ?? 1;
  const total = tela?.resposta.count ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));

  const buscar = (base: ConsultaBancoExterno, novaPagina: number) => {
    setEnviada(base);
    setPagina(novaPagina);
    queryExternalDb(
      novaPagina > 1
        ? { ...base, offset: (novaPagina - 1) * (base.limit ?? 50) }
        : base,
      {
        onSuccess: (resposta) =>
          setTela({ resposta, consulta: base, pagina: novaPagina }),
      },
    );
  };

  // Troca de pagina ou de tamanho: clique repetido durante a busca e ignorado.
  const paginar = (novaPagina: number, limite = porPagina) => {
    if (!tela || isQuerying) return;
    buscar({ ...tela.consulta, limit: limite }, novaPagina);
  };

  const executar = () => {
    if (!consulta.table.trim() || isQuerying) return;
    const filtros: FiltroBancoExterno[] =
      consulta.filtroOperador !== SEM_FILTRO && consulta.filtroColuna.trim()
        ? [
            {
              column: consulta.filtroColuna.trim(),
              operator: consulta.filtroOperador as OperadorBancoExterno,
              value: consulta.filtroValor,
            },
          ]
        : [];
    const limite = limiteValido(consulta.limit);
    setConsulta({ ...consulta, limit: String(limite) });
    setTela(null);
    buscar(
      {
        action: "select",
        table: consulta.table.trim(),
        selectColumns: consulta.selectColumns.trim() || "*",
        limit: limite,
        filters: filtros,
        countMode: "exact",
        ...(consulta.orderBy.trim()
          ? { orderBy: consulta.orderBy.trim() }
          : {}),
      },
      1,
    );
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Database className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Banco Externo</h1>
          <p className="text-sm text-muted-foreground">
            Consulta de leitura ao banco externo pela ponte
            <code className="mx-1">external-db-bridge</code>. Só tabelas
            liberadas na allowlist da função respondem.
          </p>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Consulta</CardTitle>
          <CardDescription>
            A ponte aceita apenas leitura por aqui; o resultado não é gravado em
            lugar nenhum.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            className="grid gap-4 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              executar();
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="tabela">Tabela *</Label>
              <Input
                id="tabela"
                value={consulta.table}
                placeholder="nome_da_tabela"
                onChange={(e) =>
                  setConsulta({ ...consulta, table: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="colunas">Colunas</Label>
              <Input
                id="colunas"
                value={consulta.selectColumns}
                placeholder="*"
                onChange={(e) =>
                  setConsulta({ ...consulta, selectColumns: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="limite">Limite</Label>
              <Input
                id="limite"
                type="number"
                min={1}
                max={500}
                value={consulta.limit}
                onChange={(e) =>
                  setConsulta({ ...consulta, limit: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ordem">Ordenar por</Label>
              <Input
                id="ordem"
                value={consulta.orderBy}
                placeholder="created_at"
                onChange={(e) =>
                  setConsulta({ ...consulta, orderBy: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="filtro-coluna">Filtro: coluna</Label>
              <Input
                id="filtro-coluna"
                value={consulta.filtroColuna}
                placeholder="status"
                onChange={(e) =>
                  setConsulta({ ...consulta, filtroColuna: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-2">
                <Label htmlFor="banco-externo-operador">Operador</Label>
                <Select
                  value={consulta.filtroOperador}
                  onValueChange={(v) =>
                    setConsulta({ ...consulta, filtroOperador: v })
                  }
                >
                  <SelectTrigger
                    id="banco-externo-operador"
                    aria-label="Operador do filtro"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SEM_FILTRO}>sem filtro</SelectItem>
                    {OPERADORES.map((op) => (
                      <SelectItem key={op} value={op}>
                        {op}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="filtro-valor">Valor</Label>
                <Input
                  id="filtro-valor"
                  value={consulta.filtroValor}
                  onChange={(e) =>
                    setConsulta({ ...consulta, filtroValor: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="md:col-span-2 flex justify-end">
              <Button
                type="submit"
                disabled={!consulta.table.trim() || isQuerying}
              >
                {isQuerying ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Search className="w-4 h-4 mr-2" />
                )}
                Consultar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {error && (
        <ErrorState
          title="A ponte recusou a consulta"
          description="Confira se a tabela está na allowlist da função (secret EXTERNAL_DB_ALLOWED_TABLES) e se o seu usuário é admin."
          detail={error.message}
          onRetry={() =>
            tela && enviada ? buscar(enviada, pagina) : executar()
          }
          retryLabel="Tentar de novo"
        />
      )}

      {isQuerying && (
        <p
          className="text-sm text-muted-foreground flex items-center gap-2"
          role="status"
        >
          <Loader2 className="w-4 h-4 animate-spin" />
          Consultando o banco externo…
        </p>
      )}

      {!isQuerying && !error && tela && linhas.length === 0 && (
        <EmptyState
          variant="data"
          title="Nenhuma linha"
          description="A consulta respondeu sem registros. Revise o filtro ou a tabela."
        />
      )}

      {!error && linhas.length > 0 && (
        <Card aria-busy={isQuerying} className="aria-busy:opacity-60">
          <CardHeader>
            <CardTitle className="text-base">
              {linhas.length} linha(s)
              {typeof tela?.resposta.count === "number"
                ? ` de ${tela.resposta.count} no total`
                : ""}
            </CardTitle>
            <CardDescription>
              {typeof tela?.resposta.duration_ms === "number"
                ? `Resposta em ${tela.resposta.duration_ms} ms.`
                : "Resposta recebida."}
              {totalPaginas > 1 && !tela?.consulta.orderBy
                ? " Sem “Ordenar por”, a ordem pode mudar entre páginas."
                : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {colunas.map((coluna) => (
                    <TableHead key={coluna}>{coluna}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((linha, indice) => (
                  <TableRow key={indice}>
                    {colunas.map((coluna) => (
                      <TableCell key={coluna} className="max-w-xs truncate">
                        {textoDaCelula(linha[coluna])}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {(totalPaginas > 1 || total > 25) && (
              <Pagination
                currentPage={paginaNaTela}
                totalPages={totalPaginas}
                totalItems={total}
                pageSize={porPagina}
                startIndex={(paginaNaTela - 1) * porPagina + 1}
                endIndex={Math.min(paginaNaTela * porPagina, total)}
                hasNextPage={paginaNaTela < totalPaginas}
                hasPrevPage={paginaNaTela > 1}
                pageSizeOptions={[
                  ...new Set([25, 50, 100, 500, porPagina]),
                ].sort((a, b) => a - b)}
                onPageChange={(p) => paginar(p)}
                onPageSizeChange={(n) => {
                  if (isQuerying) return;
                  setConsulta({ ...consulta, limit: String(n) });
                  paginar(1, n);
                }}
                onNextPage={() => paginar(paginaNaTela + 1)}
                onPrevPage={() => paginar(paginaNaTela - 1)}
                onFirstPage={() => paginar(1)}
                onLastPage={() => paginar(totalPaginas)}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
