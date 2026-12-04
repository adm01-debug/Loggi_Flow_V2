import { describe, expect, it } from "vitest";
import {
  assinaturaBitrix,
  assinaturaConfere,
  lerConfigOperacional,
  parseFormUrlEncoded,
} from "../../supabase/functions/bitrix24-integration/webhookSeguranca";

describe("bitrix24: entrada do webhook validada (ficha 05-01)", () => {
  it("lê application_token e IDs de usuário do field_mapping", () => {
    expect(
      lerConfigOperacional({
        application_token: "  tok  ",
        owner_id: 7,
        responsible_id: 9,
      }),
    ).toEqual({ applicationToken: "tok", ownerId: 7, responsibleId: 9 });
  });

  it("ignora ID zero/negativo/ausente: nunca volta para o usuário 1 fixo", () => {
    expect(lerConfigOperacional({ owner_id: 0, responsible_id: -3 })).toEqual({
      applicationToken: undefined,
      ownerId: undefined,
      responsibleId: undefined,
    });
    expect(lerConfigOperacional(null)).toEqual({
      applicationToken: undefined,
      ownerId: undefined,
      responsibleId: undefined,
    });
  });

  it("converte o form-urlencoded que o Bitrix envia", () => {
    expect(
      parseFormUrlEncoded(
        "event=ONCRMDEALUPDATE&data%5BFIELDS%5D%5BID%5D=42&auth%5Bapplication_token%5D=abc",
      ),
    ).toEqual({
      event: "ONCRMDEALUPDATE",
      "data[FIELDS][ID]": "42",
      "auth[application_token]": "abc",
    });
  });

  it("recusa corpo vazio ou sem par chave=valor", () => {
    expect(parseFormUrlEncoded("")).toBeNull();
    expect(parseFormUrlEncoded("lixo")).toBeNull();
  });

  it("assinatura HMAC-SHA256 é determinística e compara em tempo constante", async () => {
    const a = await assinaturaBitrix("evento=1", "segredo");
    const b = await assinaturaBitrix("evento=1", "segredo");
    const c = await assinaturaBitrix("evento=2", "segredo");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(assinaturaConfere(a, b)).toBe(true);
    expect(assinaturaConfere(a, c)).toBe(false);
    expect(assinaturaConfere(a, "")).toBe(false);
  });
});
