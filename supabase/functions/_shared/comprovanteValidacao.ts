/**
 * Etapa 067: comparacao do recebedor extraido do comprovante com o recebedor
 * informado pela transportadora no evento de entrega.
 *
 * O OCR desta base ainda nao extrai texto (`ocr-receipt-processor` devolve
 * `implemented: false` de proposito, para nao fabricar dado); por isso a regra
 * aqui e pura e recebe o que foi extraido quando existir. Sem extracao o
 * resultado e `sem_extracao`, nunca `confere`.
 */

export type SituacaoValidacao = "confere" | "divergente" | "sem_extracao";

export interface ResultadoValidacao {
  situacao: SituacaoValidacao;
  /** Motivos legiveis, so preenchidos quando ha divergencia. */
  motivos: string[];
}

/** Minusculas, sem acento e com espacos colapsados. */
export function normalizarNome(nome: string | null | undefined): string {
  if (!nome) return "";
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokensDoNome(nome: string | null | undefined): string[] {
  return normalizarNome(nome)
    .split(" ")
    .filter((token) => token.length > 1);
}

/**
 * Compara nomes tolerando abreviacoes: o esperado conta como presente quando
 * todos os seus tokens aparecem no extraido (na ordem em que aparecem).
 */
export function compararRecebedor(
  extraido: string | null | undefined,
  esperado: string | null | undefined,
): ResultadoValidacao {
  const tokensExtraido = tokensDoNome(extraido);
  const tokensEsperado = tokensDoNome(esperado);

  if (tokensExtraido.length === 0 || tokensEsperado.length === 0) {
    return { situacao: "sem_extracao", motivos: [] };
  }

  const faltando = tokensEsperado.filter(
    (token) => !tokensExtraido.includes(token),
  );

  if (faltando.length === 0) return { situacao: "confere", motivos: [] };

  return {
    situacao: "divergente",
    motivos: [`nome ausente no comprovante: ${faltando.join(", ")}`],
  };
}

/** Texto curto para a auditoria e para a tela. */
export function descricaoDaValidacao(resultado: ResultadoValidacao): string {
  if (resultado.situacao === "confere") return "Recebedor do comprovante confere";
  if (resultado.situacao === "sem_extracao") {
    return "Sem extracao de OCR para comparar o recebedor";
  }
  return `Divergencia de recebedor — ${resultado.motivos.join("; ")}`;
}
