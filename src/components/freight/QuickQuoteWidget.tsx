import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Zap, Search, Loader2, Star, Clock, AlertCircle } from "lucide-react";
import {
  useFreightQuotation,
  QuotationResult,
} from "@/hooks/logistics/useFreightQuotation";
import { toast } from "sonner";
import { UFS } from "@/lib/ufs";

export function QuickQuoteWidget() {
  const { calculateQuotations } = useFreightQuotation();
  const [uf, setUf] = useState("");
  const [peso, setPeso] = useState("");
  const [results, setResults] = useState<QuotationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [consultou, setConsultou] = useState(false);

  const handleQuote = useCallback(async () => {
    const pesoKg = Number.parseFloat(peso);
    if (!uf || !peso) {
      toast.error("Preencha UF e peso");
      return;
    }
    if (!Number.isFinite(pesoKg) || pesoKg <= 0) {
      toast.error("Peso tem de ser maior que zero");
      return;
    }
    setLoading(true);
    setErro(null);
    try {
      const r = await calculateQuotations({
        estado_destino: uf,
        peso_kg: pesoKg,
      });
      setResults(r.slice(0, 3));
    } catch {
      // A mensagem do provedor pode trazer dado interno; a tela mostra texto proprio.
      setResults([]);
      setErro("Nao foi possivel cotar agora. Tente de novo em instantes.");
    } finally {
      setConsultou(true);
      setLoading(false);
    }
  }, [uf, peso, calculateQuotations]);

  return (
    <div className="card-base p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Zap className="w-5 h-5 text-warning" />
        <span className="font-semibold text-sm">Cotação Rápida</span>
      </div>
      <div className="flex gap-2">
        <Select value={uf} onValueChange={setUf}>
          {/* `button-name`: o `aria-label` e obrigatorio aqui. O Radix poe o
              placeholder num `<span style="pointer-events:none">`, que o axe
              nao aceita como texto visivel, e o gatilho ficava sem nome. */}
          <SelectTrigger className="w-20 h-9" aria-label="UF de destino">
            <SelectValue placeholder="UF" />
          </SelectTrigger>
          <SelectContent>
            {UFS.map((u) => (
              <SelectItem key={u} value={u}>
                {u}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          className="w-24 h-9"
          type="number"
          value={peso}
          onChange={(e) => setPeso(e.target.value)}
          placeholder="kg"
        />
        <Button
          size="sm"
          aria-label="Cotar"
          onClick={handleQuote}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Search className="w-4 h-4" />
          )}
        </Button>
      </div>
      {erro && (
        <div
          className="flex items-start gap-2 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{erro}</span>
        </div>
      )}
      {!erro && consultou && !loading && results.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nenhuma transportadora com tabela para {uf}.
        </p>
      )}
      {results.length > 0 && (
        <div className="space-y-1">
          {results.map((r, i) => (
            <div
              key={r.transportadora_id}
              className="flex items-center justify-between text-sm py-1"
            >
              <div className="flex items-center gap-1">
                {i === 0 && <Star className="w-3 h-3 text-warning" />}
                <span className="truncate max-w-[120px]">
                  {r.transportadora_nome}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                  <Clock className="w-3 h-3" />
                  {r.prazo_dias}d
                </span>
                <span className="font-bold text-primary">
                  R${r.valor_total.toFixed(0)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
