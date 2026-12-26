/**
 * Contrato v1 do `ingest-biosync` (etapa 046).
 *
 * Congela o que `parseBioSyncInput` (`parse.ts`) ja exige — `driver_id`,
 * `vehicle_id` e `heart_rate` — e acrescenta o envelope de telemetria que a
 * ficha da etapa descreve: `device_id` e `captured_at` opcionais (o dispositivo
 * pode nao mandar), `metrics[]` com as leituras cruas.
 *
 * A regra fina fica em `parse.ts` de proposito: la o `heart_rate` entra como
 * numero entre 20 e 300 (achado B-04 — texto decidia o alerta de emergencia).
 * Aqui so se valida o envelope, com o mesmo numero para nao divergir.
 *
 * Etapa de ligacao ao handler: ate entao este schema so validava a si mesmo no
 * `contract.test.ts`. Ao passar a recusar de verdade, ele precisou aceitar
 * exatamente o que o handler aceita hoje. Medido em 2026-12-26 rodando schema e
 * `parse.ts` lado a lado:
 *
 * - texto obrigatorio usa `.trim()` antes de medir, como `requireString`
 *   (`_shared/validate.ts:21-43`), que compara o valor APARADO e recusa `"   "`;
 *   e sem teto, porque `parse.ts:24-25` chama `requireString` sem `maxLength`
 *   (id de 65 caracteres grava hoje). O unico teto e o do CORPO, abaixo.
 * - `fatigue_index` nao e enum: `optionalString` (`parse.ts:27`) aceita
 *   qualquer texto, apara e trata `null`/`""` como ausencia (default `LOW`), e a
 *   coluna e `fatigue_index TEXT NOT NULL` sem CHECK. `"MODERADO"`, `"low"` e
 *   `"HIGH "` gravam hoje; recusa-los tiraria a leitura inteira — e, em
 *   severidade critica, o alerta de WhatsApp ao motorista (`index.ts:173-182`).
 * - `heart_rate` aceita numero OU texto numerico, porque `requireNumber`
 *   (`_shared/validate.ts:57-62`) coerge: `{"heart_rate":"88"}` responde 200
 *   hoje. A faixa fisiologica vale depois da coercao, entao `"abc"` e `""`
 *   continuam recusados.
 * - `event_time` e `timestamp` entram sem teto: `index.ts:82` le os dois crus
 *   como identidade da dedupe e nunca houve limite de tamanho ali.
 * - `metrics[]` o handler nem le: metrica com chave extra passa
 *   (`.passthrough()`), `value` entra como numero ou texto e o lote nao tem teto
 *   de itens. Campo que a funcao ignora nao derruba a ingestao.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const BODY_MAX_BYTES = 64 * 1024;

const identificador = z.string().trim().min(1);

/**
 * `metrics[]` nao e lido por `parse.ts`: nada no handler mede nome, unidade ou
 * carimbo de tempo dessa lista. Os tetos `max(64)`/`max(16)`/`max(40)` so
 * tinham efeito depois de o schema ser ligado ao handler, e passavam a recusar
 * leitura de biometria inteira por causa de um campo acessorio — medido: `name`
 * com 65 caracteres, `unit` com 17 e `captured_at` ISO com nanossegundos e zona
 * nomeada (54) eram gravados antes e viravam 422. O teto que vale e o do corpo
 * (`BODY_MAX_BYTES`).
 */
const metrica = z
  .object({
    name: z.string().trim().min(1),
    value: z.union([z.number(), z.string()]),
    unit: z.string().nullish(),
    captured_at: z.string().nullish(),
  })
  .passthrough();

/**
 * Numero ou texto numerico, com a faixa de `parse.ts` (B-04) aplicada depois da
 * coercao — a mesma ordem de `requireNumber`.
 */
const batimento = z
  .union([z.number(), z.string().trim().min(1)])
  .transform((valor) => (typeof valor === "number" ? valor : Number(valor)))
  .pipe(z.number().min(20).max(300));

export const v1 = z
  .object({
    driver_id: identificador,
    vehicle_id: identificador,
    heart_rate: batimento,
    /** Etiqueta livre: quem decide o rotulo e o dispositivo, nao este schema. */
    fatigue_index: z.string().trim().nullish(),

    /** Envelope de telemetria do dispositivo. */
    device_id: identificador.nullish(),
    captured_at: z.string().nullish(),
    metrics: z.array(metrica).nullish(),

    /** Horario do evento: a dedupe usa o primeiro que existir (etapa 199). */
    event_time: z.string().nullish(),
    timestamp: z.string().nullish(),
  })
  /**
   * `.passthrough()`, nao `.strict()`: o `.strict()` da etapa 046 nunca recusou
   * nada porque o schema nao chegava ao handler. Ligado, ele passava a derrubar
   * a leitura toda quando a banda mandasse um campo acessorio (bateria,
   * firmware, versao do protocolo) — e `parse.ts` ignora qualquer chave que nao
   * conheca. Perder o batimento, e com ele o alerta de fadiga, por causa de um
   * campo que ninguem le e pior do que aceitar o campo.
   */
  .passthrough();

export type BioSyncV1 = z.infer<typeof v1>;

/** Payload maior que o limite e recusado antes de qualquer parse. */
export function excedeTamanho(corpo: string): boolean {
  return new TextEncoder().encode(corpo).length > BODY_MAX_BYTES;
}
