/* eslint-disable max-lines */
import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Clock,
  Star,
  Search,
  Loader2,
  Truck,
  Package,
  AlertTriangle,
  Database,
} from "lucide-react";
import { useRodonavesTracking } from "@/hooks/logistics/useRodonavesTracking";
import { toast } from "sonner";
import { useMarcaEdicao } from "@/hooks/common/useMarcaEdicao";
import { maskCEP } from "@/lib/formatters";
import {
  resolveCubageFactor,
  resolveTaxableWeight,
} from "@/lib/rodonaves/taxableWeight";
import {
  custoPorDistancia,
  custoPorPeso,
  formatarIndicador,
} from "@/lib/rodonaves/custoFrete";
import { formatCurrency } from "@/lib/formatters";
import { SeletorOrigem } from "./SeletorOrigem";
import { SeletorCaixa } from "./SeletorCaixa";
import { useOrigensDespacho } from "@/hooks/logistics/useCadastrosCotacao";
import { pesoDosVolumes, type CaixaPadrao } from "@/lib/cadastrosCotacao";

/** Etapa 045: data de calendário da validade em pt-BR, tolerante a ISO inválido. */
function dataCurta(iso?: string): string | undefined {
  if (!iso) return undefined;
  const data = new Date(iso);
  return Number.isNaN(data.getTime())
    ? undefined
    : data.toLocaleDateString("pt-BR");
}

/**
 * Etapa 045: aviso de validade a partir de 2 dias antes do vencimento.
 * `null` = cotação sem risco ou sem validade informada pela RTE.
 */
function avisoVencimento(
  dias?: number,
): { texto: string; critico: boolean } | null {
  if (dias === undefined) return null;
  if (dias < 0) {
    return {
      texto: "Cotação vencida — recote antes de usar este valor",
      critico: true,
    };
  }
  if (dias > 2) return null;
  const quando = dias === 0 ? "hoje" : `em ${dias} dia(s)`;
  return {
    texto: `Vence ${quando} — recote para garantir o valor`,
    critico: false,
  };
}

export function RodonavesQuotation() {
  const rodonaves = useRodonavesTracking();
  const avisoCotacao = avisoVencimento(
    rodonaves.quotationResult?.data?.DiasAteVencer,
  );
  const [form, setForm] = useState({
    cepOrigem: "",
    cepDestino: "",
    peso: "",
    volumes: "1",
    valorMercadoria: "",
    documentoDestinatario: "",
  });
  const formEnviado = useMarcaEdicao(form);
  const { origens, doBanco } = useOrigensDespacho();
  const [origemId, setOrigemId] = useState("");

  const daEmpresa = doBanco
    ? origens.filter((o) => o.cep === form.cepOrigem.replace(/\D/g, ""))
    : [];
  const cnpjRemetente =
    (daEmpresa.find((o) => o.id === origemId) ?? daEmpresa[0])?.cnpj ?? "";

  const updateField = useCallback((field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleQuote = useCallback(() => {
    if (!form.cepOrigem || !form.cepDestino || !form.peso) {
      toast.error("Preencha CEP origem, destino e peso");
      return;
    }
    rodonaves.getQuotation(
      {
        cepOrigem: form.cepOrigem.replace(/\D/g, ""),
        cepDestino: form.cepDestino.replace(/\D/g, ""),
        peso: parseFloat(form.peso),
        volumes: parseInt(form.volumes) || 1,
        valorMercadoria: parseFloat(form.valorMercadoria) || 0,
        // E137: CEP de uma origem do cadastro da empresa leva o CNPJ dela (da
        // escolhida, se duas tiverem o mesmo CEP); sem isso o servidor usa o
        // remetente padrão.
        cnpjRemetente,
        documentoDestinatario: form.documentoDestinatario.replace(/\D/g, ""),
      },
      { onSuccess: () => formEnviado() },
    );
  }, [form, cnpjRemetente, rodonaves, formEnviado]);

  // Etapa 047: custo por km e por kg do valor cotado, para comparar rotas e
  // transportadoras. Sem distancia na resposta ou sem peso, nao mostra nada.
  const cotacao = rodonaves.quotationResult?.data;
  const indicadorKm = formatarIndicador(
    custoPorDistancia(cotacao?.Valor, cotacao?.DistanciaKm),
    "/km",
  );
  const indicadorKg = formatarIndicador(
    custoPorPeso(cotacao?.Valor, parseFloat(form.peso)),
    "/kg",
  );

  const handleDeadline = useCallback(() => {
    if (!form.cepOrigem || !form.cepDestino) {
      toast.error("Preencha os CEPs");
      return;
    }
    rodonaves.getDeadline(
      {
        cepOrigem: form.cepOrigem.replace(/\D/g, ""),
        cepDestino: form.cepDestino.replace(/\D/g, ""),
      },
      { onSuccess: () => formEnviado("cepOrigem", "cepDestino") },
    );
  }, [form, rodonaves, formEnviado]);

  // Cubagem state managed with React state (not document.getElementById)
  const [cubageCnpj, setCubageCnpj] = useState("");
  const cubagemEnviada = useMarcaEdicao({ cubageCnpj });

  const handleCubage = useCallback(() => {
    if (!cubageCnpj) {
      toast.error("Informe o CNPJ");
      return;
    }
    rodonaves.getCubageFactor(
      { cnpjRemetente: cubageCnpj.replace(/\D/g, "") },
      { onSuccess: () => cubagemEnviada() },
    );
  }, [cubageCnpj, rodonaves, cubagemEnviada]);

  // Dimensões medidas na conferência: o peso cubado define o que a
  // transportadora vai cobrar quando supera o peso declarado.
  const [dims, setDims] = useState({
    lengthCm: "",
    widthCm: "",
    heightCm: "",
    quantity: "1",
  });
  useMarcaEdicao(dims);

  const updateDim = useCallback((field: string, value: string) => {
    setDims((prev) => ({ ...prev, [field]: value }));
  }, []);

  // E138: a caixa preenche as medidas; o peso do formulário é o total.
  const aplicarCaixa = (caixa: CaixaPadrao, sugeridos: number | null) => {
    const quantos = sugeridos ?? (parseInt(form.volumes) || 1);
    setDims({
      lengthCm: String(caixa.comprimento_cm),
      widthCm: String(caixa.largura_cm),
      heightCm: String(caixa.altura_cm),
      quantity: String(quantos),
    });
    setForm((prev) => ({
      ...prev,
      volumes: String(quantos),
      peso: caixa.peso_kg
        ? String(pesoDosVolumes(caixa.peso_kg, quantos))
        : prev.peso,
    }));
  };

  const hasDims = Boolean(dims.lengthCm && dims.widthCm && dims.heightCm);
  const factor = resolveCubageFactor(
    rodonaves.cubageResult?.data?.CubingFactor ??
      rodonaves.cubageResult?.data?.cubingFactor,
  );
  const taxable = resolveTaxableWeight(
    parseFloat(form.peso) || 0,
    {
      lengthCm: parseFloat(dims.lengthCm) || 0,
      widthCm: parseFloat(dims.widthCm) || 0,
      heightCm: parseFloat(dims.heightCm) || 0,
      quantity: parseInt(dims.quantity) || 0,
    },
    factor,
  );

  return (
    <div className="space-y-6">
      {/* Cotação Rodonaves */}
      <div className="card-base p-4">
        <div className="flex items-center gap-2 mb-4">
          <Truck className="w-5 h-5 text-primary" />
          <span className="font-semibold">Cotação via API Rodonaves</span>
        </div>
        <div className="mb-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <SeletorOrigem
            cep={form.cepOrigem}
            onEscolher={(origem) => {
              setOrigemId(origem.id);
              updateField("cepOrigem", maskCEP(origem.cep));
            }}
          />
          <SeletorCaixa onAplicar={aplicarCaixa} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <Label htmlFor="rodonaves-cep-origem">CEP Origem</Label>
            <Input
              id="rodonaves-cep-origem"
              value={form.cepOrigem}
              onChange={(e) =>
                updateField("cepOrigem", maskCEP(e.target.value))
              }
              placeholder="00000-000"
              maxLength={9}
            />
          </div>
          <div>
            <Label htmlFor="rodonaves-cep-destino">CEP Destino</Label>
            <Input
              id="rodonaves-cep-destino"
              value={form.cepDestino}
              onChange={(e) =>
                updateField("cepDestino", maskCEP(e.target.value))
              }
              placeholder="00000-000"
              maxLength={9}
            />
          </div>
          <div>
            <Label htmlFor="rodonaves-peso">Peso (kg)</Label>
            <Input
              id="rodonaves-peso"
              type="number"
              value={form.peso}
              onChange={(e) => updateField("peso", e.target.value)}
              placeholder="10"
            />
          </div>
          <div>
            <Label htmlFor="rodonaves-volumes">Volumes</Label>
            <Input
              id="rodonaves-volumes"
              type="number"
              value={form.volumes}
              onChange={(e) => updateField("volumes", e.target.value)}
              placeholder="1"
            />
          </div>
          <div>
            <Label htmlFor="rodonaves-valor-mercadoria">Valor Mercadoria</Label>
            <Input
              id="rodonaves-valor-mercadoria"
              type="number"
              value={form.valorMercadoria}
              onChange={(e) => updateField("valorMercadoria", e.target.value)}
              placeholder="1000"
            />
          </div>
          <div>
            <Label htmlFor="rodonaves-documento">
              CPF/CNPJ do destinatário
            </Label>
            <Input
              id="rodonaves-documento"
              value={form.documentoDestinatario}
              onChange={(e) =>
                updateField("documentoDestinatario", e.target.value)
              }
              placeholder="Opcional: define prazo PF ou PJ"
            />
          </div>
        </div>
        <Button
          className="mt-4"
          onClick={handleQuote}
          disabled={rodonaves.isQuoting}
        >
          {rodonaves.isQuoting ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Search className="w-4 h-4 mr-2" />
          )}
          Consultar Rodonaves
        </Button>

        {rodonaves.quotationResult?.data && (
          <div className="mt-4 space-y-2">
            <div className="card-interactive flex items-center gap-4">
              <div className="p-3 rounded-lg bg-warning/15">
                <Star className="w-5 h-5 text-warning" />
              </div>
              <div className="flex-1">
                <p className="font-semibold">Rodonaves RTE</p>
                <p className="text-sm text-muted-foreground">
                  <Clock className="w-3 h-3 inline mr-1" />
                  {rodonaves.quotationResult.data.PrazoEntrega} dias
                  {rodonaves.quotationResult.data.PrazoDestinatario && (
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-muted text-xs font-medium">
                      {rodonaves.quotationResult.data.PrazoDestinatario}
                    </span>
                  )}
                  {(rodonaves.quotationResult.data.AcrescimoPrazoDias ?? 0) >
                    0 && (
                    <span className="ml-2 text-warning">
                      +{rodonaves.quotationResult.data.AcrescimoPrazoDias}{" "}
                      dia(s) sobre o prazo base
                    </span>
                  )}
                </p>
                {rodonaves.quotationResult.data.PrazoPF !== undefined &&
                  rodonaves.quotationResult.data.PrazoPJ !== undefined &&
                  rodonaves.quotationResult.data.PrazoPF !==
                    rodonaves.quotationResult.data.PrazoPJ && (
                    <p className="text-xs text-muted-foreground">
                      PF: {rodonaves.quotationResult.data.PrazoPF} dias · PJ:{" "}
                      {rodonaves.quotationResult.data.PrazoPJ} dias
                    </p>
                  )}
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-primary">
                  {formatCurrency(rodonaves.quotationResult.data.Valor)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Frete:{" "}
                  {formatCurrency(rodonaves.quotationResult.data.ValorFrete)} |
                  Pedágio:{" "}
                  {formatCurrency(rodonaves.quotationResult.data.ValorPedagio)}
                </p>
                {(indicadorKm || indicadorKg) && (
                  <p className="text-xs text-muted-foreground">
                    {[indicadorKm, indicadorKg].filter(Boolean).join(" · ")}
                    {rodonaves.quotationResult.data.DistanciaKm
                      ? ` · ${rodonaves.quotationResult.data.DistanciaKm} km`
                      : ""}
                  </p>
                )}
                {rodonaves.quotationResult.data.cache === "HIT" && (
                  <p
                    className="text-xs text-muted-foreground"
                    title="Mesma simulação feita há menos de 10 minutos"
                  >
                    <Database className="w-3 h-3 inline mr-1" />
                    Simulação em cache
                  </p>
                )}
                {rodonaves.quotationResult.data.Cubado && (
                  <p
                    className="text-xs text-warning"
                    title="A Rodonaves calculou o frete pelo volume, não pelo peso declarado"
                  >
                    <AlertTriangle className="w-3 h-3 inline mr-1" />
                    Cobrança por cubagem — revisar embalagem
                  </p>
                )}
              </div>
            </div>
            {rodonaves.quotationResult.data.ValidadeEm && (
              <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
                <div>
                  <p className="text-muted-foreground">
                    Válida até{" "}
                    {dataCurta(rodonaves.quotationResult.data.ValidadeEm)}
                  </p>
                  {avisoCotacao && (
                    <p
                      className={
                        avisoCotacao.critico
                          ? "text-destructive font-medium"
                          : "text-warning font-medium"
                      }
                    >
                      {avisoCotacao.texto}
                    </p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleQuote}
                  disabled={rodonaves.isQuoting}
                >
                  {rodonaves.isQuoting ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4 mr-2" />
                  )}
                  Recotar
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Prazo & Cubagem */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card-base p-4 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-5 h-5 text-primary" />
            <span className="font-semibold">Prazo de Entrega RTE</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rodonaves-prazo-cep-origem">CEP Origem</Label>
              <Input
                id="rodonaves-prazo-cep-origem"
                value={form.cepOrigem}
                onChange={(e) =>
                  updateField("cepOrigem", maskCEP(e.target.value))
                }
                placeholder="00000-000"
                maxLength={9}
              />
            </div>
            <div>
              <Label htmlFor="rodonaves-prazo-cep-destino">CEP Destino</Label>
              <Input
                id="rodonaves-prazo-cep-destino"
                value={form.cepDestino}
                onChange={(e) =>
                  updateField("cepDestino", maskCEP(e.target.value))
                }
                placeholder="00000-000"
                maxLength={9}
              />
            </div>
          </div>
          <Button
            className="w-full"
            size="sm"
            onClick={handleDeadline}
            disabled={rodonaves.isLoadingDeadline}
          >
            {rodonaves.isLoadingDeadline ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Clock className="w-4 h-4 mr-2" />
            )}
            Calcular Prazo
          </Button>
          {rodonaves.deadlineResult?.data && (
            <div className="p-3 rounded-lg bg-muted/30 border text-sm space-y-1">
              <div className="text-2xl font-bold text-primary">
                {rodonaves.deadlineResult.data.Prazo} dias úteis
              </div>
              {rodonaves.deadlineResult.data.DataPrevistaEntrega && (
                <div className="text-muted-foreground">
                  Previsão:{" "}
                  {new Date(
                    rodonaves.deadlineResult.data.DataPrevistaEntrega,
                  ).toLocaleDateString("pt-BR")}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="card-base p-4 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Package className="w-5 h-5 text-primary" />
            <span className="font-semibold">Fator de Cubagem</span>
          </div>
          <div>
            <Label htmlFor="rodonaves-cubagem-cnpj">CNPJ do Cliente</Label>
            <Input
              id="rodonaves-cubagem-cnpj"
              value={cubageCnpj}
              onChange={(e) => setCubageCnpj(e.target.value)}
              placeholder="00.000.000/0000-00"
            />
          </div>
          <Button className="w-full" size="sm" onClick={handleCubage}>
            <Search className="w-4 h-4 mr-2" />
            Consultar Cubagem
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="cub-length">Comprimento (cm)</Label>
              <Input
                id="cub-length"
                inputMode="decimal"
                value={dims.lengthCm}
                onChange={(e) => updateDim("lengthCm", e.target.value)}
                placeholder="Ex: 120"
              />
            </div>
            <div>
              <Label htmlFor="cub-width">Largura (cm)</Label>
              <Input
                id="cub-width"
                inputMode="decimal"
                value={dims.widthCm}
                onChange={(e) => updateDim("widthCm", e.target.value)}
                placeholder="Ex: 100"
              />
            </div>
            <div>
              <Label htmlFor="cub-height">Altura (cm)</Label>
              <Input
                id="cub-height"
                inputMode="decimal"
                value={dims.heightCm}
                onChange={(e) => updateDim("heightCm", e.target.value)}
                placeholder="Ex: 80"
              />
            </div>
            <div>
              <Label htmlFor="cub-qty">Volumes</Label>
              <Input
                id="cub-qty"
                inputMode="numeric"
                value={dims.quantity}
                onChange={(e) => updateDim("quantity", e.target.value)}
                placeholder="1"
              />
            </div>
          </div>

          {rodonaves.cubageResult?.data && (
            <div className="p-3 rounded-lg bg-muted/30 border text-sm">
              <div className="text-xl font-bold text-primary">
                Fator:{" "}
                {rodonaves.cubageResult.data.CubingFactor ||
                  rodonaves.cubageResult.data.cubingFactor ||
                  "N/A"}
              </div>
              <p className="text-muted-foreground mt-1">
                Peso cubado = volume em m³ × fator, ou seja (C × L × A em cm) ÷
                1.000.000 × fator
              </p>
            </div>
          )}

          {hasDims && (
            <div
              className="p-3 rounded-lg border text-sm space-y-1"
              data-testid="taxable-weight"
            >
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Volume</span>
                <span>{taxable.volumeM3} m³</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Peso cubado</span>
                <span>{taxable.cubicKg} kg</span>
              </div>
              <div className="flex items-center justify-between font-semibold">
                <span>Peso taxável</span>
                <span className="text-primary">{taxable.taxableKg} kg</span>
              </div>
              {taxable.billedByCubage ? (
                <p className="flex items-start gap-1 text-warning">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />A cubagem
                  supera o peso declarado em {taxable.surchargePercent}%: a
                  cobrança será por {taxable.taxableKg} kg.
                </p>
              ) : (
                <p className="text-muted-foreground">
                  Fator {factor} kg/m³
                  {rodonaves.cubageResult?.data
                    ? ""
                    : " (padrão de mercado — consulte o cliente para confirmar)"}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
