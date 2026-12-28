/**
 * Contrato v1 do `lalamove-api`.
 *
 * Congela o que o handler JA aceita hoje, medido lendo `index.ts` inteiro em
 * 2026-12-27:
 *   - `path` e `method` sao o roteamento (`parseLalamoveRoute`), os unicos dois
 *     campos que toda chamada precisa ter;
 *   - no ramo `/quotations` o handler le `body.stops` (`index.ts:147-150`:
 *     `stops.map(stop => ({ coordinates: { lat: stop.lat.toString(), ... } }))`);
 *   - `vehicleType` cai no default com qualquer valor falsy
 *     (`body.vehicleType || "MOTORCYCLE"`, `index.ts:145`), entao nao tem tipo
 *     exigido e fica por conta do `.passthrough()`;
 *   - no ramo `/orders` o corpo inteiro menos `path`/`method` e repassado cru a
 *     Lalamove (`index.ts:180`), e o `stops` de criar pedido NAO tem `lat`/`lng`
 *     soltos (vem em `coordinates`): por isso a checagem de `stops` abaixo vale
 *     SO para a rota de cotacao, nunca para o corpo de pedido.
 *
 * `.passthrough()`: o handler nao le mais nada do corpo e repassa o resto ao
 * parceiro — recusar chave extra quebraria quem ja manda campo a mais.
 * Nada de `.max()` em `path`: `requireString(body, "path")` nunca recebeu
 * `maxLength` (`parse.ts:53`), logo o campo nao tinha teto, e a funcao tambem
 * nao tem teto de corpo (le com `req.json()`, sem `lerCorpoCru`).
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { ValidationError } from "../_shared/validate.ts";
import { ALLOWED_METHODS, parseLalamoveRoute } from "./parse.ts";

export const v1 = z
  .object({
    // `.trim()` antes de medir, porque `requireString` compara o texto JA
    // APARADO (`_shared/validate.ts:27-31`): " /quotations " era aceito e
    // chegava aparado ao roteador. Isso tambem ja recusa "   " sozinho, com um
    // erro so no campo.
    path: z
      .string()
      .trim()
      .min(1, "path is required and must be a non-empty string"),
    // `requireEnum` tambem apara antes de comparar (`validate.ts:99`), entao
    // "POST " era aceito: o `.trim()` vem antes do `pipe(z.enum(...))` para
    // manter esse conjunto.
    method: z.string().trim().pipe(z.enum(ALLOWED_METHODS)),
  })
  .passthrough()
  // A lista fechada de caminhos nao e reescrita aqui: o proprio
  // `parseLalamoveRoute` decide, e o `ValidationError` dele vira issue no campo
  // que ele mesmo nomeia. Assim o CONJUNTO de recusas e identico ao de antes
  // por construcao (mesma funcao), e so o FORMATO muda — de um 422
  // `{ error, field, message }` para o envelope unico com `fields[].path`.
  .superRefine((corpo, ctx) => {
    const bruto = corpo as Record<string, unknown>;
    // O `superRefine` do objeto ainda RODA quando um check de campo falhou
    // (medido em 2026-12-27: `{"path":"","method":"POST"}` saia com DOIS issues,
    // ambos em `path` — o `min(1)` daqui e o `requireString` de
    // `parseLalamoveRoute`). Um erro por campo: se `path` nao passou no proprio
    // schema, quem ja falou foi ele.
    if (typeof bruto.path !== "string" || bruto.path.length === 0) return;
    let rota;
    try {
      rota = parseLalamoveRoute(bruto);
    } catch (err) {
      if (!(err instanceof ValidationError)) throw err;
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [err.field],
        message: err.message,
      });
      return;
    }

    // Fora da cotacao o handler nao toca em `stops`: criar pedido repassa o
    // corpo cru e as outras rotas nem corpo mandam.
    if (rota.route !== "quotation") return;

    const stops = bruto.stops;
    if (!Array.isArray(stops)) {
      // Hoje isto e um TypeError (`stops.map` em undefined/null/numero) que sai
      // como 500 — a requisicao ja era recusada, so que sem dizer o campo.
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["stops"],
        message: "stops is required and must be an array for /quotations",
      });
      return;
    }

    // `[]` NAO e recusado: `[].map()` nunca quebrou e o pedido seguia para a
    // Lalamove, que respondia 4xx. Recusar aqui seria uma recusa nova.
    stops.forEach((parada, i) => {
      if (typeof parada !== "object" || parada === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["stops", i],
          message: "stop must be an object",
        });
        return;
      }
      const campos = parada as Record<string, unknown>;
      // So presenca: o handler faz `stop.lat.toString()`, que aceita numero e
      // texto igualmente e so quebra em null/undefined. Exigir numero aqui
      // recusaria coordenada enviada como string, que hoje passa.
      for (const nome of ["lat", "lng"] as const) {
        const valor = campos[nome];
        if (valor === undefined || valor === null) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["stops", i, nome],
            message: `stops.${i}.${nome} is required`,
          });
        }
      }
    });
  });

export type Input = z.infer<typeof v1>;
