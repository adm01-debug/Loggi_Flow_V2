import { useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useRascunhoFluxo } from "@/hooks/common/useRascunhoFluxo";
import { RetomadaRascunho } from "@/components/common/RetomadaRascunho";

const ESTADOS_BRASIL = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
];

export interface QuotationFormData {
  estado_destino: string;
  peso_kg: number;
  volumes: number;
  valor_mercadoria: number;
}

interface QuotationFormProps {
  onSubmit: (data: QuotationFormData) => void;
  isLoading?: boolean;
  compact?: boolean;
}

export function QuotationForm({
  onSubmit,
  isLoading,
  compact,
}: QuotationFormProps) {
  const [estadoDestino, setEstadoDestino] = useState("");
  const [pesoKg, setPesoKg] = useState("");
  const [volumes, setVolumes] = useState("1");
  const [valorMercadoria, setValorMercadoria] = useState("");

  // Etapas 090 e 093: o preenchimento sobrevive ao fechamento da aba e volta
  // so por escolha explicita — o componente inicia vazio de proposito.
  const dadosDoRascunho = useMemo(
    () => ({ estadoDestino, pesoKg, volumes, valorMercadoria }),
    [estadoDestino, pesoKg, volumes, valorMercadoria],
  );
  const temConteudo = useCallback(
    (d: typeof dadosDoRascunho) =>
      d.estadoDestino.trim() !== "" || d.pesoKg.trim() !== "",
    [],
  );
  const retomarRascunho = useCallback((d: typeof dadosDoRascunho) => {
    setEstadoDestino(d.estadoDestino);
    setPesoKg(d.pesoKg);
    setVolumes(d.volumes);
    setValorMercadoria(d.valorMercadoria);
  }, []);
  const rascunho = useRascunhoFluxo<typeof dadosDoRascunho>({
    fluxo: "cotacao-frete",
    dados: dadosDoRascunho,
    temConteudo,
    aoRetomar: retomarRascunho,
    // No modo compacto o formulario tem dois campos: retomar nao compensa.
    ativo: !compact,
  });

  const handleSubmit = useCallback(() => {
    if (!estadoDestino || !pesoKg) {
      toast.error("Preencha estado e peso");
      return;
    }
    const data: QuotationFormData = {
      estado_destino: estadoDestino,
      peso_kg: parseFloat(pesoKg),
      volumes: parseInt(volumes) || 1,
      valor_mercadoria: parseFloat(valorMercadoria) || 0,
    };
    onSubmit(data);
  }, [
    estadoDestino,
    pesoKg,
    volumes,
    valorMercadoria,
    onSubmit,
  ]);

  if (compact) {
    return (
      <div className="flex items-end gap-3">
        <div className="w-24">
          <Label htmlFor="cotacao-uf-compacto" className="text-xs">
            UF Destino
          </Label>
          <Select
            value={estadoDestino || undefined}
            onValueChange={setEstadoDestino}
          >
            <SelectTrigger id="cotacao-uf-compacto" className="h-9">
              <SelectValue placeholder="UF" />
            </SelectTrigger>
            <SelectContent>
              {ESTADOS_BRASIL.map((uf) => (
                <SelectItem key={uf} value={uf}>
                  {uf}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-24">
          <Label htmlFor="cotacao-peso-compacto" className="text-xs">
            Peso (kg)
          </Label>
          <Input
            id="cotacao-peso-compacto"
            className="h-9"
            type="number"
            value={pesoKg}
            onChange={(e) => setPesoKg(e.target.value)}
            placeholder="10"
          />
        </div>
        <Button size="sm" onClick={handleSubmit} disabled={isLoading}>
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Search className="w-4 h-4" />
          )}
        </Button>
      </div>
    );
  }

  return (
    <div className="card-base p-4">
      {rascunho.pendente && (
        <div className="mb-4">
          <RetomadaRascunho
            fluxo="cotação"
            detalhe={rascunho.pendente.dados.estadoDestino || undefined}
            salvoEm={rascunho.pendente.salvoEm}
            onContinuar={rascunho.continuar}
            onComecarDeNovo={rascunho.comecarDeNovo}
          />
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div>
          <Label htmlFor="cotacao-estado-destino">Estado Destino</Label>
          <Select
            value={estadoDestino || undefined}
            onValueChange={setEstadoDestino}
          >
            <SelectTrigger id="cotacao-estado-destino">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {ESTADOS_BRASIL.map((uf) => (
                <SelectItem key={uf} value={uf}>
                  {uf}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="cotacao-peso">Peso (kg)</Label>
          <Input
            id="cotacao-peso"
            type="number"
            value={pesoKg}
            onChange={(e) => setPesoKg(e.target.value)}
            aria-label="peso"
            placeholder="Ex: 10"
          />
        </div>
        <div>
          <Label htmlFor="cotacao-volumes">Volumes</Label>
          <Input
            id="cotacao-volumes"
            type="number"
            value={volumes}
            onChange={(e) => setVolumes(e.target.value)}
            aria-label="volumes"
            placeholder="1"
          />
        </div>
        <div>
          <Label htmlFor="cotacao-valor-mercadoria">
            Valor Mercadoria (R$)
          </Label>
          <Input
            id="cotacao-valor-mercadoria"
            type="number"
            value={valorMercadoria}
            onChange={(e) => setValorMercadoria(e.target.value)}
            aria-label="valor-mercadoria"
            placeholder="1000"
          />
        </div>
        <div className="flex items-end">
          <Button
            onClick={handleSubmit}
            className="w-full"
            disabled={isLoading}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Search className="w-4 h-4 mr-2" />
            )}
            Calcular
          </Button>
        </div>
      </div>
    </div>
  );
}
