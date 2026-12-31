/**
 * E364: teto automatico da corrida, na aba de configuracao de frete.
 *
 * Corrida ate o teto a Logistica contrata sozinha; acima vai para a fila de
 * aprovacao (tela "Corridas a Aprovar"). Antes o numero estava preso no
 * codigo e ninguem da Logistica conseguia mudar.
 */
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, ShieldCheck } from "lucide-react";
import { usePoliticaFrete, useSalvarPoliticaFrete } from "@/hooks/usePoliticaFrete";

const reais = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function PoliticaFreteCorrida({ podeVer }: { podeVer: boolean }) {
  const { data, isLoading, error } = usePoliticaFrete(podeVer);
  const salvar = useSalvarPoliticaFrete();
  // O formulario parte do que veio do servidor: campo em branco = "usar o do
  // servidor". Sem efeito e sem copia de estado, nada repinta duas vezes.
  const [tetoDigitado, setTetoDigitado] = useState<string | null>(null);
  const [rateio, setRateio] = useState<{ porValor: boolean; soPercentual: boolean } | null>(null);
  const teto = tetoDigitado ?? (data ? String(data.teto_automatico ?? "") : "");
  const porValor = rateio?.porValor ?? Boolean(data?.permite_rateio_por_valor);
  const soPercentual = rateio?.soPercentual ?? data?.rateio_por_valor_apenas_percentual !== false;
  const setTeto = setTetoDigitado;
  const setPorValor = (v: boolean) => setRateio({ porValor: v, soPercentual });
  const setSoPercentual = (v: boolean) => setRateio({ porValor, soPercentual: v });

  if (!podeVer) return null;

  if (isLoading) {
    return (
      <Card className="rounded-[2rem]">
        <CardContent className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando a politica...
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="rounded-[2rem]">
        <CardContent className="py-10 text-sm text-destructive">
          Nao foi possivel ler a politica de frete: {(error as Error).message}
        </CardContent>
      </Card>
    );
  }

  const numero = Number(teto.replace(",", "."));
  const invalido = !Number.isFinite(numero) || numero <= 0 || numero > 100000;
  const mudou =
    data != null &&
    (numero !== data.teto_automatico ||
      porValor !== Boolean(data.permite_rateio_por_valor) ||
      soPercentual !== (data.rateio_por_valor_apenas_percentual !== false));

  return (
    <Card className="rounded-[2rem]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-5 w-5 text-primary" />
          Teto automatico da corrida
        </CardTitle>
        <CardDescription>
          Corrida ate o teto a Logistica contrata sozinha. Acima disso ela espera
          aprovacao de gestor ou admin na tela "Corridas a Aprovar".
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-2">
            <Label>Teto atual</Label>
            <Badge variant="secondary" className="block w-fit px-3 py-1 text-sm">
              {reais(data?.teto_automatico ?? 0)}
            </Badge>
          </div>
          <div className="space-y-2">
            <Label htmlFor="teto-novo">Novo teto (R$)</Label>
            <Input
              id="teto-novo"
              inputMode="decimal"
              className="w-40"
              value={teto}
              onChange={(e) => setTeto(e.target.value)}
              aria-invalid={invalido}
            />
          </div>
          <Button
            onClick={() =>
              salvar.mutate({
                teto_automatico: numero,
                permite_rateio_por_valor: porValor,
                rateio_por_valor_apenas_percentual: soPercentual,
              })
            }
            disabled={invalido || !mudou || salvar.isPending}
          >
            {salvar.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Salvar
          </Button>
        </div>
        {invalido && (
          <p className="text-sm text-destructive">
            Informe um valor maior que zero e no maximo R$ 100.000.
          </p>
        )}

        <div className="space-y-4 rounded-2xl border border-white/5 p-4">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground">
            Rateio do frete
          </p>
          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="rateio-valor">Dividir por valor da mercadoria</Label>
              <p className="text-xs text-muted-foreground">
                A regra padrao e dividir por peso. Ligar aqui permite dividir pelo
                valor da nota.
              </p>
            </div>
            <Switch id="rateio-valor" checked={porValor} onCheckedChange={setPorValor} />
          </div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="rateio-pct">Por valor so quando cobrado em %</Label>
              <p className="text-xs text-muted-foreground">
                Mantem o rateio por valor restrito a fretes cobrados como percentual.
              </p>
            </div>
            <Switch
              id="rateio-pct"
              checked={soPercentual}
              onCheckedChange={setSoPercentual}
              disabled={!porValor}
            />
          </div>
        </div>

        {data?.atualizado_em && (
          <p className="text-xs text-muted-foreground">
            Ultima alteracao: {new Date(data.atualizado_em).toLocaleString("pt-BR")}
            {data.atualizado_por_email ? ` por ${data.atualizado_por_email}` : ""}
          </p>
        )}
      </CardContent>
    </Card>
  );
}