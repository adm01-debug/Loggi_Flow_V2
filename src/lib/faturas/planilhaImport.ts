import { toISODate } from "@/lib/conciliacaoImport";
import { parseLocaleNumber } from "@/lib/formatters";

/**
 * Leitura de planilha (numero BR + cabecalho sem acento) que a conferencia de
 * faturas usa; separada para o arquivo de regras caber no limite de linhas.
 */

/** Aceita 1.234,56 / 1234.56 / "R$ 1.234,56" / number. */
export function paraNumero(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== "string") return null;
  const limpo = valor
    .replace(/[R$\s]/g, "")
    .replace(/\./g, (ponto, indice, original) =>
      original.indexOf(",", indice) > -1 ? "" : ponto,
    )
    .replace(",", ".");
  if (limpo === "") return null;
  const numeroConvertido = Number(limpo);
  return Number.isFinite(numeroConvertido) ? numeroConvertido : null;
}

/** Dinheiro: "1.500" é mil e quinhentos. Texto com letra continua ilegível. */
export function emReais(valor: unknown): number | null {
  if (typeof valor === "string" && !/^[R$\s\d.,-]+$/.test(valor)) return null;
  return parseLocaleNumber(valor);
}

/** Busca uma coluna pelo nome canônico, ignorando acento, caixa e pontuação. */
export const chaveDe = (
  linha: Record<string, unknown>,
  nomes: string[],
): unknown => {
  for (const [chave, valor] of Object.entries(linha)) {
    const normalizada = chave
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    if (nomes.includes(normalizada)) return valor;
  }
  return undefined;
};

/** Colunas que a planilha modelo entrega, na ordem em que o import espera. */
export const COLUNAS_PLANILHA_ITENS = [
  "CT-e",
  "Chave CT-e",
  "Chave NF-e",
  "Valor cobrado",
  "Valor cotado",
  "Peso cobrado (kg)",
] as const;

export interface LinhaPlanilhaItens {
  "CT-e": string;
  "Chave CT-e": string;
  "Chave NF-e": string;
  "Valor cobrado": number;
  "Valor cotado": number | "";
  "Peso cobrado (kg)": number | "";
}

/**
 * Modelo de importacao: uma linha por CT-e, com a chave da NF-e para a
 * conferencia achar o frete cotado sozinha.
 */
export const LINHAS_MODELO_ITENS: LinhaPlanilhaItens[] = [
  {
    "CT-e": "123456",
    "Chave CT-e": "35261212345678901234567890123456789012",
    "Chave NF-e": "35261298765432109876543210987654321098",
    "Valor cobrado": 187.45,
    "Valor cotado": 165.9,
    "Peso cobrado (kg)": 12.5,
  },
  {
    "CT-e": "123457",
    "Chave CT-e": "35261212345678901234567890123456789013",
    "Chave NF-e": "35261298765432109876543210987654321099",
    "Valor cobrado": 240.0,
    "Valor cotado": 240.0,
    "Peso cobrado (kg)": 30,
  },
];

const texto = (valor: unknown): string => {
  if (typeof valor === "string") return valor.trim();
  if (valor === null || valor === undefined) return "";
  return String(valor).trim();
};

export interface ItemImportado {
  numero_cte: string | null;
  chave_cte: string | null;
  chave_nfe: string | null;
  valor_cobrado: number;
  valor_cotado: number | null;
  peso_cobrado_kg: number | null;
}

export interface ResultadoImportacaoItens {
  itens: ItemImportado[];
  ignoradas: number;
  ilegiveis: number;
}

/**
 * Etapa 121: importa o relatorio de CT-es da transportadora. Linha sem
 * identificacao ou sem valor legivel nao entra — importar zero e pior que
 * avisar quantas linhas ficaram de fora.
 */
export function itensDaPlanilha(
  linhas: Record<string, unknown>[],
): ResultadoImportacaoItens {
  const itens: ItemImportado[] = [];
  let ignoradas = 0;
  let ilegiveis = 0;

  for (const linha of linhas) {
    const numeroCte = texto(
      chaveDe(linha, ["cte", "numerocte", "numerodocumento", "documento"]),
    );
    const chaveCte = texto(
      chaveDe(linha, ["chavecte", "chavedocte", "chaveacessocte"]),
    );
    const chaveNfe = texto(
      chaveDe(linha, ["nfe", "chavenfe", "chaveacessonfe", "notafiscal"]),
    );
    const valorBruto = chaveDe(linha, [
      "valor",
      "valorcobrado",
      "valorfrete",
      "total",
    ]);
    const valorCotadoBruto = chaveDe(linha, [
      "valrocotado",
      "valcotado",
      "valorcotado",
      "cotado",
    ]);
    const pesoBruto = chaveDe(linha, [
      "peso",
      "pesocobrado",
      "pesocobradokg",
      "pesokg",
    ]);

    if (!numeroCte && !chaveCte && !chaveNfe) {
      ignoradas += 1;
      continue;
    }

    const valor = emReais(valorBruto);
    if (valor === null) {
      ilegiveis += 1;
      continue;
    }

    itens.push({
      numero_cte: numeroCte || null,
      chave_cte: chaveCte || null,
      chave_nfe: chaveNfe || null,
      valor_cobrado: valor,
      valor_cotado: emReais(valorCotadoBruto),
      peso_cobrado_kg: paraNumero(pesoBruto),
    });
  }

  return { itens, ignoradas, ilegiveis };
}

/**
 * Data no formato da planilha (dd/MM/yyyy) para ISO, reaproveitando a leitura
 * que a conciliacao financeira ja usa — Excel manda serial, texto manda BR.
 */
export const vencimentoDaPlanilha = (valor: unknown): string | null =>
  toISODate(valor);

/** Modelo de planilha em .xls (HTML): abre no Excel sem depender de biblioteca. */
export function baixarModeloItens() {
  const celulas = (linha: Record<string, unknown>) =>
    COLUNAS_PLANILHA_ITENS.map(
      (coluna) => `<td>${linha[coluna] ?? ""}</td>`,
    ).join("");
  const cabecalho = COLUNAS_PLANILHA_ITENS.map((c) => `<th>${c}</th>`).join("");
  const linhas = LINHAS_MODELO_ITENS.map((linha) =>
    celulas(linha as unknown as Record<string, unknown>),
  ).join("");
  const html = `<table><tr>${cabecalho}</tr>${linhas}</table>`;
  const blob = new Blob([`\ufeff${html}`], {
    type: "application/vnd.ms-excel",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "modelo-ctes-fatura.xls";
  link.click();
  URL.revokeObjectURL(url);
}
