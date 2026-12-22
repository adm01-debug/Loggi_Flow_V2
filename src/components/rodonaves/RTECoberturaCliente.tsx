import { useEffect } from "react";
import { Loader2, MapPin } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRodonavesTracking } from "@/hooks/logistics/useRodonavesTracking";

/**
 * Etapa 092 — cobertura da Rodonaves no cadastro do cliente.
 *
 * Conferir a malha na venda evita prometer prazo que a transportadora nao
 * atende. O resultado fica gravado no cliente (`rodonaves_atende`,
 * `rodonaves_unidade`, `cobertura_consultada_em`) para a escolha de
 * transportadora e para a lista de clientes fora da malha.
 */
export type ResultadoDaCobertura = {
  atende: boolean | null;
  unidade: string | null;
  quando: string;
};

type RTECoberturaClienteProps = {
  cep: string;
  cnpj?: string;
  atende: "" | "sim" | "nao";
  unidade: string;
  consultadoEm: string;
  onResultado: (resultado: ResultadoDaCobertura) => void;
};

const cepValido = (cep: string) => cep.replace(/\D/g, "").length === 8;

const etiquetas = {
  sim: {
    texto: "Atende",
    cor: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  },
  nao: {
    texto: "Fora da malha",
    cor: "bg-red-500/15 text-red-600 border-red-500/30",
  },
  vazio: { texto: "Nao conferido", cor: "bg-muted text-muted-foreground" },
} as const;

function etiquetaDaCobertura(atende: "" | "sim" | "nao") {
  if (atende === "sim") return etiquetas.sim;
  if (atende === "nao") return etiquetas.nao;
  return etiquetas.vazio;
}

const dataCurta = (iso: string) => {
  const data = new Date(iso);
  return Number.isNaN(data.getTime())
    ? ""
    : data.toLocaleDateString("pt-BR");
};

export function RTECoberturaCliente({
  cep,
  cnpj,
  atende,
  unidade,
  consultadoEm,
  onResultado,
}: RTECoberturaClienteProps) {
  const rte = useRodonavesTracking();
  const resultado = rte.coverageResult;

  useEffect(() => {
    if (!resultado) return;
    onResultado({
      atende: resultado.covered,
      unidade:
        resultado.unitCode || resultado.unitName
          ? [resultado.unitCode, resultado.unitName].filter(Boolean).join(" — ")
          : null,
      quando: new Date().toISOString(),
    });
  }, [resultado, onResultado]);

  const consultar = () => {
    if (!cepValido(cep)) return;
    rte.checkCoverage({ cep: cep.replace(/\D/g, ""), cnpj });
  };

  const etiqueta = etiquetaDaCobertura(atende);

  return (
    <div className="grid gap-2" role="group" aria-labelledby="rte-cobertura-rotulo">
      <span id="rte-cobertura-rotulo" className="text-sm font-medium leading-none">Cobertura Rodonaves</span>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className={etiqueta.cor} data-testid="badge-cobertura-rte">
          {etiqueta.texto}
        </Badge>
        {unidade && (
          <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            {unidade}
          </span>
        )}
        {consultadoEm && (
          <span className="text-xs text-muted-foreground">
            conferido em {dataCurta(consultadoEm)}
          </span>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-2"
          disabled={!cepValido(cep) || rte.isLoadingCoverage}
          onClick={consultar}
        >
          {rte.isLoadingCoverage && <Loader2 className="w-3 h-3 animate-spin" />}
          Conferir malha
        </Button>
      </div>
      {!cepValido(cep) && (
        <p className="text-xs text-muted-foreground">
          Informe o CEP (8 digitos) para conferir.
        </p>
      )}
    </div>
  );
}
