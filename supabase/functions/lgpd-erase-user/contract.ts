/**
 * Contrato v1 do `lgpd-erase-user`.
 *
 * Congela EXATAMENTE o corpo que o antigo `validarEliminacao` (que vivia em
 * `index.ts`) ja aceitava: `userId` uuid e `confirm` literal `true`. Nenhum
 * outro campo do corpo e lido pelo handler, entao nenhum outro entra aqui.
 *
 * Nada neste schema aperta o contrato — medido caso a caso contra o antigo
 * `validarEliminacao`:
 *   - `userId` usa `.regex(UUID_PATTERN)` e NAO `z.string().uuid()`: o regex do
 *     Zod 3.22.4 exige nibble de versao 1-5, entao `.uuid()` recusaria uuid de
 *     outra versao (`...-9f10-...` com versao 4 passa, mas versao 7/8 nao) que o
 *     `UUID_PATTERN` desta funcao aceitava;
 *   - sem `.trim()` de proposito: o `UUID_PATTERN` e ancorado, logo
 *     `" <uuid> "` ja era recusado antes. Aparar aqui ACEITARIA corpo que a
 *     funcao recusava, e apagamento de titular nao se amplia de lado;
 *   - sem `.max()`: o campo nunca teve teto de tamanho — quem limita e o proprio
 *     regex, de 36 caracteres;
 *   - `confirm` e `z.literal(true)`: string `"true"`, `1` ou `"sim"` continuam
 *     recusados, que e o ponto da etapa 072 — chamada montada por concatenacao
 *     para antes de apagar o perfil de alguem.
 *
 * `.passthrough()`: o handler le so `userId` e `confirm` e ignora o resto do
 * corpo. Chave extra nunca derrubou a requisicao e nao pode passar a derrubar.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/** Mesmo padrao que o handler aplicava antes de o schema existir. */
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const v1 = z
  .object({
    userId: z
      .string({ invalid_type_error: "userId precisa ser uuid" })
      .regex(UUID_PATTERN, "userId precisa ser uuid"),
    // `errorMap` porque `invalid_type_error` nao alcanca `z.literal`: valor
    // ausente, `false`, `"true"` ou `1` saem todos com o codigo
    // `invalid_literal` (medido em 2026-12-26), e a mensagem do Zod seria
    // "Invalid literal value, expected true".
    confirm: z.literal(true, {
      errorMap: () => ({ message: "confirm precisa ser o booleano true" }),
    }),
  })
  .passthrough();

export type Input = z.infer<typeof v1>;
