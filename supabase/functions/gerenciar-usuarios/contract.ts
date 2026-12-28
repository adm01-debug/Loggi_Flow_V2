/**
 * Contrato v1 do `gerenciar-usuarios`. `acao` escolhe o ramo.
 *
 * Sem `.strict()`: chave extra e descartada, nunca chega ao handler.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

export const v1 = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("listar") }),
  z.object({
    acao: z.literal("convidar"),
    email: z.string().trim().toLowerCase().email().max(254),
    nome: z.string().trim().min(1).max(120),
    papel: z.enum(["admin", "user"]),
  }),
  z.object({ acao: z.literal("desativar"), userId: z.string().uuid() }),
  z.object({ acao: z.literal("reativar"), userId: z.string().uuid() }),
]);

export type Input = z.infer<typeof v1>;
