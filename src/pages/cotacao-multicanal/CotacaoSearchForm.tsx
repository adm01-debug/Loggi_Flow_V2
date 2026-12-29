import { useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Search, MapPin, Loader2, Truck } from "lucide-react";
import { CampoEstado } from "./CampoEstado";
import { SeletorOrigem } from "@/components/freight/SeletorOrigem";
import { SeletorCaixa } from "@/components/freight/SeletorCaixa";
import { pesoDosVolumes, type CaixaPadrao } from "@/lib/cadastrosCotacao";
import {
  FATOR_CUBAGEM_POR_MODAL,
  pesoTaxavel,
  type ModalBraspress,
} from "@/lib/braspress/cotacaoBraspress";

interface CotacaoSearchFormProps {
  origemEstado: string;
  setOrigemEstado: (v: string) => void;
  destinoEstado: string;
  setDestinoEstado: (v: string) => void;
  origemCidade: string;
  setOrigemCidade: (v: string) => void;
  destinoCidade: string;
  setDestinoCidade: (v: string) => void;
  origemCep: string;
  setOrigemCep: (v: string) => void;
  destinoCep: string;
  setDestinoCep: (v: string) => void;
  pesoKg: string;
  setPesoKg: (v: string) => void;
  volumes: string;
  setVolumes: (v: string) => void;
  valorMercadoria: string;
  setValorMercadoria: (v: string) => void;
  /** Documento do destinatário (CPF ou CNPJ) — etapa 045 do plano Braspress. */
  destinatarioDoc: string;
  setDestinatarioDoc: (v: string) => void;
  /** Tipo de frete do pedido: CIF, FOB ou consignado — etapa 046. */
  tipoFrete: string;
  setTipoFrete: (v: string) => void;
  /** Modal: rodoviário ou aéreo — etapa 047. */
  modal: string;
  setModal: (v: string) => void;
  /** Medidas da caixa em cm, usadas na cubagem — etapas 048/049. */
  medidasCm: { comprimento: string; largura: string; altura: string };
  setMedidaCm: (campo: "comprimento" | "largura" | "altura", v: string) => void;
  isSearching: boolean;
  onSearch: () => void;
}

export function CotacaoSearchForm(props: CotacaoSearchFormProps) {
  const {
    origemEstado,
    setOrigemEstado,
    destinoEstado,
    setDestinoEstado,
    origemCidade,
    setOrigemCidade,
    destinoCidade,
    setDestinoCidade,
    origemCep,
    setOrigemCep,
    destinoCep,
    setDestinoCep,
    pesoKg,
    setPesoKg,
    volumes,
    setVolumes,
    valorMercadoria,
    setValorMercadoria,
    destinatarioDoc,
    setDestinatarioDoc,
    tipoFrete,
    setTipoFrete,
    modal,
    setModal,
    medidasCm,
    setMedidaCm,
    isSearching,
    onSearch,
  } = props;

  // Etapa 088 do plano de UX: avancar valida so a etapa atual ("Mapear trecho"),
  // com o erro no campo em vez de toast generico ao final do fluxo.
  const [errosTrecho, setErrosTrecho] = useState<{
    origemEstado?: string;
    destinoEstado?: string;
  }>({});
  const origemEstadoRef = useRef<HTMLButtonElement>(null);
  const destinoEstadoRef = useRef<HTMLButtonElement>(null);

  const validarTrecho = () => {
    const novos: { origemEstado?: string; destinoEstado?: string } = {};
    if (!origemEstado) novos.origemEstado = "Escolha a UF de origem para cotar";
    if (!destinoEstado)
      novos.destinoEstado = "Escolha a UF de destino para cotar";
    setErrosTrecho(novos);
    if (novos.origemEstado) origemEstadoRef.current?.focus();
    else if (novos.destinoEstado) destinoEstadoRef.current?.focus();
    return Object.keys(novos).length === 0;
  };

  const escolherOrigem = (uf: string) => {
    setOrigemEstado(uf);
    setErrosTrecho((atual) => ({ ...atual, origemEstado: undefined }));
  };

  const escolherDestino = (uf: string) => {
    setDestinoEstado(uf);
    setErrosTrecho((atual) => ({ ...atual, destinoEstado: undefined }));
  };

  // E138: o campo de peso é o total da remessa; o da caixa é por volume.
  const aplicarCaixa = (caixa: CaixaPadrao, sugeridos: number | null) => {
    const quantos = sugeridos ?? (parseInt(volumes) || 1);
    setMedidaCm("comprimento", String(caixa.comprimento_cm));
    setMedidaCm("largura", String(caixa.largura_cm));
    setMedidaCm("altura", String(caixa.altura_cm));
    if (sugeridos) setVolumes(String(sugeridos));
    if (caixa.peso_kg) {
      setPesoKg(String(pesoDosVolumes(caixa.peso_kg, quantos)));
    }
  };

  // Etapa 049: mostrar o peso taxável antes de cotar — sem isto o operador só
  // descobria que pagava volume depois de ver o frete mais caro.
  const modalCotacao: ModalBraspress = modal === "A" ? "A" : "R";
  const taxavel = pesoTaxavel({
    pesoKg: Number(pesoKg) || 0,
    volumes: parseInt(volumes) || 1,
    medidas: {
      comprimentoCm: Number(medidasCm.comprimento) || 0,
      larguraCm: Number(medidasCm.largura) || 0,
      alturaCm: Number(medidasCm.altura) || 0,
    },
    fatorCubagem: FATOR_CUBAGEM_POR_MODAL[modalCotacao],
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Search className="w-5 h-5 text-primary" />
          Buscar Transportadoras por Trecho
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3 p-4 rounded-lg border bg-muted/30">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <MapPin className="w-4 h-4 text-success" /> ORIGEM
            </div>
            <div className="grid grid-cols-1 gap-3">
              <SeletorOrigem
                cep={origemCep}
                onEscolher={(origem) => {
                  setOrigemCep(origem.cep);
                  if (origem.uf) escolherOrigem(origem.uf);
                }}
              />
              <div>
                <Label htmlFor="cotacao-search-form-cep">CEP</Label>
                <Input id="cotacao-search-form-cep"
                  value={origemCep}
                  onChange={(e) => setOrigemCep(e.target.value)}
                  placeholder="00000-000"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <CampoEstado
                    valor={origemEstado}
                    onEscolher={escolherOrigem}
                    triggerRef={origemEstadoRef}
                    erro={errosTrecho.origemEstado}
                    erroId="erro-origem-estado"
                  />
                </div>
                <div>
                  <Label htmlFor="cotacao-search-form-cidade-opcional">Cidade (opcional)</Label>
                  <Input id="cotacao-search-form-cidade-opcional"
                    value={origemCidade}
                    onChange={(e) => setOrigemCidade(e.target.value)}
                    placeholder="Ex: São Paulo"
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-3 p-4 rounded-lg border bg-muted/30">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <MapPin className="w-4 h-4 text-destructive" /> DESTINO
            </div>
            <div className="grid grid-cols-1 gap-3">
              <div>
                <Label htmlFor="cotacao-search-form-cep-2">CEP</Label>
                <Input id="cotacao-search-form-cep-2"
                  value={destinoCep}
                  onChange={(e) => setDestinoCep(e.target.value)}
                  placeholder="00000-000"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <CampoEstado
                    valor={destinoEstado}
                    onEscolher={escolherDestino}
                    triggerRef={destinoEstadoRef}
                    erro={errosTrecho.destinoEstado}
                    erroId="erro-destino-estado"
                  />
                </div>
                <div>
                  <Label htmlFor="cotacao-search-form-cidade-opcional-2">Cidade (opcional)</Label>
                  <Input id="cotacao-search-form-cidade-opcional-2"
                    value={destinoCidade}
                    onChange={(e) => setDestinoCidade(e.target.value)}
                    placeholder="Ex: Recife"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        <SeletorCaixa onAplicar={aplicarCaixa} />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="cotacao-search-form-peso-kg">Peso (kg)</Label>
            <Input id="cotacao-search-form-peso-kg"
              type="number"
              value={pesoKg}
              onChange={(e) => setPesoKg(e.target.value)}
              placeholder="Ex: 15"
            />
          </div>
          <div>
            <Label htmlFor="cotacao-search-form-volumes">Volumes</Label>
            <Input id="cotacao-search-form-volumes"
              type="number"
              value={volumes}
              onChange={(e) => setVolumes(e.target.value)}
              placeholder="1"
            />
          </div>
          <div>
            <Label htmlFor="cotacao-search-form-valor-mercadoria-r">Valor Mercadoria (R$)</Label>
            <Input id="cotacao-search-form-valor-mercadoria-r"
              type="number"
              value={valorMercadoria}
              onChange={(e) => setValorMercadoria(e.target.value)}
              placeholder="1000"
            />
          </div>
        </div>
        <div className="space-y-3 rounded-lg border border-dashed p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Truck className="w-4 h-4 text-primary" />
            Dados exigidos pelas cotações com API (Braspress)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="cotacao-search-form-cpf-cnpj-do-destinatario">CPF/CNPJ do destinatário</Label>
              <Input id="cotacao-search-form-cpf-cnpj-do-destinatario"
                inputMode="numeric"
                value={destinatarioDoc}
                onChange={(e) => setDestinatarioDoc(e.target.value)}
                placeholder="000.000.000-00 ou 00.000.000/0000-00"
              />
            </div>
            <div>
              <Label htmlFor="cotacao-search-form-tipo-de-frete">Tipo de frete</Label>
              <Select value={tipoFrete} onValueChange={setTipoFrete}>
                <SelectTrigger id="cotacao-search-form-tipo-de-frete">
                  <SelectValue placeholder="CIF" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">
                    CIF — por conta do remetente
                  </SelectItem>
                  <SelectItem value="2">
                    FOB — por conta do destinatário
                  </SelectItem>
                  <SelectItem value="3">Consignado</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="cotacao-search-form-modal">Modal</Label>
              <Select value={modal} onValueChange={setModal}>
                <SelectTrigger id="cotacao-search-form-modal">
                  <SelectValue placeholder="Rodoviário" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="R">Rodoviário</SelectItem>
                  <SelectItem value="A">Aéreo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="cotacao-search-form-comprimento-cm">Comprimento (cm)</Label>
              <Input id="cotacao-search-form-comprimento-cm"
                type="number"
                value={medidasCm.comprimento}
                onChange={(e) => setMedidaCm("comprimento", e.target.value)}
                placeholder="40"
              />
            </div>
            <div>
              <Label htmlFor="cotacao-search-form-largura-cm">Largura (cm)</Label>
              <Input id="cotacao-search-form-largura-cm"
                type="number"
                value={medidasCm.largura}
                onChange={(e) => setMedidaCm("largura", e.target.value)}
                placeholder="30"
              />
            </div>
            <div>
              <Label htmlFor="cotacao-search-form-altura-cm">Altura (cm)</Label>
              <Input id="cotacao-search-form-altura-cm"
                type="number"
                value={medidasCm.altura}
                onChange={(e) => setMedidaCm("altura", e.target.value)}
                placeholder="20"
              />
            </div>
          </div>
          {taxavel.taxavel > 0 && (
            <p className="text-xs">
              Peso taxável: <strong>{taxavel.taxavel} kg</strong>
              {taxavel.pagaVolume
                ? ` — cubado ${taxavel.cubado} kg acima do peso real ${taxavel.real} kg, então paga volume`
                : " — o peso real é maior que o cubado"}{" "}
              (fator {FATOR_CUBAGEM_POR_MODAL[modalCotacao]} kg/m³).
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Só a cotação por API usa estes campos. As transportadoras que
            respondem por e-mail ou WhatsApp continuam funcionando sem eles —
            sem CPF/CNPJ do destinatário e as três medidas, porém, a Braspress
            não é cotada.
          </p>
        </div>
        <Button
          onClick={() => {
            if (validarTrecho()) onSearch();
          }}
          disabled={isSearching}
          size="lg"
          className="w-full md:w-auto"
        >
          {isSearching ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Search className="w-4 h-4 mr-2" />
          )}
          Buscar Transportadoras
        </Button>
      </CardContent>
    </Card>
  );
}

