import { describe, expect, it } from "vitest";
import { normalizarLinkRastreio } from "./linkRastreio";

describe("normalizarLinkRastreio", () => {
  it("campo vazio apaga a coluna", () => {
    expect(normalizarLinkRastreio("")).toEqual({ ok: true, valor: null });
    expect(normalizarLinkRastreio("   ")).toEqual({ ok: true, valor: null });
    expect(normalizarLinkRastreio(null)).toEqual({ ok: true, valor: null });
    expect(normalizarLinkRastreio(undefined)).toEqual({
      ok: true,
      valor: null,
    });
  });

  it("aceita http e https e devolve o endereço normalizado", () => {
    expect(
      normalizarLinkRastreio("https://rte.com.br/rastreio?nf=123 "),
    ).toEqual({
      ok: true,
      valor: "https://rte.com.br/rastreio?nf=123",
    });
    expect(normalizarLinkRastreio("http://transp.com/x")).toEqual({
      ok: true,
      valor: "http://transp.com/x",
    });
  });

  it("recusa esquema que executaria código no navegador do cliente", () => {
    expect(normalizarLinkRastreio("javascript:alert(1)")).toEqual({
      ok: false,
    });
    expect(normalizarLinkRastreio("data:text/html,<b>x</b>")).toEqual({
      ok: false,
    });
    expect(normalizarLinkRastreio("file:///etc/passwd")).toEqual({ ok: false });
  });

  it("recusa texto que não é endereço", () => {
    expect(normalizarLinkRastreio("rastreio da RTE")).toEqual({ ok: false });
    expect(normalizarLinkRastreio("www.transportadora.com")).toEqual({
      ok: false,
    });
  });
});
