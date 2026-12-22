/**
 * Etapa 081 do `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`: as primitivas de
 * contrato da edge (`@contracts/*`) rodam no front.
 *
 * Antes do alias, `supabase/functions` estava fora do `tsconfig` e o Vite nao
 * empacotava nada de la: o formulario validava com uma regra e a edge com
 * outra, e a diferenca so aparecia quando a requisicao chegava ao servidor. O
 * teste compila o import de tipo e exercita as regras de verdade — nao so o
 * caminho do modulo.
 */
import { describe, expect, it } from "vitest";
import {
  cepSchema,
  cnpjSchema,
  moneySchema,
  phoneBrSchema,
} from "@contracts/schemas/common";
import type { ContractError } from "@contracts/errors";
import { ERROR_CODES, statusDoCodigo } from "@contracts/errorCodes";

describe("@contracts no front", () => {
  it("normaliza CEP para 00000-000", () => {
    expect(cepSchema.parse("01310100")).toBe("01310-100");
    expect(cepSchema.safeParse("0131010").success).toBe(false);
  });

  it("confere o digito verificador do CNPJ", () => {
    expect(cnpjSchema.safeParse("11.222.333/0001-81").success).toBe(true);
    expect(cnpjSchema.safeParse("11.222.333/0001-82").success).toBe(false);
  });

  it("leva o telefone para E.164", () => {
    expect(phoneBrSchema.parse("(11) 99999-9999")).toBe("+5511999999999");
  });

  it("recusa centavo fracionado e negativo", () => {
    expect(moneySchema.safeParse(1050).success).toBe(true);
    expect(moneySchema.safeParse(10.5).success).toBe(false);
    expect(moneySchema.safeParse(-1).success).toBe(false);
  });

  it("o tipo de erro do contrato compila e o catalogo responde status", () => {
    const erro: ContractError = {
      code: "VALIDATION_FAILED",
      message: "Campo invalido",
      fields: [
        { path: "cep", code: "invalid", message: "CEP deve ter 8 digitos" },
      ],
      version: "v1",
      requestId: "r-1",
    };
    expect(statusDoCodigo(erro.code)).toBe(422);
    expect(ERROR_CODES.RATE_LIMITED).toBe(429);
  });
});
