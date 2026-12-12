/* eslint-disable max-lines */
import { useMemo, useCallback } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  GastoPorCliente,
  MargemGeral,
  MargemPorCliente,
} from "@/lib/custosFrete";
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Truck,
  Package,
  Loader2,
  RefreshCw,
  PieChart,
  BarChart3,
  Calendar,
  Scale,
  Route,
  Users,
  AlertTriangle,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import { usePeriodoNaUrl } from "@/hooks/common/usePeriodoNaUrl";
import { useLogisticsCosts } from "@/hooks/logistics/useLogisticsCosts";
import { DateRangePicker } from "@/components/common/DateRangePicker";
import { useRealtime } from "@/hooks/data/useRealtime";
import { cn } from "@/lib/utils";
import { ErrorState } from "@/components/common/ErrorState";
import { subDays, format, eachMonthOfInterval, isSameMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPie,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart,
} from "recharts";

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--accent))",
  "hsl(var(--muted-foreground))",
  "hsl(var(--secondary))",
  "hsl(var(--destructive))",
  "hsl(var(--chart-1, 220 70% 50%))",
  "hsl(var(--chart-2, 160 60% 45%))",
  "hsl(var(--chart-3, 30 80% 55%))",
];

function CardMargemAposFrete({ margem }: { margem: MargemGeral }) {
  const negativa = margem.margem_pct !== null && margem.margem_pct < 0;
  return (
    <Card>
      <CardContent className="pt-6 text-center">
        <Wallet className="w-5 h-5 text-primary mx-auto mb-2" />
        <p
          className={cn(
            "text-2xl font-bold",
            negativa ? "text-destructive" : "text-primary",
          )}
        >
          {margem.total_deliveries === 0
            ? "—"
            : `R$ ${margem.margem.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`}
        </p>
        <p className="text-xs text-muted-foreground">
          Margem após frete
          {margem.margem_pct === null
            ? ""
            : ` · ${margem.margem_pct.toFixed(0)}% da NF`}
        </p>
      </CardContent>
    </Card>
  );
}

function CardClientePorCusto({
  cliente,
  margem,
  cor,
}: {
  cliente: GastoPorCliente;
  margem?: MargemPorCliente;
  cor: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between py-4">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full" style={{ background: cor }} />
          <div>
            <p className="font-semibold">{cliente.cliente_nome}</p>
            <p className="text-sm text-muted-foreground">
              {cliente.total_deliveries} entregas
              {cliente.estado ? ` · ${cliente.estado}` : ""}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold text-primary">
            R$ {cliente.total_value.toLocaleString()}
          </p>
          <p className="text-sm text-muted-foreground">
            R$ {cliente.avg_value.toFixed(2)}/ent
          </p>
          {margem && (
            <p
              className={cn(
                "text-xs",
                margem.margem < 0
                  ? "text-destructive"
                  : "text-muted-foreground",
              )}
            >
              margem R${" "}
              {margem.margem.toLocaleString("pt-BR", {
                maximumFractionDigits: 0,
              })}
              {margem.margem_pct === null
                ? ""
                : ` · ${margem.margem_pct.toFixed(0)}%`}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function CustosDashboard() {
  const [dateRange, setDateRange] = usePeriodoNaUrl({
    from: subDays(new Date(), 90),
    to: new Date(),
  });
  const startDate = dateRange?.from || subDays(new Date(), 90);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const endDate = dateRange?.to || new Date();
  const {
    costsByCarrier,
    costsByRoute,
    costsByClient,
    indicadores,
    margem,
    margemPorCliente,
    summary,
    isLoading,
    isError,
    entregas,
  } = useLogisticsCosts(startDate, endDate);

  const handleRefetch = useCallback(
    () => setDateRange({ from: startDate, to: endDate }),
    [startDate, endDate, setDateRange],
  );
  // handleRefetch era funcao recriada a cada render — mesmo efeito de arrow inline
  // (contrato em src/hooks/data/useRealtime.tsx).
  useRealtime({ table: "entregas", onUpdate: handleRefetch });

  const stats = {
    totalCost: summary?.total_spent || 0,
    avgCostPerDelivery: summary?.avg_per_delivery || 0,
    totalDeliveries: summary?.total_deliveries || 0,
  };

  // Monthly evolution data
  const margemPorClienteMap = useMemo(
    () => new Map(margemPorCliente.map((c) => [c.cliente_id, c])),
    [margemPorCliente],
  );

  const monthlyData = useMemo(() => {
    if (!entregas?.length) return [];
    const months = eachMonthOfInterval({ start: startDate, end: endDate });
    return months.map((month) => {
      const monthEntregas = (entregas || []).filter((e) =>
        isSameMonth(new Date(e.created_at), month),
      );
      const total = monthEntregas.reduce(
        (sum, e) => sum + (e.valor_frete || 0),
        0,
      );
      const count = monthEntregas.length;
      return {
        name: format(month, "MMM/yy", { locale: ptBR }),
        custo: Math.round(total),
        entregas: count,
        medio: count > 0 ? Math.round(total / count) : 0,
      };
    });
  }, [entregas, startDate, endDate]);

  // Carrier pie data
  const carrierPieData = useMemo(() => {
    return (costsByCarrier || []).map((c) => ({
      name: c.transportadora_nome || "Sem transportadora",
      value: Math.round(c.total_value || 0),
    }));
  }, [costsByCarrier]);

  // Region bar data
  const regionBarData = useMemo(() => {
    return (costsByRoute || []).slice(0, 10).map((r) => ({
      name: r.estado_destino || "N/A",
      custo: Math.round(r.total_value || 0),
      entregas: r.total_deliveries || 0,
    }));
  }, [costsByRoute]);

  // Month-over-month variation
  const variation = useMemo(() => {
    if (monthlyData.length < 2) return 0;
    const last = monthlyData[monthlyData.length - 1]?.custo || 0;
    const prev = monthlyData[monthlyData.length - 2]?.custo || 1;
    return ((last - prev) / prev) * 100;
  }, [monthlyData]);

  if (isError) {
    return (
      <MainLayout>
        <div className="px-2">
          <ErrorState
            title="Erro ao carregar custos"
            description="Não foi possível carregar os custos logísticos. Tente novamente."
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
          title="Dashboard de Custos"
          description="Análise completa de custos logísticos por período"
          icon={DollarSign}
          actions={
            <div className="flex gap-2">
              <DateRangePicker
                value={dateRange}
                onChange={(r) => r && setDateRange(r)}
              />
              <Button variant="outline" onClick={handleRefetch}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Atualizar
              </Button>
              <Button variant="outline" asChild>
                <Link to="/alertas-custo">
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  Alertas de custo
                </Link>
              </Button>
            </div>
          }
        />

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-4">
          <Card>
            <CardContent className="pt-6 text-center">
              <DollarSign className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">
                R$ {stats.totalCost.toLocaleString()}
              </p>
              <p className="text-xs text-muted-foreground">Custo Total</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <Package className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">
                R$ {stats.avgCostPerDelivery.toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground">
                Custo Médio/Entrega
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <Truck className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">{stats.totalDeliveries}</p>
              <p className="text-xs text-muted-foreground">Total Entregas</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              {variation >= 0 ? (
                <TrendingUp className="w-5 h-5 text-destructive mx-auto mb-2" />
              ) : (
                <TrendingDown className="w-5 h-5 text-primary mx-auto mb-2" />
              )}
              <p
                className={cn(
                  "text-2xl font-bold",
                  variation >= 0 ? "text-destructive" : "text-primary",
                )}
              >
                {variation >= 0 ? "+" : ""}
                {variation.toFixed(1)}%
              </p>
              <p className="text-xs text-muted-foreground">vs. Mês Anterior</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <Scale className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">
                {indicadores.cost_per_kg === null
                  ? "—"
                  : `R$ ${indicadores.cost_per_kg.toFixed(2)}`}
              </p>
              <p className="text-xs text-muted-foreground">Custo por kg</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <Route className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">
                {indicadores.cost_per_km === null
                  ? "—"
                  : `R$ ${indicadores.cost_per_km.toFixed(2)}`}
              </p>
              <p className="text-xs text-muted-foreground">Custo por km</p>
            </CardContent>
          </Card>
          <CardMargemAposFrete margem={margem} />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Monthly Evolution */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="w-4 h-4" />
                Evolução Mensal de Custos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Loader2 className="w-6 h-6 animate-spin mx-auto" />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={monthlyData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      className="opacity-30"
                    />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis
                      fontSize={12}
                      tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      formatter={(v) => [
                        `R$ ${Number(v).toLocaleString()}`,
                        "Custo",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="custo"
                      stroke="hsl(var(--primary))"
                      fill="hsl(var(--primary))"
                      fillOpacity={0.15}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Carrier Pie */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <PieChart className="w-4 h-4" />
                Distribuição por Transportadora
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Loader2 className="w-6 h-6 animate-spin mx-auto" />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <RechartsPie>
                    <Pie
                      data={carrierPieData}
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      dataKey="value"
                      label={({ name, percent }) =>
                        `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                      }
                      labelLine={false}
                    >
                      {carrierPieData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v) => [
                        `R$ ${Number(v).toLocaleString()}`,
                        "Custo",
                      ]}
                    />
                  </RechartsPie>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Region Bar */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="w-4 h-4" />
                Custos por Região/Estado
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Loader2 className="w-6 h-6 animate-spin mx-auto" />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={regionBarData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      className="opacity-30"
                    />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis
                      fontSize={12}
                      tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      formatter={(v) => [
                        `R$ ${Number(v).toLocaleString()}`,
                        "Custo",
                      ]}
                    />
                    <Bar
                      dataKey="custo"
                      fill="hsl(var(--primary))"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Cost per delivery trend */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="w-4 h-4" />
                Custo Médio por Entrega (Mensal)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Loader2 className="w-6 h-6 animate-spin mx-auto" />
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={monthlyData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      className="opacity-30"
                    />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} tickFormatter={(v) => `R$${v}`} />
                    <Tooltip
                      formatter={(v) => [
                        `R$ ${Number(v).toLocaleString()}`,
                        "Médio",
                      ]}
                    />
                    <Line
                      type="monotone"
                      dataKey="medio"
                      stroke="hsl(var(--accent))"
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--accent))" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Detailed Tables */}
        <Tabs defaultValue="carriers">
          <TabsList>
            <TabsTrigger value="carriers">
              <Truck className="w-4 h-4 mr-2" />
              Por Transportadora
            </TabsTrigger>
            <TabsTrigger value="regions">
              <PieChart className="w-4 h-4 mr-2" />
              Por Região
            </TabsTrigger>
            <TabsTrigger value="clients">
              <Users className="w-4 h-4 mr-2" />
              Por Cliente
            </TabsTrigger>
          </TabsList>
          <TabsContent value="carriers" className="space-y-3">
            {isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin mx-auto" />
            ) : (
              (costsByCarrier || []).map((c, i) => (
                <Card key={i}>
                  <CardContent className="flex items-center justify-between py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ background: COLORS[i % COLORS.length] }}
                      />
                      <div>
                        <p className="font-semibold">{c.transportadora_nome}</p>
                        <p className="text-sm text-muted-foreground">
                          {c.total_deliveries} entregas
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold text-primary">
                        R$ {c.total_value?.toLocaleString()}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        R$ {c.avg_value?.toFixed(2)}/ent
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
          <TabsContent value="regions" className="space-y-3">
            {isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin mx-auto" />
            ) : (
              (costsByRoute || []).map((r, i) => (
                <Card key={i}>
                  <CardContent className="flex items-center justify-between py-4">
                    <div>
                      <p className="font-semibold">{r.estado_destino}</p>
                      <p className="text-sm text-muted-foreground">
                        {r.total_deliveries} entregas
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold text-primary">
                        R$ {r.total_value?.toLocaleString()}
                      </p>
                      <Badge variant="outline">
                        {(
                          (r.total_value / (stats.totalCost || 1)) *
                          100
                        ).toFixed(1)}
                        %
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
          <TabsContent value="clients" className="space-y-3">
            {isLoading && (
              <Loader2 className="w-6 h-6 animate-spin mx-auto" />
            )}
            {!isLoading && costsByClient.length === 0 && (
              <Card>
                <CardContent className="py-6 text-center text-sm text-muted-foreground">
                  Nenhuma entrega com frete no período.
                </CardContent>
              </Card>
            )}
            {!isLoading &&
              costsByClient.slice(0, 10).map((c, i) => (
                <CardClientePorCusto
                  key={c.cliente_id}
                  cliente={c}
                  margem={margemPorClienteMap.get(c.cliente_id)}
                  cor={COLORS[i % COLORS.length]}
                />
              ))}
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
