/**
 * Etapa 050 — cotação em lote.
 *
 * A tela de cotação só cotava um CEP por vez: 50 pedidos exigiam 50 cliques e
 * a aba travava entre uma chamada e outra. Aqui ficam a leitura do CSV, a
 * execução com concorrência limitada e a exportação do resultado.
 *
 * Módulo puro (sem React, sem rede): testado em `loteCotacao.test.ts`.
 */
import { parseLocaleNumber } from "@/lib/formatters";

export interface LinhaDoLote {
  /** Identificador livre do pedido (número da entrega, NF, referência). */
  referencia: string;
  cepDestino: string;
  peso: number;
  volumes: number;
  valorMercadoria: number;
  documentoDestinatario?: string;
}

export interface ResultadoDoLote {
  referencia: string;
  cepDestino: string;
  peso: number;
  frete: number | null;
  prazo: number | null;
  cubado: boolean;
  erro: string | null;
}

/** Colunas aceitas no cabeçalho (com e sem acento, maiúsculas ignoradas). */
const COLUNAS: Record<string, keyof LinhaDoLote> = {
  referencia: "referencia",
  pedido: "referencia",
  entrega: "referencia",
  nf: "referencia",
  cep_destino: "cepDestino",
  cepdestino: "cepDestino",
  cep: "cepDestino",
  peso: "peso",
  volumes: "volumes",
  valor_mercadoria: "valorMercadoria",
  valormercadoria: "valorMercadoria",
  valor: "valorMercadoria",
  documento_destinatario: "documentoDestinatario",
  documento: "documentoDestinatario",
  cnpj_destinatario: "documentoDestinatario",
};

function normalizaCabecalho(valor: string): string {
  return valor
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_]/g, "");
}

function separadorDaLinha(cabecalho: string): string {
  return cabecalho.includes(";") ? ";" : ",";
}

function numeroBr(valor: string | undefined): number {
  if (!valor) return NaN;
  const limpo = valor.trim().replace(/[^\d.,-]/g, "");
  if (!limpo) return NaN;
  const ultimaVirgula = limpo.lastIndexOf(",");
  const ultimoPonto = limpo.lastIndexOf(".");
  let normalizado = limpo;
  if (ultimaVirgula > -1 && ultimoPonto > -1) {
    normalizado =
      ultimaVirgula > ultimoPonto
        ? limpo.replace(/\./g, "").replace(",", ".")
        : limpo.replace(/,/g, "");
  } else if (ultimaVirgula > -1) {
    normalizado = limpo.replace(",", ".");
  }
  return Number.parseFloat(normalizado);
}

export interface LeituraDoLote {
  linhas: LinhaDoLote[];
  erros: string[];
}

/**
 * Lê o CSV — `cep_destino` e `peso` são obrigatórios, o resto é opcional.
 * Linha inválida não derruba o lote: entra em `erros` com o número da linha.
 */
export function parseLoteCsv(texto: string): LeituraDoLote {
  const linhas = texto
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter((linha) => linha.length > 0);
  const erros: string[] = [];
  if (linhas.length === 0) return { linhas: [], erros: ["CSV vazio."] };

  const separador = separadorDaLinha(linhas[0]);
  const cabecalho = linhas[0].split(separador).map(normalizaCabecalho);
  const indices = new Map<keyof LinhaDoLote, number>();
  cabecalho.forEach((coluna, indice) => {
    const campo = COLUNAS[coluna];
    if (campo && !indices.has(campo)) indices.set(campo, indice);
  });

  for (const obrigatoria of ["cepDestino", "peso"] as const) {
    if (!indices.has(obrigatoria)) {
      const rotulo = obrigatoria === "cepDestino" ? "cep_destino" : "peso";
      return {
        linhas: [],
        erros: [`Cabeçalho sem a coluna obrigatória "${rotulo}".`],
      };
    }
  }

  const resultado: LinhaDoLote[] = [];
  for (let i = 1; i < linhas.length; i += 1) {
    const linha = lerLinha(linhas[i].split(separador), indices, i + 1, erros);
    if (linha) resultado.push(linha);
  }
  return { linhas: resultado, erros };
}

/** Lê uma linha do CSV; devolve `null` e anota o erro quando inválida. */
function lerLinha(
  celulas: string[],
  indices: Map<keyof LinhaDoLote, number>,
  numeroDaLinha: number,
  erros: string[],
): LinhaDoLote | null {
  const valorDe = (campo: keyof LinhaDoLote) => {
    const indice = indices.get(campo);
    return indice === undefined ? undefined : celulas[indice]?.trim();
  };
  const cep = (valorDe("cepDestino") ?? "").replace(/\D/g, "");
  if (cep.length !== 8) {
    erros.push(`Linha ${numeroDaLinha}: CEP de destino inválido.`);
    return null;
  }
  const peso = numeroBr(valorDe("peso"));
  if (!Number.isFinite(peso) || peso <= 0) {
    erros.push(`Linha ${numeroDaLinha}: peso inválido.`);
    return null;
  }
  const volumes = numeroBr(valorDe("volumes"));
  // Dinheiro nao tem 3 casas: "1.500" aqui e mil e quinhentos (no peso, 1,5 kg).
  const valor = parseLocaleNumber(valorDe("valorMercadoria")) ?? 0;
  const documento = (valorDe("documentoDestinatario") ?? "").replace(/\D/g, "");
  return {
    referencia: valorDe("referencia") ?? `linha ${numeroDaLinha}`,
    cepDestino: cep,
    peso,
    volumes: Number.isFinite(volumes) && volumes > 0 ? Math.trunc(volumes) : 1,
    valorMercadoria: valor > 0 ? valor : 0,
    documentoDestinatario:
      documento.length === 11 || documento.length === 14
        ? documento
        : undefined,
  };
}

/**
 * Executa o lote com concorrência limitada. Cada item tem seu resultado: uma
 * falha não cancela o resto do lote.
 */
export async function executarLote<T, R>(
  itens: readonly T[],
  executar: (item: T, indice: number) => Promise<R>,
  opcoes: { concorrencia?: number; aoProgredir?: (feitos: number) => void } = {},
): Promise<Array<{ item: T; resultado?: R; erro?: string }>> {
  const concorrencia = Math.max(1, Math.trunc(opcoes.concorrencia ?? 3));
  const saida: Array<{ item: T; resultado?: R; erro?: string }> = new Array(
    itens.length,
  );
  let proximo = 0;
  let feitos = 0;

  const trabalhador = async () => {
    while (proximo < itens.length) {
      const indice = proximo;
      proximo += 1;
      try {
        saida[indice] = {
          item: itens[indice],
          resultado: await executar(itens[indice], indice),
        };
      } catch (erro) {
        saida[indice] = {
          item: itens[indice],
          erro: erro instanceof Error ? erro.message : String(erro),
        };
      }
      feitos += 1;
      opcoes.aoProgredir?.(feitos);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concorrencia, itens.length) }, trabalhador),
  );
  return saida;
}

const CABECALHO_EXPORTACAO = [
  "referencia",
  "cep_destino",
  "peso",
  "frete",
  "prazo",
  "cubado",
  "erro",
];

function celula(valor: unknown): string {
  const texto = valor === null || valor === undefined ? "" : String(valor);
  return /[";\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** CSV de resultado, com `;` para abrir direto no Excel em pt-BR. */
export function paraCsvLote(resultados: readonly ResultadoDoLote[]): string {
  const linhas = [CABECALHO_EXPORTACAO.join(";")];
  for (const linha of resultados) {
    linhas.push(
      [
        celula(linha.referencia),
        celula(linha.cepDestino),
        celula(linha.peso),
        celula(linha.frete),
        celula(linha.prazo),
        celula(linha.cubado ? "sim" : "nao"),
        celula(linha.erro),
      ].join(";"),
    );
  }
  return linhas.join("\n");
}
