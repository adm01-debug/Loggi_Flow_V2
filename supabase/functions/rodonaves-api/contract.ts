/**
 * Contrato v1 do `rodonaves-api`.
 *
 * Congela o que o handler confere SOBRE O CORPO INTEIRO antes de despachar:
 * so `action`. Medido em `index.ts` (guarda antiga, agora removida): o corpo
 * so era recusado quando `!action || typeof action !== "string"`, ou seja
 * qualquer texto de 1 caractere ou mais passava.
 *
 * Por que so `action`:
 *   - os demais campos do corpo sao PARAMETROS DA ACAO e cada acao aceita um
 *     conjunto diferente. Quem fecha formato, tipo e tamanho deles e
 *     `parseAcao` (`parse.ts`), por tabela de acao — e so para as acoes que
 *     estao na tabela: acao fora dela (`health-all`, cotacao digital, consultas
 *     de cidade) tem o corpo repassado como veio. Tipar esses campos aqui
 *     recusaria payload que hoje e aceito, que e exatamente o que nao pode
 *     mudar;
 *   - `.passthrough()` pelo mesmo motivo: o teto de campo extra e por acao e
 *     vive em `parse.ts` (`camposPermitidos`), nao no corpo.
 *
 * Sem `.trim()` em `action`: o handler nao aparava antes de `switch (action)`,
 * entao `" track"` caia no `default` (400 `Unknown action`). Aparar aqui
 * passaria a despachar esse corpo como `track`, mudando comportamento.
 *
 * Sem `.max(...)`: a guarda antiga nao tinha teto de tamanho para `action`.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

export const v1 = z
  .object({
    // Mesma mensagem da guarda antiga ("action is required"), com um unico
    // issue por campo: `min(1)` cobre texto vazio e `z.string()` cobre tipo
    // trocado e `null`, sem refinement encadeado que gere dois `fields[]` com
    // o mesmo path.
    action: z
      .string({
        required_error: "action is required",
        invalid_type_error: "action is required",
      })
      .min(1, "action is required"),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
