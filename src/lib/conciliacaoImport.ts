import { parseLocaleNumber } from "@/lib/formatters";
import { assertSpreadsheetFile } from "@/lib/fileSignature";

export interface ConciliacaoImportItem {
  conciliacao_id: string;
  linha_arquivo: number;
  referencia_externa: string;
  descricao: string;
  data_documento: string | null;
  valor: number;
  transportadora_nome: string;
  dados_originais: Record<string, unknown>;
  status: "pendente";
}

// Reads the first sheet of a spreadsheet file into row objects. Dates are kept
// as Date objects (cellDates) so they can be normalized downstream.
export async function readSheetRows(file: File): Promise<Record<string, unknown>[]> {
  // E168: a extensão .xlsx não prova nada — um PDF ou .docx renomeado abria o
  // leitor e virava lixo na conciliação. Igual ao que o excelImporter já faz.
  await assertSpreadsheetFile(file);
  const XLSX = await import("xlsx");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const workbook = XLSX.read(e.target?.result, {
          type: "binary",
          cellDates: true,
        });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        resolve(XLSX.utils.sheet_to_json(sheet));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsBinaryString(file);
  });
}

// Serial do Excel (dias desde 1900-01-01, com o bug do bissexto de 1900)
// convertido sem carregar a biblioteca de planilhas no bundle inicial.
function excelSerialToDate(serial: number): Date | null {
  if (!Number.isFinite(serial) || serial < 0 || serial > 2958465) return null;
  const days = Math.floor(serial);
  const adjusted = days < 61 ? days + 1 : days;
  return new Date(Date.UTC(1899, 11, 30) + adjusted * 86400000);
}

// Converts a spreadsheet date cell (Date object, string, or Excel serial) to an
// ISO date string (yyyy-MM-dd), or null when it can't be interpreted safely.
export function toISODate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  let date: Date;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === "number") {
    const serial = excelSerialToDate(value);
    if (!serial) return null;
    date = serial;
  } else {
    const s = String(value).trim();
    const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    date = br
      ? new Date(Date.UTC(Number(br[3]), Number(br[2]) - 1, Number(br[1])))
      : new Date(s);
  }
  return Number.isNaN(date.getTime()) ? null : date.toISOString().split("T")[0];
}

/** Linha cujo valor nao foi reconhecido como numero. */
export interface LinhaValorIlegivel {
  linha_arquivo: number;
  valor_bruto: string;
}

export interface ResultadoImportacao {
  itens: ConciliacaoImportItem[];
  valoresIlegiveis: LinhaValorIlegivel[];
}

// Maps raw spreadsheet rows into reconciliation items, parsing localized money
// values and dates defensively. Header lookups are case-flexible aliases.
//
// Valor ilegivel (item 67 da auditoria de 2026-11-28): a linha CONTINUA sendo
// importada, com valor 0, para nao desaparecer da tela — mas sai tambem em
// `valoresIlegiveis`, para a tela dizer QUAIS linhas nao foram lidas. Antes o
// `?? 0` era calado: uma fatura de R$ 5.000 com valor em formato estranho
// entrava como R$ 0,00, virava divergencia falsa na conciliacao e ninguem
// ficava sabendo que o numero nem tinha sido lido.
export function parseImportRows(
  rows: Record<string, unknown>[],
  conciliacaoId: string,
): ResultadoImportacao {
  const valoresIlegiveis: LinhaValorIlegivel[] = [];
  const itens = rows.map((row, idx): ConciliacaoImportItem => {
    const referencia = String(
      row["numero"] || row["referencia"] || row["documento"] || row["id"] || "",
    );
    const descricao = String(
      row["descricao"] || row["observacao"] || row["historico"] || "",
    );
    const valorRaw =
      row["valor"] || row["valor_frete"] || row["total"] || row["amount"] || 0;
    const dataDoc = row["data"] || row["data_documento"] || row["date"] || null;
    const transportadora = String(
      row["transportadora"] || row["fornecedor"] || row["carrier"] || "",
    );

    const linha = idx + 2;
    const valor = parseLocaleNumber(valorRaw);
    if (valor === null) {
      valoresIlegiveis.push({
        linha_arquivo: linha,
        valor_bruto: String(valorRaw),
      });
    }

    return {
      conciliacao_id: conciliacaoId,
      linha_arquivo: linha,
      referencia_externa: referencia,
      descricao,
      data_documento: toISODate(dataDoc),
      valor: valor ?? 0,
      transportadora_nome: transportadora,
      dados_originais: row as unknown as Record<string, never>,
      status: "pendente",
    };
  });

  return { itens, valoresIlegiveis };
}
