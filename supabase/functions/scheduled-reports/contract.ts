/**
 * Contrato v1 do `scheduled-reports`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceita hoje. O corpo muda por
 * acao, entao o schema e uma uniao discriminada por `action`: cada ramo declara
 * so os campos que aquela acao LE (`index.ts`), e nada mais.
 *
 * O que cada ramo mede, e por que:
 *   - `action` sem `.trim()`: `isAllowedAction` (`fields.ts:52`) compara o valor
 *     CRU com a allowlist, entao `" delete "` nunca foi aceito — aparar aqui
 *     passaria a aceitar um valor que o `switch` do handler nao reconhece.
 *   - `reportId` (update/delete): `requireString(body, "reportId", { maxLength: 64 })`.
 *     O teto de 64 e medido no texto JA APARADO, porque `requireString`
 *     (`_shared/validate.ts:27,34`) faz `val.trim()` antes de comparar; por isso
 *     `.trim().min(1).max(64)`, que tambem ja recusa "   " sem um refine extra.
 *   - `reportData` obrigatorio em create/update/generate: sem ele o handler
 *     chama `asRecord(undefined)` e cai no 422 do primeiro campo obrigatorio
 *     (`name`/`report_type`) ou no "reportData has no updatable field". Muda o
 *     `path` do erro, nao o conjunto recusado.
 *   - `list` e `run_due` nao leem nenhum outro campo: so `action`.
 *
 * Tetos que o handler NAO tinha nao foram inventados: `name` no update passa por
 * `optionalString` (`fields.ts:82`), que so confere o tipo — por isso aqui e
 * `z.string()` sem `.max()`, enquanto no create o mesmo campo vem de
 * `requireString(..., { maxLength: 120 })` e tem o teto.
 *
 * `.passthrough()` em todos os ramos: `buildReportFields` descarta campo fora da
 * allowlist e o handler ignora chave extra no topo, logo recusa-la agora
 * quebraria quem ja manda campo a mais (a tela manda o form inteiro no update).
 *
 * Regras de SEMANTICA seguem no handler, de proposito, porque o schema as
 * faria mais ESTRITAS do que a producao hoje:
 *   - `filters` nao vazio (`defeitoDeFiltro`, `index.ts:634`), que vale tambem
 *     no envio (`run_due`), onde nao ha corpo para validar;
 *   - "reportData has no updatable field" no update, que depende de QUAIS
 *     chaves sobraram depois da allowlist.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import {
  ALLOWED_ACTIONS,
  FREQUENCIES,
  REPORT_TYPES,
  TIME_OF_DAY_PATTERN,
} from "./fields.ts";

/** Mensagem de `requireString` para campo obrigatorio, palavra por palavra. */
const TEXTO_OBRIGATORIO = (campo: string) =>
  `${campo} is required and must be a non-empty string`;

/** Unica fonte do teto do id (o handler media o texto aparado). */
export const MAX_REPORT_ID = 64;
/**
 * `reportData` ausente ou nao-objeto: antes do schema o handler seguia com
 * `asRecord(undefined)` = `{}` e acusava o primeiro campo obrigatorio. Medido
 * sem esta mensagem, o Zod dizia so "Required", que nao cita o campo.
 */
const DADOS_DO_RELATORIO = {
  required_error: "reportData is required and must be an object",
  invalid_type_error: "reportData is required and must be an object",
} as const;

/** Teto de `name` no create — o update nunca teve teto. */
export const MAX_REPORT_NAME = 120;

/**
 * Mensagens iguais as de `requireString` (`_shared/validate.ts:19-37`): o toast
 * da tela mostra `message` do envelope (`useScheduledReports.tsx:159`), e medido
 * antes do schema o dono via "reportId is required and must be a non-empty
 * string"/"reportId must be at most 64 characters" — nao um texto generico.
 */
const idDoRelatorio = z
  .string({
    required_error: TEXTO_OBRIGATORIO("reportId"),
    invalid_type_error: TEXTO_OBRIGATORIO("reportId"),
  })
  .trim()
  .min(1, TEXTO_OBRIGATORIO("reportId"))
  .max(MAX_REPORT_ID, `reportId must be at most ${MAX_REPORT_ID} characters`);

/**
 * Enum como o handler ja aceitava: `requireEnum`/`optionalString` aparam o texto
 * ANTES de comparar com a lista, entao `" daily "` chegava como `"daily"` e era
 * aceito. Aqui quem apara e o `superRefine`, que compara `valor.trim()` com a
 * lista: mede o mesmo texto de antes, e `z.enum` seco passaria a recusar o valor
 * com espaco em volta.
 *
 * `superRefine` em vez de `.trim().refine(...)`: a uniao com `z.literal("")` do
 * update devolvia `invalid_union` com `message: "Invalid input"` quando o valor
 * nao era texto — medido. Com um schema so, a mensagem e sempre a do campo.
 *
 * `aceitaVazio` e o que separa `requireEnum` (create) de `optionalString`
 * (update, onde `""` e lido como "campo nao enviado") — inclusive na mensagem de
 * tipo, que era diferente nos dois helpers.
 */
const enumAparado = (
  valores: readonly string[],
  campo: string,
  aceitaVazio = false,
) => {
  const mensagemDeTipo = aceitaVazio
    ? `${campo} must be a string`
    : TEXTO_OBRIGATORIO(campo);
  return z
    .string({
      required_error: mensagemDeTipo,
      invalid_type_error: mensagemDeTipo,
    })
    .superRefine((valor, ctx) => {
      if (aceitaVazio && valor === "") return;
      if (!valores.includes(valor.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${campo} must be one of: ${valores.join(", ")}`,
        });
      }
    });
};

/**
 * Numero como `requireNumber` (`_shared/validate.ts:46-77`) ja aceitava: numero
 * ou texto numerico nao vazio (o <select> da tela manda `day_of_week` como
 * texto). Booleano, array e objeto seguem recusados, porque aquele helper
 * confere o tipo ANTES de converter — `Number([3])` nunca chegou a rodar.
 *
 * `superRefine` com `return` apos o primeiro problema: `.refine` encadeado nao
 * aborta e um `day_of_week: "abc"` sairia com dois objetos no mesmo `path`.
 */
function numeroDoHandler(campo: string, min: number, max: number) {
  return z
    .union([z.number(), z.string()], {
      // Sem isto, `day_of_week: true` saia `invalid_union` com "Invalid input":
      // a mensagem do campo some. Nao vaza para os ramos — medido.
      errorMap: () => ({
        message: `${campo} is required and must be a number`,
      }),
    })
    .superRefine((valor, ctx) => {
      const n =
        typeof valor === "number"
          ? valor
          : valor.trim() !== ""
            ? Number(valor)
            : Number.NaN;
      if (!Number.isFinite(n)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${campo} is required and must be a number`,
        });
        return;
      }
      if (n < min) {
        ctx.addIssue({
          code: z.ZodIssueCode.too_small,
          minimum: min,
          type: "number",
          inclusive: true,
          message: `${campo} must be >= ${min}`,
        });
        return;
      }
      if (n > max) {
        ctx.addIssue({
          code: z.ZodIssueCode.too_big,
          maximum: max,
          type: "number",
          inclusive: true,
          message: `${campo} must be <= ${max}`,
        });
      }
    });
}

/**
 * `""` e tratado como ausente pelo handler (`fields.ts:118-119` pula
 * `time_of_day` vazio), mas `"   "` nao: ele chega em `requireString` e e
 * recusado. Por isso o `return` no vazio antes de medir o padrao.
 *
 * `superRefine` no lugar de `z.union([z.literal(""), ...regex])`: medido, a
 * uniao devolvia `message: "Invalid"` em `time_of_day: "25:00"` e "Invalid
 * input" em valor nao-texto, enquanto o handler dizia "time_of_day has invalid
 * format" (`_shared/validate.ts:37`). O conjunto aceito e o mesmo.
 */
const horarioDoDia = z
  .string({
    required_error: TEXTO_OBRIGATORIO("time_of_day"),
    invalid_type_error: TEXTO_OBRIGATORIO("time_of_day"),
  })
  .superRefine((valor, ctx) => {
    if (valor === "") return;
    if (!TIME_OF_DAY_PATTERN.test(valor.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "time_of_day has invalid format",
      });
    }
  });

/** Campos de agenda e destino, identicos no create e no update. */
const camposComuns = {
  frequency: enumAparado(FREQUENCIES, "frequency").nullish(),
  day_of_week: numeroDoHandler("day_of_week", 0, 6).nullish(),
  day_of_month: numeroDoHandler("day_of_month", 1, 31).nullish(),
  time_of_day: horarioDoDia.nullish(),
  // Interior nao tipado: `buildReportFields` filtra os nao-strings em silencio,
  // entao `[1, "a@b.c"]` era aceito e grava so o e-mail.
  recipients: z
    .array(z.unknown(), {
      invalid_type_error: "recipients must be an array of strings",
    })
    .nullish(),
  // So o FORMATO; o conteudo e recusado por `defeitoDeFiltro`, nas duas pontas.
  filters: z
    .record(z.unknown(), {
      invalid_type_error: "filters must be an object or null",
    })
    .nullish(),
  // `.optional()`, nao `.nullish()`: `is_active: null` ja era 422
  // (`fields.ts:149-153` exige boolean assim que a chave existe).
  is_active: z
    .boolean({ invalid_type_error: "is_active must be a boolean" })
    .optional(),
};

const dadosDeCriacao = z
  .object(
    {
      ...camposComuns,
      name: z
        .string({
          required_error: TEXTO_OBRIGATORIO("name"),
          invalid_type_error: TEXTO_OBRIGATORIO("name"),
        })
        .trim()
        .min(1, TEXTO_OBRIGATORIO("name"))
        .max(
          MAX_REPORT_NAME,
          `name must be at most ${MAX_REPORT_NAME} characters`,
        ),
      report_type: enumAparado(REPORT_TYPES, "report_type"),
    },
    DADOS_DO_RELATORIO,
  )
  .passthrough();

const dadosDeAtualizacao = z
  .object(
    {
      ...camposComuns,
      // Sem teto e sem `.min(1)`: `optionalString` so confere o tipo, e ""/null
      // sao lidos como "campo nao enviado".
      name: z.string({ invalid_type_error: "name must be a string" }).nullish(),
      report_type: enumAparado(REPORT_TYPES, "report_type", true).nullish(),
    },
    DADOS_DO_RELATORIO,
  )
  .passthrough();

/**
 * `generate` le so `report_type` do `reportData`. `recipients` e `filters` nao
 * entram: aqui o handler nao valida nenhum dos dois — `recipients` de tipo
 * errado e ignorado (`index.ts`, `Array.isArray(...) ? ... : []`) e `filters`
 * chega em `generateReportData` como `_filters`, sem uso. Declarar qualquer um
 * passaria a recusar corpo que hoje responde 200.
 */
const dadosDeGeracao = z
  .object(
    { report_type: enumAparado(REPORT_TYPES, "report_type") },
    DADOS_DO_RELATORIO,
  )
  .passthrough();

export const v1 = z.discriminatedUnion(
  "action",
  [
    z
      .object({ action: z.literal("create"), reportData: dadosDeCriacao })
      .passthrough(),
    z
      .object({
        action: z.literal("update"),
        reportId: idDoRelatorio,
        reportData: dadosDeAtualizacao,
      })
      .passthrough(),
    z
      .object({ action: z.literal("delete"), reportId: idDoRelatorio })
      .passthrough(),
    z.object({ action: z.literal("list") }).passthrough(),
    z
      .object({ action: z.literal("generate"), reportData: dadosDeGeracao })
      .passthrough(),
    z.object({ action: z.literal("run_due") }).passthrough(),
  ],
  {
    // So o erro do DISCRIMINADOR vira mensagem de campo; o resto segue com o texto
    // do proprio campo (medido: o errorMap nao vaza para os ramos). Antes disto,
    // acao fora da allowlist saia "Invalid discriminator value. Expected 'create'
    // | ...", enquanto o handler dizia `Unknown action: <valor>`.
    errorMap: (issue, ctx) =>
      issue.code === z.ZodIssueCode.invalid_union_discriminator
        ? { message: `action must be one of: ${ALLOWED_ACTIONS.join(", ")}` }
        : { message: ctx.defaultError },
  },
);

export type Input = z.infer<typeof v1>;
