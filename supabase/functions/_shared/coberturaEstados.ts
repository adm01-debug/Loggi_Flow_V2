/**
 * Etapa 093 — estados atendidos e bloqueio da cotacao fora da malha.
 *
 * A malha da Rodonaves (`malha_cep`, etapa 091) e uma lista de faixas de CEP,
 * nao de UFs. Aqui as faixas viram UF pelo prefixo do CEP (tabela dos Correios)
 * para responder duas perguntas do comercial:
 *   * quais UFs a transportadora atende;
 *   * devo oferecer cotacao da RTE para este destino?
 */

export const DIAS_DE_REVISAO_DA_MALHA = 30;

/** Faixas de CEP por UF (prefixo de 2 digitos, inclusivo). */
const FAIXAS_UF: { uf: string; de: number; ate: number }[] = [
  { uf: "SP", de: 1, ate: 19 },
  { uf: "RJ", de: 20, ate: 28 },
  { uf: "ES", de: 29, ate: 29 },
  { uf: "MG", de: 30, ate: 39 },
  { uf: "BA", de: 40, ate: 48 },
  { uf: "SE", de: 49, ate: 49 },
  { uf: "PE", de: 50, ate: 56 },
  { uf: "AL", de: 57, ate: 57 },
  { uf: "PB", de: 58, ate: 58 },
  { uf: "RN", de: 59, ate: 59 },
  { uf: "CE", de: 60, ate: 63 },
  { uf: "PI", de: 64, ate: 64 },
  { uf: "MA", de: 65, ate: 65 },
  { uf: "PA", de: 66, ate: 68 },
  { uf: "AM", de: 69, ate: 69 },
  { uf: "RR", de: 69, ate: 69 },
  { uf: "AC", de: 69, ate: 69 },
  { uf: "AP", de: 68, ate: 68 },
  { uf: "DF", de: 70, ate: 72 },
  { uf: "GO", de: 72, ate: 76 },
  { uf: "TO", de: 77, ate: 77 },
  { uf: "MT", de: 78, ate: 78 },
  { uf: "RO", de: 76, ate: 76 },
  { uf: "MS", de: 79, ate: 79 },
  { uf: "PR", de: 80, ate: 87 },
  { uf: "SC", de: 88, ate: 89 },
  { uf: "RS", de: 90, ate: 99 },
];

const digitos = (valor: string) => String(valor ?? "").replace(/\D/g, "");

/** UF de um CEP de 8 digitos; `null` quando o CEP nao e valido. */
export function ufDoCep(cep: string): string | null {
  const limpo = digitos(cep);
  if (limpo.length !== 8) return null;
  const prefixo = Number(limpo.slice(0, 2));
  // `DF` divide a faixa 70–72 com `GO`: o intervalo mais estreito vence.
  const candidatas = FAIXAS_UF.filter(
    (faixa) => prefixo >= faixa.de && prefixo <= faixa.ate,
  ).sort((a, b) => a.ate - a.de - (b.ate - b.de));
  return candidatas[0]?.uf ?? null;
}

export interface FaixaDaMalha {
  atendido: boolean;
  cep_inicial: string;
  consultado_em?: string | null;
}

export interface ResumoDaMalha {
  /** UFs com pelo menos uma faixa atendida. */
  atendidas: string[];
  /** UFs presentes na malha mas sem nenhuma faixa atendida. */
  naoAtendidas: string[];
  faixas: number;
  faixasVencidas: number;
  precisaRevisao: boolean;
}

const diasDesde = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return null;
  return Math.floor((Date.now() - data.getTime()) / 86_400_000);
};

/**
 * Resumo da malha por UF e vencimento das consultas (etapa 093, item 3: a
 * malha muda, entao o que foi conferido ha mais de 30 dias pede revisao).
 */
export function resumoDaMalha(
  faixas: FaixaDaMalha[],
  hoje: Date = new Date(),
): ResumoDaMalha {
  const atendidas = new Set<string>();
  const naoAtendidas = new Set<string>();
  let vencidas = 0;

  for (const faixa of faixas) {
    const uf = ufDoCep(faixa.cep_inicial);
    if (!uf) continue;
    if (faixa.atendido) atendidas.add(uf);
    else naoAtendidas.add(uf);

    const consultado = faixa.consultado_em
      ? new Date(faixa.consultado_em)
      : null;
    if (!consultado || Number.isNaN(consultado.getTime())) {
      vencidas += 1;
      continue;
    }
    const dias = Math.floor(
      (hoje.getTime() - consultado.getTime()) / 86_400_000,
    );
    if (dias > DIAS_DE_REVISAO_DA_MALHA) vencidas += 1;
  }

  for (const uf of atendidas) naoAtendidas.delete(uf);

  return {
    atendidas: [...atendidas].sort(),
    naoAtendidas: [...naoAtendidas].sort(),
    faixas: faixas.length,
    faixasVencidas: vencidas,
    precisaRevisao: vencidas > 0,
  };
}

/**
 * Motivo para nao oferecer a cotacao da RTE, ou `null` quando pode cotar.
 * `covered === null` (API nao respondeu) nao bloqueia: sem resposta, bloquear
 * tiraria a transportadora do comercial por falha tecnica.
 */
export function bloqueioDaCotacao(
  cobertura: { covered: boolean | null } | null | undefined,
  cepDestino: string,
): string | null {
  if (!cobertura || cobertura.covered !== false) return null;
  const uf = ufDoCep(cepDestino);
  const onde = uf ? ` (${uf})` : "";
  return `A Rodonaves nao atende o CEP ${digitos(cepDestino)}${onde} — cotar com outra transportadora.`;
}
