import { describe, expect, it } from "vitest";
import { buildHelloChamadaUrl, helloBaseUrl } from "@/lib/helloWeb";

describe("helloBaseUrl", () => {
  it("cai no endereco de producao sem VITE_HELLO_URL", () => {
    expect(helloBaseUrl()).toBe("https://hello-v3.vercel.app");
  });
});

describe("buildHelloChamadaUrl", () => {
  it("monta a rota da central com o telefone normalizado", () => {
    expect(buildHelloChamadaUrl("(11) 98888-7777")).toBe(
      "https://hello-v3.vercel.app/calls?tel=5511988887777&origem=loggi",
    );
  });

  it("nao duplica o 55 de quem ja vem com o pais", () => {
    expect(buildHelloChamadaUrl("+55 11 98888-7777")).toContain("tel=5511988887777");
  });

  it("aceita telefone fixo de 10 digitos", () => {
    expect(buildHelloChamadaUrl("1132654321")).toContain("tel=551132654321");
  });

  it("leva a referencia do registro de origem", () => {
    expect(buildHelloChamadaUrl("11988887777", { ref: "tr-1" })).toContain("ref=tr-1");
  });

  it("leva o nome do contato com encode", () => {
    expect(buildHelloChamadaUrl("11988887777", { nome: "RTE & Cia" })).toContain(
      "nome=RTE+%26+Cia",
    );
  });

  it("omite ref e nome quando nao informados", () => {
    const url = buildHelloChamadaUrl("11988887777");
    expect(url).not.toContain("ref=");
    expect(url).not.toContain("nome=");
  });

  it("null para numero incompleto", () => {
    expect(buildHelloChamadaUrl("98888777")).toBeNull();
  });

  it("null para vazio, null e undefined", () => {
    expect(buildHelloChamadaUrl("")).toBeNull();
    expect(buildHelloChamadaUrl(null)).toBeNull();
    expect(buildHelloChamadaUrl(undefined)).toBeNull();
  });

  it("null para numero com digitos demais", () => {
    expect(buildHelloChamadaUrl("5511988887777999")).toBeNull();
  });
});
