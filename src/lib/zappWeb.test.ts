import { describe, expect, it } from "vitest";
import { buildZappConversaUrl, normalizarTelefoneZapp, zappBaseUrl } from "@/lib/zappWeb";

describe("normalizarTelefoneZapp", () => {
  it("aceita celular com 11 digitos e devolve com o 55 na frente", () => {
    expect(normalizarTelefoneZapp("(11) 98888-7777")).toBe("5511988887777");
  });

  it("nao duplica o 55 de quem ja veio em E.164", () => {
    expect(normalizarTelefoneZapp("+55 11 98888-7777")).toBe("5511988887777");
  });

  it("aceita fixo com 10 digitos", () => {
    expect(normalizarTelefoneZapp("1133334444")).toBe("551133334444");
  });

  it("recusa incompleto, vazio, ausente ou com digitos demais", () => {
    expect(normalizarTelefoneZapp("1234")).toBeNull();
    expect(normalizarTelefoneZapp("")).toBeNull();
    expect(normalizarTelefoneZapp(null)).toBeNull();
    expect(normalizarTelefoneZapp(undefined)).toBeNull();
    expect(normalizarTelefoneZapp("5511988887777999")).toBeNull();
  });
});

describe("buildZappConversaUrl", () => {
  it("monta a rota da caixa de entrada com origem loggi", () => {
    expect(buildZappConversaUrl("(11) 98888-7777")).toBe(
      "https://zapp-web-v2.vercel.app/?view=inbox&telefone=5511988887777&origem=loggi",
    );
  });

  it("leva a transportadora de origem em ref", () => {
    expect(buildZappConversaUrl("11988887777", { ref: "tr-1" })).toBe(
      "https://zapp-web-v2.vercel.app/?view=inbox&telefone=5511988887777&origem=loggi&ref=tr-1",
    );
  });

  it("escapa o rascunho da mensagem, inclusive quebra de linha e emoji", () => {
    const url = buildZappConversaUrl("11988887777", { texto: "Olá!\n📦 Peso: 10 kg" });
    expect(url).toContain("texto=Ol%C3%A1%21%0A%F0%9F%93%A6+Peso%3A+10+kg");
  });

  it("omite ref e texto quando nao vieram", () => {
    const url = buildZappConversaUrl("11988887777", { ref: null, texto: "" });
    expect(url).not.toContain("ref=");
    expect(url).not.toContain("texto=");
  });

  it("devolve null quando o whatsapp cadastrado esta incompleto", () => {
    expect(buildZappConversaUrl("1234")).toBeNull();
    expect(buildZappConversaUrl(null)).toBeNull();
  });
});

describe("zappBaseUrl", () => {
  it("usa o endereco de producao quando VITE_ZAPP_URL nao esta definida", () => {
    expect(zappBaseUrl()).toBe("https://zapp-web-v2.vercel.app");
  });
});
