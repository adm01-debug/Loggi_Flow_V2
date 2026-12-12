/**
 * Etapa 195: quanto do ciclo esta automatizado em cada transportadora.
 *
 * Mede o que o banco realmente guarda por envio: protocolo, chave da NF-e,
 * comprovante e frete cobrado. Percentual e sempre sobre a base de envios da
 * transportadora; base vazia devolve `null` em vez de 0 — 0% sem envio nenhum
 * sugeriria falha que nao existe.
 */

export type IndicadorCobertura =
  | "protocolo"
  | "chaveNfe"
  | "comprovante"
  | "frete";

export const INDICADORES: IndicadorCobertura[] = [
  "protocolo",
  "chaveNfe",
  "comprovante",
  "frete",
];

/** Meta por indicador, em %. Frete cobrado exige 100% porque e dinheiro. */
export const METAS_COBERTURA: Record<IndicadorCobertura, number> = {
  protocolo: 95,
  chaveNfe: 90,
  comprovante: 95,
  frete: 100,
};

export const ROTULO_COBERTURA: Record<IndicadorCobertura, string> = {
  protocolo: "Com protocolo",
  chaveNfe: "Com chave NF-e",
  comprovante: "Com comprovante",
  frete: "Com frete cobrado",
};

export interface EnvioParaCobertura {
  transportadora: string;
  protocolo: string | null;
  chaveNfe: string | null;
  comprovanteUrl: string | null;
  valorFrete: number | null;
}

export interface LinhaCobertura {
  transportadora: string;
  total: number;
  percentuais: Record<IndicadorCobertura, number | null>;
}

export interface ResumoCobertura {
  total: number;
  percentuais: Record<IndicadorCobertura, number | null>;
  linhas: LinhaCobertura[];
}

const texto = (valor: string | null): boolean =>
  typeof valor === "string" && valor.trim() !== "";

const dinheiro = (valor: number | null): boolean =>
  typeof valor === "number" && Number.isFinite(valor) && valor > 0;

export function envioCoberto(
  envio: EnvioParaCobertura,
  indicador: IndicadorCobertura,
): boolean {
  switch (indicador) {
    case "protocolo":
      return texto(envio.protocolo);
    case "chaveNfe":
      return texto(envio.chaveNfe);
    case "comprovante":
      return texto(envio.comprovanteUrl);
    case "frete":
      return dinheiro(envio.valorFrete);
  }
}

export function percentual(com: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((com / total) * 100);
}

export function abaixoDaMeta(
  valor: number | null,
  indicador: IndicadorCobertura,
): boolean {
  if (valor === null) return false;
  return valor < METAS_COBERTURA[indicador];
}

export function agregaCobertura(envios: EnvioParaCobertura[]): ResumoCobertura {
  const porTransportadora = new Map<string, EnvioParaCobertura[]>();
  for (const envio of envios) {
    const atual = porTransportadora.get(envio.transportadora) ?? [];
    atual.push(envio);
    porTransportadora.set(envio.transportadora, atual);
  }

  const linhas: LinhaCobertura[] = [...porTransportadora.entries()]
    .map(([transportadora, lista]) => {
      const percentuais = {} as Record<IndicadorCobertura, number | null>;
      for (const indicador of INDICADORES) {
        const com = lista.filter((envio) => envioCoberto(envio, indicador)).length;
        percentuais[indicador] = percentual(com, lista.length);
      }
      return { transportadora, total: lista.length, percentuais };
    })
    .sort((a, b) => b.total - a.total || a.transportadora.localeCompare(b.transportadora));

  const percentuais = {} as Record<IndicadorCobertura, number | null>;
  for (const indicador of INDICADORES) {
    const com = envios.filter((envio) => envioCoberto(envio, indicador)).length;
    percentuais[indicador] = percentual(com, envios.length);
  }

  return { total: envios.length, percentuais, linhas };
}
