import { format, formatDistanceToNow, parseISO, isValid } from "date-fns";
import { ptBR } from "date-fns/locale";

type DateInput = string | Date | null | undefined;
type NumberInput = number | null | undefined;
type StringInput = string | null | undefined;

// ===== DATE FORMATTERS =====

/**
 * Dia de hoje no formato AAAA-MM-DD no fuso pedido (padrao: Brasilia).
 * `toISOString()` usa UTC: das 21h a meia-noite em Brasilia ele ja devolve o
 * dia seguinte, entao nomes de arquivo e limites por data sairiam errados.
 */
export function todayISO(
  timeZone: string = "America/Sao_Paulo",
  now: Date = new Date(),
): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === tipo)?.value ?? "";
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}

export function formatDate(
  date: DateInput,
  pattern: string = "dd/MM/yyyy",
): string {
  if (!date) return "-";
  const parsed = typeof date === "string" ? parseISO(date) : date;
  if (!isValid(parsed)) return "-";
  return format(parsed, pattern, { locale: ptBR });
}

export function formatDateTime(date: DateInput): string {
  return formatDate(date, "dd/MM/yyyy HH:mm");
}

export function formatRelativeTime(date: DateInput): string {
  if (!date) return "-";
  const parsed = typeof date === "string" ? parseISO(date) : date;
  if (!isValid(parsed)) return "-";
  return formatDistanceToNow(parsed, { addSuffix: true, locale: ptBR });
}

// ===== NUMBER FORMATTERS =====

/** Simbolo da moeda para composicao em textos com sufixo (ex.: `R$ 1,50/km`). */
export const SIMBOLO_MOEDA = "R$";

export function formatCurrency(value: NumberInput): string {
  // NaN e Infinity precisam do mesmo traco do vazio: uma divisao por zero em
  // qualquer KPI fazia o card mostrar "R$ NaN" para o usuario.
  if (value === null || value === undefined || !Number.isFinite(value))
    return "-";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

/**
 * Dinheiro dentro de um texto corrido (PDF, mensagem de WhatsApp, tooltip).
 * `formatCurrency` poe espaco depois do simbolo e usa NBSP; texto que ja tem
 * "R$" escrito continua igual e so o numero e formatado aqui.
 */
export function formatMoneyAmount(
  value: NumberInput,
  decimals: number = 2,
): string {
  if (value === null || value === undefined || !Number.isFinite(value))
    return "-";
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatNumber(value: NumberInput, decimals: number = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value))
    return "-";
  // Valor que arredonda para zero sai como zero sem sinal: o Intl devolvia
  // "-0" para -0,4 com zero casas, e "-0" num indicador so confunde.
  const fator = 10 ** decimals;
  const arredondado = Math.round(value * fator) / fator;
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(arredondado === 0 ? 0 : value);
}

export function formatPercent(value: NumberInput): string {
  if (value === null || value === undefined || !Number.isFinite(value))
    return "-";
  return `${formatNumber(value, 1)}%`;
}

// ===== NUMBER PARSING =====

// Parses a string/number into a number, tolerating BR ("1.250,00") and US
// ("1,250.00") formats. Heuristic: the right-most separator is the decimal one.
//
// So com ponto o texto e ambiguo, e aqui ele vale dinheiro: `valor` da
// importacao de conciliacao (src/lib/conciliacaoImport.ts) e preco de frete
// (src/components/transportadoras/NormalizationMapping.tsx). O codigo antigo
// deixava a string intacta, entao "1.250" virava 1,25 e "1.250.000" virava
// 1,25 — erro de 1000x (e de 1.000.000x) silencioso, contra o que este proprio
// comentario prometia. A regra agora e a do agrupamento estrito: so e milhar o
// texto em que cada grupo depois de um ponto tem exatamente 3 digitos e o
// primeiro tem 1 a 3 (`1.250`, `12.500`, `1.250.000`). Fora disso o ponto e
// decimal (`1.25`, `1.2500`, `0.35`).
// Ambiguidade que sobra, assumida de proposito: um arquivo em formato US com
// exatamente 3 casas decimais e no maximo 3 digitos inteiros ("0.500") e lido
// como 500. E raro em coluna de dinheiro (preco tem 2 casas) e o erro oposto
// atingia qualquer valor com milhar, que num sistema brasileiro e o caso comum.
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

// ===== DOCUMENT FORMATTERS =====

export function formatCNPJ(value: StringInput): string {
  if (!value) return "-";
  const n = value.replace(/\D/g, "");
  if (n.length !== 14) return value;
  return n.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
}

export function formatCPF(value: StringInput): string {
  if (!value) return "-";
  const n = value.replace(/\D/g, "");
  if (n.length !== 11) return value;
  return n.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

export function formatPhone(value: StringInput): string {
  if (!value) return "-";
  const n = value.replace(/\D/g, "");
  if (n.length === 11) return n.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  if (n.length === 10) return n.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  return value;
}

export function formatCEP(value: StringInput): string {
  if (!value) return "-";
  const n = value.replace(/\D/g, "");
  if (n.length !== 8) return value;
  return n.replace(/(\d{5})(\d{3})/, "$1-$2");
}

// ===== INPUT MASKS (progressivos, enquanto o usuario digita) =====
// Diferente dos formatadores de exibicao acima (que so formatam valor
// completo e devolvem o cru se faltar digito), estas mascaras pontuam a cada
// tecla e descartam o excedente. Fonte unica: validations.ts nao duplica mais.

export function maskCNPJ(value: string): string {
  const numbers = value.replace(/\D/g, "");
  if (numbers.length <= 2) return numbers;
  if (numbers.length <= 5) return `${numbers.slice(0, 2)}.${numbers.slice(2)}`;
  if (numbers.length <= 8)
    return `${numbers.slice(0, 2)}.${numbers.slice(2, 5)}.${numbers.slice(5)}`;
  if (numbers.length <= 12)
    return `${numbers.slice(0, 2)}.${numbers.slice(2, 5)}.${numbers.slice(5, 8)}/${numbers.slice(8)}`;
  return `${numbers.slice(0, 2)}.${numbers.slice(2, 5)}.${numbers.slice(5, 8)}/${numbers.slice(8, 12)}-${numbers.slice(12, 14)}`;
}

export function maskCPF(value: string): string {
  const numbers = value.replace(/\D/g, "");
  if (numbers.length <= 3) return numbers;
  if (numbers.length <= 6) return `${numbers.slice(0, 3)}.${numbers.slice(3)}`;
  if (numbers.length <= 9)
    return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6)}`;
  return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6, 9)}-${numbers.slice(9, 11)}`;
}

export function maskCPFCNPJ(value: string): string {
  const numbers = value.replace(/\D/g, "");
  if (numbers.length <= 11) return maskCPF(numbers);
  return maskCNPJ(numbers);
}

export function maskPhone(value: string): string {
  const numbers = value.replace(/\D/g, "");
  if (numbers.length <= 2) return numbers.length > 0 ? `(${numbers}` : "";
  if (numbers.length <= 6)
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`;
  if (numbers.length <= 10)
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 6)}-${numbers.slice(6)}`;
  return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7, 11)}`;
}

export function maskCEP(value: string): string {
  const numbers = value.replace(/\D/g, "");
  if (numbers.length <= 5) return numbers;
  return `${numbers.slice(0, 5)}-${numbers.slice(5, 8)}`;
}

/**
 * Numero ja formatado em pt-BR com ate `maximo` casas (minimo 2), para
 * indicadores como custo por km que precisam de uma terceira casa.
 */
export function formatDecimalNumber(value: NumberInput, maximo: number = 3): string {
  if (value === null || value === undefined || !Number.isFinite(value))
    return "-";
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: maximo,
  }).format(value);
}

// ===== TEXT FORMATTERS =====

export function truncate(text: StringInput, maxLength: number = 50): string {
  if (!text) return "-";
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}

export function capitalize(text: StringInput): string {
  if (!text) return "-";
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

// ===== FILE SIZE =====

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(k)),
    sizes.length - 1,
  );
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// ===== DURATION =====

export function formatDuration(minutes: number): string {
  // Sem esta guarda, `NaN < 60` e false e o NaN caia no ramo de HORAS: a saida
  // era "NaNh", mentindo tambem a unidade. E o minuto fracionario saia com
  // ponto decimal ("1h 30.5min"), fora do pt-BR; agora arredonda.
  if (!Number.isFinite(minutes)) return "-";
  const total = Math.round(minutes);
  if (total < 60) return `${total}min`;
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
}

export function formatHours(hours: number): string {
  // Mesmo motivo de formatDuration: `NaN < 24` e false e a saida era "NaNd".
  if (!Number.isFinite(hours)) return "-";
  if (hours < 24) return `${formatNumber(hours, 1)}h`;
  const days = Math.floor(hours / 24);
  const h = hours % 24;
  return h > 0 ? `${days}d ${formatNumber(h, 0)}h` : `${days}d`;
}
