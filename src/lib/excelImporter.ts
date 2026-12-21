import { z } from "zod";
import { ImportResult } from "./csvImporter";
import { assertSpreadsheetFile } from "./fileSignature";

export async function importExcel<T>(
  file: File,
  schema: z.ZodSchema<T>,
  sheetName?: string,
): Promise<ImportResult<T>> {
  await assertSpreadsheetFile(file);
  const XLSX = await import("xlsx");

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = sheetName
          ? workbook.Sheets[sheetName]
          : workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(sheet);

        const success: T[] = [];
        const successRows: number[] = [];
        const errors: { row: number; field: string; error: string }[] = [];

        jsonData.forEach((row: unknown, index: number) => {
          const rowNumber = index + 2;
          try {
            const validated = schema.parse(row);
            success.push(validated);
            successRows.push(rowNumber);
          } catch (error) {
            if (error instanceof z.ZodError) {
              error.issues.forEach((err) => {
                errors.push({
                  row: rowNumber,
                  field: err.path.join("."),
                  error: err.message,
                });
              });
            }
          }
        });

        resolve({ success, successRows, errors, total: jsonData.length });
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

export async function exportToExcel<T extends Record<string, unknown>>(
  data: T[],
  filename: string,
  sheetName = "Sheet1",
) {
  const XLSX = await import("xlsx");
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export async function getSheetNames(file: File): Promise<string[]> {
  await assertSpreadsheetFile(file);
  const XLSX = await import("xlsx");

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        resolve(workbook.SheetNames);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}
