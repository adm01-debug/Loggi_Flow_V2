import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Download, LineChart, Truck } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { formatCurrency } from "@/lib/formatters";
import { exportToCSV } from "@/lib/exportUtils";
import {
  simularReajuste,
  type CotacaoParaSimular,
} from "@/lib/simuladorReajuste";

interface SimuladorReajusteProps {
  cotacoes: CotacaoParaSimular[];
}

/**
 * Etapa 164: apoio numerico para negociar tabela. Cada linha aceita um
 * percentual proprio; em branco usa o aumento geral.
 */
export function SimuladorReajuste({ cotacoes }: SimuladorReajusteProps) {
  const [geral, setGeral] = useState(10);
  const [porTransportadora, setPorTransportadora] = useState<
    Record<string, string>
  >({});

  const percentuais = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const cotacao of cotacoes) {
      const digitado = porTransportadora[cotacao.transportadora_id];
      const valor = digitado === undefined || digitado === "" ? geral : Number(digitado);
      mapa[cotacao.transportadora_id] = Number.isFinite(valor) ? valor : 0;
    }
    return mapa;
  }, [cotacoes, porTransportadora, geral]);

  const resultado = useMemo(
    () => simularReajuste(cotacoes, percentuais),
    [cotacoes, percentuais],
  );

  const exportar = () => {
    exportToCSV(
      resultado.linhas.map((linha) => ({
        Transportadora: linha.transportadora_nome,
        "Valor atual": linha.valor_original,
        "Reajuste (%)": linha.percentual_aplicado,
        "Valor simulado": linha.valor_simulado,
        Diferenca: linha.diferenca,
        "Prazo (dias)": linha.prazo_dias,
        "Escolhida antes": linha.escolhida_antes ? "sim" : "nao",
        "Escolhida depois": linha.escolhida_depois ? "sim" : "nao",
      })),
      "simulacao-reajuste",
    );
  };

  if (cotacoes.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LineChart className="h-5 w-5 text-primary" />
            Simulador de reajuste
          </CardTitle>
          <CardDescription>
            Calcule a cotacao na aba Cotacao para simular o efeito de um aumento
            de tabela.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const maisCaro = resultado.diferenca_custo > 0;
  const mesmoValor = resultado.diferenca_custo === 0;
  let classeDiferenca = "text-xs text-emerald-600";
  if (mesmoValor) classeDiferenca = "text-xs text-muted-foreground";
  else if (maisCaro) classeDiferenca = "text-xs text-destructive";

  let textoDiferenca = "sem diferenca";
  if (!mesmoValor) {
    const sinal = maisCaro ? "+" : "";
    textoDiferenca = `${sinal}${formatCurrency(resultado.diferenca_custo)}`;
  }
  const badgeEscolha = (linha: (typeof resultado.linhas)[number]) => {
    if (linha.escolhida_depois) {
      return (
        <Badge className="gap-1">
          {linha.escolhida_antes ? (
            <ArrowDown className="h-3 w-3" />
          ) : (
            <ArrowUp className="h-3 w-3" />
          )}
          agora
        </Badge>
      );
    }
    return linha.escolhida_antes ? (
      <Badge variant="outline">era esta</Badge>
    ) : (
      <span className="text-muted-foreground">—</span>
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <LineChart className="h-5 w-5 text-primary" />
            Simulador de reajuste
          </CardTitle>
          <CardDescription>
            "E se a transportadora subir X%?" sobre as cotacoes atuais.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={exportar}>
          <Download className="mr-2 h-4 w-4" />
          Exportar
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-2">
            <Label htmlFor="reajuste-geral">Aumento geral (%)</Label>
            <Input
              id="reajuste-geral"
              type="number"
              inputMode="decimal"
              className="w-32"
              value={geral}
              onChange={(evento) => setGeral(Number(evento.target.value))}
              min={-100}
              step={1}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Deixe o percentual de uma linha em branco para usar o aumento geral.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Custo escolhido hoje</p>
            <p className="text-lg font-bold">{formatCurrency(resultado.custo_antes)}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Custo depois do reajuste</p>
            <p className="text-lg font-bold">{formatCurrency(resultado.custo_depois)}</p>
            <p className={classeDiferenca}>{textoDiferenca}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Prazo da escolhida</p>
            <p className="text-lg font-bold">{resultado.prazo_depois} dia(s)</p>
            {resultado.prazo_depois !== resultado.prazo_antes && (
              <p className="text-xs text-muted-foreground">
                {resultado.prazo_antes} dia(s) hoje
              </p>
            )}
          </div>
        </div>

        {resultado.trocou_transportadora && resultado.escolhida_depois && (
          <p className="flex items-center gap-2 rounded-md bg-primary/10 p-2 text-sm">
            <Truck className="h-4 w-4 text-primary" />
            Com o reajuste a melhor opcao passa a ser{" "}
            <strong>{resultado.escolhida_depois.transportadora_nome}</strong>.
          </p>
        )}

        <ResponsiveTable
          ariaLabel="Simulação de reajuste por transportadora"
          data={resultado.linhas}
          keyExtractor={(linha) => linha.transportadora_id}
          columns={[
            {
              key: "transportadora",
              header: "Transportadora",
              priority: 1,
              render: (linha) => (
                <span className="font-medium">{linha.transportadora_nome}</span>
              ),
            },
            {
              key: "hoje",
              header: "Hoje",
              priority: 1,
              className: "text-right",
              headClassName: "text-right",
              render: (linha) => formatCurrency(linha.valor_original),
            },
            {
              key: "reajuste",
              header: "Reajuste",
              priority: 1,
              render: (linha) => (
                <>
                  <Label
                    className="sr-only"
                    htmlFor={`reajuste-${linha.transportadora_id}`}
                  >
                    Reajuste de {linha.transportadora_nome}
                  </Label>
                  <Input
                    id={`reajuste-${linha.transportadora_id}`}
                    type="number"
                    inputMode="decimal"
                    className="h-9 w-24"
                    placeholder={String(geral)}
                    value={porTransportadora[linha.transportadora_id] ?? ""}
                    onChange={(evento) =>
                      setPorTransportadora((atual) => ({
                        ...atual,
                        [linha.transportadora_id]: evento.target.value,
                      }))
                    }
                    min={-100}
                    step={1}
                  />
                </>
              ),
            },
            {
              key: "simulado",
              header: "Simulado",
              priority: 1,
              className: "text-right",
              headClassName: "text-right",
              render: (linha) => (
                <span className="font-semibold">
                  {formatCurrency(linha.valor_simulado)}
                </span>
              ),
            },
            {
              key: "prazo",
              header: "Prazo",
              priority: 2,
              className: "text-right",
              headClassName: "text-right",
              render: (linha) => `${linha.prazo_dias} dia(s)`,
            },
            {
              key: "escolhida",
              header: "Escolhida",
              priority: 1,
              render: (linha) => badgeEscolha(linha),
            },
          ]}
        />
      </CardContent>
    </Card>
  );
}
