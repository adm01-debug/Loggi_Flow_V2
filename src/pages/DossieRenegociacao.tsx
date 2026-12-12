import { useMemo } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DateRangePicker } from "@/components/common/DateRangePicker";
import { ErrorState } from "@/components/common/ErrorState";
import { usePeriodoNaUrl } from "@/hooks/common/usePeriodoNaUrl";
import { useLogisticsCosts } from "@/hooks/logistics/useLogisticsCosts";
import { exportToPDF } from "@/lib/exportUtils";
import { compararNaRota, montarDossie } from "@/lib/dossieRenegociacao";
import { FileText, Download, Loader2, TrendingDown, Truck } from "lucide-react";
import { subDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";

const brl = (v: number | null) =>
  v === null ? "—" : `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const pct = (v: number | null) => (v === null ? "—" : `${v.toFixed(1)}%`);

export default function DossieRenegociacao() {
  const [dateRange, setDateRange] = usePeriodoNaUrl({
    from: subDays(new Date(), 90),
    to: new Date(),
  });
  const startDate = dateRange?.from || subDays(new Date(), 90);
  const endDate = dateRange?.to || new Date();

  const { entregas, isLoading, isError } = useLogisticsCosts(startDate, endDate);

  const dossie = useMemo(() => montarDossie(entregas), [entregas]);
  const rotas = useMemo(() => compararNaRota(entregas), [entregas]);

  const resumo = useMemo(() => {
    const freteTotal = dossie.reduce((s, d) => s + d.frete_total, 0);
    const entregasTotais = dossie.reduce((s, d) => s + d.entregas, 0);
    const comPrazo = dossie.reduce((s, d) => s + d.entregas_com_prazo, 0);
    const noPrazo = dossie.reduce(
      (s, d) => s + ((d.prazo_cumprido_pct ?? 0) / 100) * d.entregas_com_prazo,
      0,
    );
    return {
      freteTotal,
      entregasTotais,
      concentracaoMaior: dossie[0]?.concentracao_pct ?? 0,
      prazoMedio: comPrazo > 0 ? (noPrazo / comPrazo) * 100 : null,
    };
  }, [dossie]);

  const exportar = () => {
    const linhas = dossie.map((d) => ({
      Transportadora: d.transportadora_nome,
      Entregas: d.entregas,
      "Frete total": brl(d.frete_total),
      "Frete medio": brl(d.frete_medio),
      "R$/kg": brl(d.custo_por_kg),
      "Prazo cumprido": pct(d.prazo_cumprido_pct),
      "Concentracao": pct(d.concentracao_pct),
      UFs: d.ufs.join(", "),
    }));
    exportToPDF(
      linhas,
      [
        "Transportadora",
        "Entregas",
        "Frete total",
        "Frete medio",
        "R$/kg",
        "Prazo cumprido",
        "Concentracao",
        "UFs",
      ],
      `dossie-renegociacao-${format(startDate, "yyyy-MM-dd")}-a-${format(endDate, "yyyy-MM-dd")}`,
    );
  };

  if (isError) {
    return (
      <MainLayout>
        <div className="px-2">
          <ErrorState
            title="Erro ao montar o dossiê"
            description="Não foi possível carregar os dados de frete. Tente novamente."
            onRetry={() => window.location.reload()}
          />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6">
        <PageHeader
          title="Dossiê de Renegociação"
          description="Volume, concentração, prazo e frete médio por transportadora — pronto para negociar tabela"
          icon={FileText}
          actions={
            <div className="flex gap-2">
              <DateRangePicker
                value={dateRange}
                onChange={(r) => r && setDateRange(r)}
              />
              <Button
                variant="outline"
                onClick={exportar}
                disabled={isLoading || dossie.length === 0}
              >
                <Download className="w-4 h-4 mr-2" />
                Exportar PDF
              </Button>
            </div>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6 text-center">
              <FileText className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">{brl(resumo.freteTotal)}</p>
              <p className="text-xs text-muted-foreground">Frete no período</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <Truck className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">{resumo.entregasTotais}</p>
              <p className="text-xs text-muted-foreground">Entregas</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <TrendingDown className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">{pct(resumo.concentracaoMaior)}</p>
              <p className="text-xs text-muted-foreground">Concentração na maior</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <FileText className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">{pct(resumo.prazoMedio)}</p>
              <p className="text-xs text-muted-foreground">Prazo cumprido</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Por transportadora</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading && (
              <Loader2 className="w-6 h-6 animate-spin mx-auto" />
            )}
            {!isLoading && dossie.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                Nenhuma entrega com frete no período selecionado.
              </p>
            )}
            {!isLoading && dossie.length > 0 && (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Transportadora</TableHead>
                      <TableHead className="text-right">Entregas</TableHead>
                      <TableHead className="text-right">Frete total</TableHead>
                      <TableHead className="text-right">Frete médio</TableHead>
                      <TableHead className="text-right">R$/kg</TableHead>
                      <TableHead className="text-right">Prazo</TableHead>
                      <TableHead className="text-right">Concentração</TableHead>
                      <TableHead>UFs</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dossie.map((d) => (
                      <TableRow key={d.transportadora_id}>
                        <TableCell className="font-medium">
                          {d.transportadora_nome}
                        </TableCell>
                        <TableCell className="text-right">
                          {d.entregas}
                        </TableCell>
                        <TableCell className="text-right">
                          {brl(d.frete_total)}
                        </TableCell>
                        <TableCell className="text-right">
                          {brl(d.frete_medio)}
                        </TableCell>
                        <TableCell className="text-right">
                          {brl(d.custo_por_kg)}
                        </TableCell>
                        <TableCell className="text-right">
                          {pct(d.prazo_cumprido_pct)}
                        </TableCell>
                        <TableCell className="text-right">
                          {pct(d.concentracao_pct)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {d.ufs.join(", ") || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Comparação na mesma rota (UF)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!isLoading && rotas.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                Nenhuma UF com duas ou mais transportadoras no período.
              </p>
            )}
            {rotas.map((r) => (
              <div
                key={r.uf}
                className="rounded-md border p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{r.uf}</Badge>
                  <span className="text-sm text-muted-foreground">
                    {r.transportadoras.length} transportadoras
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {r.transportadoras.map((t) => (
                    <Badge
                      key={t.transportadora_nome}
                      variant={
                        t.transportadora_nome === r.mais_barata
                          ? "default"
                          : "secondary"
                      }
                    >
                      {t.transportadora_nome}: {brl(t.frete_medio)} ({t.entregas})
                    </Badge>
                  ))}
                  {r.diferenca_pct !== null && (
                    <span className="text-xs text-muted-foreground">
                      diferença até {r.diferenca_pct.toFixed(1)}%
                    </span>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <p className="text-xs text-muted-foreground">
          Período: {format(startDate, "dd/MM/yyyy", { locale: ptBR })} a{" "}
          {format(endDate, "dd/MM/yyyy", { locale: ptBR })}. Prazo cumprido
          considera apenas entregas com previsão e data efetiva registradas.
        </p>
      </div>
    </MainLayout>
  );
}
