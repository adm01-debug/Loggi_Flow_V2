import { useState } from "react";
import { useLocalStorage } from "@/hooks/common/useLocalStorage";
import { useSessionStorage } from "@/hooks/common/useSessionStorage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useMelhorEnvio } from "@/hooks/logistics/useMelhorEnvio";
import { useAuth } from "@/hooks/auth/useAuth";
import { Calculator, Loader2, Plus, Trash2 } from "lucide-react";

import { MECepAutoFill } from "./MECepAutoFill";
import { MEQuoteResults } from "./MEQuoteResults";
import { MECartDialog } from "./MECartDialog";
import type { MEQuotationResult } from "./types";
import { ErrorState } from "@/components/common/ErrorState";
import { SeletorOrigem } from "@/components/freight/SeletorOrigem";
import { SeletorCaixa } from "@/components/freight/SeletorCaixa";
import type { CaixaPadrao } from "@/lib/cadastrosCotacao";
import { maskCEP } from "@/lib/formatters";

interface Volume {
  width: number;
  height: number;
  length: number;
  weight: number;
  insurance_value: number;
  quantity: number;
}

interface CartDialogData {
  service: number;
  company: { id: number; name: string };
  name: string;
  price: string;
}

const SENDER_INITIAL = {
  name: "",
  document: "",
  phone: "",
  email: "",
  address: "",
  number: "",
  complement: "",
  district: "",
  city: "",
  state_abbr: "",
  note: "",
};

export function MECotacaoPanel() {
  const { isAdmin } = useAuth();
  const { calcularFrete, inserirCarrinho } = useMelhorEnvio();
  const [cepOrigem, setCepOrigem] = useState("");
  const [cepDestino, setCepDestino] = useState("");
  const [receipt, setReceipt] = useState(false);
  const [ownHand, setOwnHand] = useState(false);
  const [volumes, setVolumes] = useState<Volume[]>([
    {
      width: 20,
      height: 10,
      length: 30,
      weight: 1,
      insurance_value: 100,
      quantity: 1,
    },
  ]);
  const [results, setResults] = useLocalStorage<MEQuotationResult[]>(
    "me-quote-history",
    [],
  );
  const [cartDialog, setCartDialog] = useState<CartDialogData | null>(null);
  const [falhasCotacao, setFalhasCotacao] = useState<MEQuotationResult[]>([]);
  const [senderForm, setSenderForm] = useSessionStorage(
    "me-sender-form",
    SENDER_INITIAL,
  );

  const addVolume = () =>
    setVolumes([
      ...volumes,
      {
        width: 20,
        height: 10,
        length: 30,
        weight: 1,
        insurance_value: 100,
        quantity: 1,
      },
    ]);
  const removeVolume = (i: number) =>
    setVolumes(volumes.filter((_, idx) => idx !== i));
  const updateVolume = (i: number, field: keyof Volume, value: number) => {
    const updated = [...volumes];
    updated[i] = { ...updated[i], [field]: value };
    setVolumes(updated);
  };

  // E138: aqui peso e medidas são por volume; a quantidade é o campo "Qtd".
  const aplicarCaixa = (
    i: number,
    caixa: CaixaPadrao,
    sugeridos: number | null,
  ) =>
    setVolumes((atuais) =>
      atuais.map((v, idx) =>
        idx === i
          ? {
              ...v,
              length: caixa.comprimento_cm,
              width: caixa.largura_cm,
              height: caixa.altura_cm,
              weight: caixa.peso_kg ?? v.weight,
              quantity: sugeridos ?? v.quantity,
            }
          : v,
      ),
    );

  const handleCalculate = () => {
    const cleanOrigem = cepOrigem.replace(/\D/g, "");
    const cleanDestino = cepDestino.replace(/\D/g, "");
    if (cleanOrigem.length !== 8 || cleanDestino.length !== 8) return;
    calcularFrete.mutate(
      {
        from: { postal_code: cleanOrigem },
        to: { postal_code: cleanDestino },
        products: volumes,
        options: { receipt, own_hand: ownHand },
      },
      {
        onSuccess: (data) => {
          const arr = Array.isArray(data) ? data : [];
          setResults(arr.filter((r: MEQuotationResult) => !r.error));
          setFalhasCotacao(arr.filter((r: MEQuotationResult) => !!r.error));
        },
        onError: () => setFalhasCotacao([]),
      },
    );
  };

  const handleOpenCartDialog = (result: MEQuotationResult) => {
    setCartDialog({
      service: result.id,
      company: result.company ?? { id: 0, name: "N/A" },
      name: result.name,
      price: result.custom_price || result.price,
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-primary" />
            Cotação de Frete — Melhor Envio
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <SeletorOrigem
            cep={cepOrigem}
            onEscolher={(origem) => setCepOrigem(maskCEP(origem.cep))}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <MECepAutoFill
              value={cepOrigem}
              onChange={setCepOrigem}
              label="CEP Origem"
              onAddressFound={(addr) => {
                setSenderForm((p: typeof SENDER_INITIAL) => ({
                  ...p,
                  address: addr.rua || p.address,
                  district: addr.bairro || p.district,
                  city: addr.cidade || p.city,
                  state_abbr: addr.uf || p.state_abbr,
                }));
              }}
            />
            <MECepAutoFill
              value={cepDestino}
              onChange={setCepDestino}
              label="CEP Destino"
            />
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Switch
                id="m-e-cotacao-panel-aviso-recebimento"
                checked={receipt}
                onCheckedChange={setReceipt}
              />
              <Label htmlFor="m-e-cotacao-panel-aviso-recebimento">
                Aviso de Recebimento
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="m-e-cotacao-panel-mao-propria"
                checked={ownHand}
                onCheckedChange={setOwnHand}
              />
              <Label htmlFor="m-e-cotacao-panel-mao-propria">Mão Própria</Label>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span
                id="m-e-cotacao-panel-volumes"
                className="text-base font-semibold leading-none"
              >
                Volumes / Produtos
              </span>
              <Button variant="outline" size="sm" onClick={addVolume}>
                <Plus className="w-4 h-4 mr-1" /> Adicionar
              </Button>
            </div>
            {volumes.map((v, i) => (
              <div
                key={i}
                className="grid grid-cols-2 md:grid-cols-7 gap-2 items-end p-3 rounded-lg bg-muted/50"
              >
                <div className="col-span-2 md:col-span-7">
                  {/* A linha não tem id: ao incluir ou remover, a escolha
                      zera para não mostrar a caixa de outro volume. */}
                  <SeletorCaixa
                    key={volumes.length}
                    onAplicar={(caixa, sugeridos) =>
                      aplicarCaixa(i, caixa, sugeridos)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="m-e-cotacao-panel-largura-cm">
                    Largura (cm)
                  </Label>
                  <Input
                    id="m-e-cotacao-panel-largura-cm"
                    type="number"
                    value={v.width}
                    onChange={(e) => updateVolume(i, "width", +e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="m-e-cotacao-panel-altura-cm">
                    Altura (cm)
                  </Label>
                  <Input
                    id="m-e-cotacao-panel-altura-cm"
                    type="number"
                    value={v.height}
                    onChange={(e) => updateVolume(i, "height", +e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="m-e-cotacao-panel-comp-cm">Comp. (cm)</Label>
                  <Input
                    id="m-e-cotacao-panel-comp-cm"
                    type="number"
                    value={v.length}
                    onChange={(e) => updateVolume(i, "length", +e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="m-e-cotacao-panel-peso-kg">Peso (kg)</Label>
                  <Input
                    id="m-e-cotacao-panel-peso-kg"
                    type="number"
                    step="0.1"
                    value={v.weight}
                    onChange={(e) => updateVolume(i, "weight", +e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="m-e-cotacao-panel-valor-r">Valor (R$)</Label>
                  <Input
                    id="m-e-cotacao-panel-valor-r"
                    type="number"
                    value={v.insurance_value}
                    onChange={(e) =>
                      updateVolume(i, "insurance_value", +e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="m-e-cotacao-panel-qtd">Qtd</Label>
                  <Input
                    id="m-e-cotacao-panel-qtd"
                    type="number"
                    value={v.quantity}
                    onChange={(e) =>
                      updateVolume(i, "quantity", +e.target.value)
                    }
                  />
                </div>
                <Button
                  aria-label="Remover volume"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeVolume(i)}
                  disabled={volumes.length === 1}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
          <Button
            onClick={handleCalculate}
            disabled={
              calcularFrete.isPending ||
              cepOrigem.replace(/\D/g, "").length !== 8 ||
              cepDestino.replace(/\D/g, "").length !== 8
            }
            className="w-full"
          >
            {calcularFrete.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Calculator className="w-4 h-4 mr-2" />
            )}
            Calcular Frete
          </Button>
        </CardContent>
      </Card>

      {calcularFrete.isError && (
        <ErrorState
          error={calcularFrete.error}
          title="Não foi possível cotar o frete"
          size="sm"
          onRetry={handleCalculate}
          retryLabel="Calcular de novo"
        />
      )}

      {falhasCotacao.length > 0 && (
        <Card className="border-amber-500/40">
          <CardHeader>
            <CardTitle className="text-base">
              {falhasCotacao.length} transportadora(s) recusaram a cotação
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {falhasCotacao.map((f, i) => (
              <p key={i} className="text-sm text-muted-foreground">
                <span className="font-medium">
                  {f.name || `Serviço ${f.id}`}:
                </span>{" "}
                {typeof f.error === "string"
                  ? f.error
                  : "sem detalhe informado"}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      <MEQuoteResults
        results={results}
        onClearHistory={() => setResults([])}
        onOpenCartDialog={handleOpenCartDialog}
      />

      <MECartDialog
        cartDialog={cartDialog}
        onClose={() => setCartDialog(null)}
        senderForm={senderForm}
        setSenderForm={setSenderForm}
        cepOrigem={cepOrigem}
        cepDestino={cepDestino}
        volumes={volumes}
        receipt={receipt}
        ownHand={ownHand}
        onAddToCart={(params) =>
          inserirCarrinho.mutate(
            params as Parameters<typeof inserirCarrinho.mutate>[0],
            { onSuccess: () => setCartDialog(null) },
          )
        }
        isInserting={inserirCarrinho.isPending}
        podeComprar={isAdmin}
      />
    </div>
  );
}
