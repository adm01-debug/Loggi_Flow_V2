import { useState } from "react";
import { BadgeDollarSign, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  lerFreteEmReais,
  useApurarFreteFinal,
  useFreteApurado,
} from "@/hooks/logistics/useApurarFreteFinal";
import { formatDateTime } from "@/lib/formatters";

const brl = (v: number | null) =>
  v === null ? "—" : `R$ ${v.toFixed(2).replace(".", ",")}`;

/**
 * Apura o frete real cobrado pela transportadora.
 *
 * A decisão é da operação: o CT-e importado ao lado só mostra o valor, não
 * corrige a entrega sozinha. Aqui o operador confirma o número e a RPC
 * `loggi_apurar_frete_final` grava `valor_frete`, carimba
 * `frete_final_apurado_em` e publica `frete_final.apurado` no outbox.
 */
export function ApurarFreteFinal({
  entregaId,
  onApurado,
}: {
  entregaId: string;
  onApurado?: () => void;
}) {
  const { data, isLoading } = useFreteApurado(entregaId);
  const apurar = useApurarFreteFinal();
  const [texto, setTexto] = useState("");

  const enviar = () => {
    const lido = lerFreteEmReais(texto);
    if (!lido.ok) {
      toast.error(lido.erro);
      return;
    }
    apurar.mutate(
      {
        entregaId,
        freteReal: lido.valor,
        freteEstimado: data?.freteEstimado ?? null,
      },
      {
        onSuccess: () => {
          setTexto("");
          onApurado?.();
        },
      },
    );
  };

  return (
    <div className="space-y-2 rounded-2xl border border-white/5 bg-sidebar-accent/20 p-3">
      <p className="flex items-center gap-2 text-xs font-semibold">
        <BadgeDollarSign className="h-3.5 w-3.5" />
        Frete final
      </p>
      <p className="text-xs text-muted-foreground">
        {isLoading
          ? "Carregando…"
          : `Estimado ${brl(data?.freteEstimado ?? null)} · cobrado ${brl(data?.valorFrete ?? null)}`}
      </p>
      {data?.apuradoEm && (
        <p className="text-xs text-emerald-300">
          Apurado em {formatDateTime(data.apuradoEm)}
        </p>
      )}
      <div className="flex gap-2">
        <Input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Frete real cobrado"
          inputMode="decimal"
          aria-label="Frete real cobrado"
          className="h-8 text-xs"
        />
        <Button
          type="button"
          size="sm"
          onClick={enviar}
          disabled={apurar.isPending}
        >
          {apurar.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          Apurar
        </Button>
      </div>
    </div>
  );
}
