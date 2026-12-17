import { describe, expect, it } from "vitest";
import { paraWhatsappE164 } from "./telefoneWhatsapp";
import { PHONE_PATTERN } from "../../supabase/functions/evolution-whatsapp/parse";

describe("paraWhatsappE164", () => {
  it("acrescenta o DDI 55 ao celular brasileiro como o cadastro guarda", () => {
    expect(paraWhatsappE164("(11) 99999-9999")).toBe("5511999999999");
    expect(paraWhatsappE164("11 3333-4444")).toBe("551133334444");
  });

  it("mantem o numero que já tem DDI", () => {
    expect(paraWhatsappE164("+55 11 99999-9999")).toBe("5511999999999");
    expect(paraWhatsappE164("5511999999999")).toBe("5511999999999");
  });

  it("devolve null para o que a Evolution recusaria", () => {
    for (const entrada of [
      null,
      undefined,
      "",
      "123",
      "11 9999",
      "+5511999999999999999",
    ]) {
      expect(paraWhatsappE164(entrada)).toBeNull();
    }
  });

  it("todo retorno nao nulo passa no mesmo padrao que a edge function exige", () => {
    for (const entrada of [
      "(11) 99999-9999",
      "1133334444",
      "+55 11 99999-9999",
      "551133334444",
      "+1 415 555 2671",
    ]) {
      const e164 = paraWhatsappE164(entrada);
      expect(e164, entrada).not.toBeNull();
      expect(PHONE_PATTERN.test(e164 as string), `${entrada} -> ${e164}`).toBe(
        true,
      );
    }
  });
});
