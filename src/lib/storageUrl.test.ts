import { describe, expect, it } from "vitest";
import {
  expiracaoDaUrlAssinada,
  extrairCaminhoStorage,
  urlAssinadaExpirada,
} from "@/lib/storageUrl";

/** JWT sem assinatura válida: só o payload com `exp` importa para o parser. */
function tokenComExp(exp: number): string {
  const b64 = (o: object) =>
    btoa(JSON.stringify(o))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replaceAll("=", "");
  return `${b64({ alg: "HS256" })}.${b64({ url: "x", exp })}.assinatura`;
}

const urlCom = (exp: number) =>
  `https://x.supabase.co/storage/v1/object/sign/documents/entregas/1/a.pdf?token=${tokenComExp(exp)}`;

describe("extrairCaminhoStorage", () => {
  it("separa bucket e caminho de URL assinada", () => {
    expect(extrairCaminhoStorage(urlCom(1))).toEqual({
      bucket: "documents",
      path: "entregas/1/a.pdf",
    });
  });

  it("decodifica o caminho (espaços e acentos)", () => {
    const url =
      "https://x.supabase.co/storage/v1/object/sign/documents/entregas/nota%20fiscal%20%C3%A9.pdf?token=t";
    expect(extrairCaminhoStorage(url)?.path).toBe("entregas/nota fiscal é.pdf");
  });

  it("devolve null para vazio ou URL que não é do storage", () => {
    expect(extrairCaminhoStorage(null)).toBeNull();
    expect(extrairCaminhoStorage("")).toBeNull();
    expect(extrairCaminhoStorage("https://exemplo.com/a.pdf")).toBeNull();
  });
});

describe("urlAssinadaExpirada", () => {
  const agora = Date.UTC(2026, 11, 7);
  const agoraSeg = agora / 1000;

  it("lê o exp do token", () => {
    expect(expiracaoDaUrlAssinada(urlCom(123))).toBe(123);
  });

  it("expirada quando exp já passou", () => {
    expect(urlAssinadaExpirada(urlCom(agoraSeg - 10), agora)).toBe(true);
  });

  it("expirada quando falta menos que a margem", () => {
    expect(urlAssinadaExpirada(urlCom(agoraSeg + 30), agora)).toBe(true);
  });

  it("válida quando ainda há folga", () => {
    expect(urlAssinadaExpirada(urlCom(agoraSeg + 3600), agora)).toBe(false);
  });

  it("sem token legível não afirma expiração", () => {
    expect(urlAssinadaExpirada(null, agora)).toBe(false);
    expect(urlAssinadaExpirada("https://x/y.pdf", agora)).toBe(false);
    expect(urlAssinadaExpirada("https://x/y.pdf?token=lixo", agora)).toBe(
      false,
    );
  });
});
