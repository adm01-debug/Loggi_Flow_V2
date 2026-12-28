import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/formatters";

interface MESaldoCarteiraProps {
  saldo: number | null;
  /** Soma dos fretes selecionados. */
  total: number;
  carregando: boolean;
  comErro: boolean;
  onRetry: () => void;
}

export function MESaldoCarteira({
  saldo,
  total,
  carregando,
  comErro,
  onRetry,
}: MESaldoCarteiraProps) {
  if (carregando) {
    return (
      <p className="text-sm text-muted-foreground mb-3">
        Consultando o saldo da carteira…
      </p>
    );
  }
  if (comErro || saldo === null) {
    return (
      <p className="text-sm text-destructive mb-3">
        Saldo da carteira indisponível: sem ele a compra não é enviada.{" "}
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0"
          onClick={onRetry}
        >
          Consultar de novo
        </Button>
      </p>
    );
  }
  return (
    <div className="text-sm mb-3">
      <p>
        <span className="text-muted-foreground">Saldo na carteira:</span>{" "}
        <span className="font-semibold">{formatCurrency(saldo)}</span>
        {total > 0 && (
          <>
            <span className="text-muted-foreground"> · Selecionados:</span>{" "}
            <span className="font-semibold">{formatCurrency(total)}</span>
          </>
        )}
      </p>
      {total > saldo && (
        <p role="alert" className="text-destructive">
          Saldo insuficiente: faltam {formatCurrency(total - saldo)}. Adicione
          crédito na aba Minha Conta.
        </p>
      )}
    </div>
  );
}
