import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  buscarEnderecoPorCep,
  type EnderecoCep,
} from "@/lib/rodonaves/cepLookup";

interface RTECepAutoFillProps {
  onAddressFound: (address: EnderecoCep) => void;
  label?: string;
  valorInicial?: string;
}

const soDigitos = (valor: string) => valor.replace(/\D/g, "");

const formatCep = (value: string) => {
  const limpo = soDigitos(value).slice(0, 8);
  if (limpo.length > 5) return `${limpo.slice(0, 5)}-${limpo.slice(5)}`;
  return limpo;
};

export function RTECepAutoFill({
  onAddressFound,
  label = "CEP",
  valorInicial,
}: RTECepAutoFillProps) {
  const [cep, setCep] = useState(() => formatCep(valorInicial ?? ""));
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    const limpo = soDigitos(cep);
    if (limpo.length !== 8) return;
    setLoading(true);
    try {
      const endereco = await buscarEnderecoPorCep(limpo);
      if (endereco) {
        onAddressFound(endereco);
      } else {
        toast.error("CEP não encontrado", {
          description: "Confira o número e tente novamente.",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-end gap-2">
      <div className="flex-1">
        <label className="text-sm font-medium">{label}</label>
        <Input
          inputMode="numeric"
          value={cep}
          onChange={(e) => setCep(formatCep(e.target.value))}
          placeholder="00000-000"
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
        />
      </div>
      <Button
        variant="outline"
        size="icon"
        aria-label="Buscar endereço pelo CEP"
        onClick={handleSearch}
        disabled={loading || soDigitos(cep).length !== 8}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Search className="w-4 h-4" />
        )}
      </Button>
    </div>
  );
}
