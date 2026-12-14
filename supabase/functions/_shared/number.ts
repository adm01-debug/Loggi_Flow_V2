// Parses a string/number into a number, tolerating BR ("1.250,00") and US
// ("1,250.00") formats. Heuristic: the right-most separator is the decimal one,
// except when the whole string is a BR thousands grouping ("1.250"): there the
// dot is a thousands separator and reading it as decimal divides the price by 1000.
// Mesma regra de src/lib/formatters.ts (AGRUPAMENTO_MILHAR_BR) — o front ja tinha
// o conserto, a edge ficou para tras.
const AGRUPAMENTO_MILHAR_BR = /^-?\d{1,3}(?:\.\d{3})+$/;

export function parseLocaleNumber(input: unknown): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") return Number.isFinite(input) ? input : null;
  let s = String(input)
    .trim()
    .replace(/[^\d.,-]/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    s =
      lastComma > lastDot
        ? s.replace(/\./g, "").replace(",", ".") // BR: dot=thousands, comma=decimal
        : s.replace(/,/g, ""); // US: comma=thousands, dot=decimal
  } else if (lastComma > -1) {
    s = s.replace(/\./g, "").replace(",", "."); // only comma => decimal separator
  } else if (AGRUPAMENTO_MILHAR_BR.test(s)) {
    s = s.replace(/\./g, ""); // "1.250" / "1.250.000" => milhar BR
  } // ponto decimal ou nenhum separador => segue como esta
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}
