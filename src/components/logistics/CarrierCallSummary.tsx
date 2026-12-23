// Etapa 035 do PLANO_TRANSPORTADORAS_200_ETAPAS: ultima chamada e ultima falha
// de uma transportadora, a partir de `carrier_api_calls` (etapa 032).
import type { ResumoDeChamadas } from "@/hooks/logistics/useCarrierApiCalls";

const formatar = (iso: string): string =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

export function CarrierCallSummary({
  resumo,
}: {
  resumo: ResumoDeChamadas | undefined;
}) {
  if (!resumo) return null;

  return (
    <div className="border-t border-white/10 pt-2 text-xs text-muted-foreground">
      <p>
        Última chamada:{" "}
        <span className="text-white/60">
          {resumo.ultimaEm ? formatar(resumo.ultimaEm) : "nenhuma"}
        </span>
        {resumo.total24h > 0 && <> · {resumo.total24h} em 24h</>}
      </p>
      {resumo.ultimaFalha ? (
        <p className="text-destructive/80">
          Última falha: {resumo.ultimaFalha.operation} ·{" "}
          {resumo.ultimaFalha.errorCode ??
            resumo.ultimaFalha.errorMessage ??
            "erro sem código"}{" "}
          ({formatar(resumo.ultimaFalha.createdAt)})
        </p>
      ) : (
        resumo.total24h > 0 && (
          <p className="text-emerald-400/70">Nenhuma falha em 24h</p>
        )
      )}
    </div>
  );
}