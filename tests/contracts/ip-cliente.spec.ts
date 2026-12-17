import { describe, expect, it } from "vitest";
import {
  ipDoRequest,
  ipValido,
} from "../../supabase/functions/_shared/ipCliente";

function requisicao(headers: Record<string, string>) {
  return new Request("https://exemplo.test/validate-login", {
    method: "POST",
    headers,
  });
}

describe("ipDoRequest", () => {
  it("usa x-real-ip quando a plataforma escreve o IP da conexao", () => {
    const req = requisicao({
      "x-real-ip": "203.0.113.9",
      "x-forwarded-for": "203.0.113.1",
    });
    expect(ipDoRequest(req)).toBe("203.0.113.9");
  });

  it("sem x-real-ip, usa o primeiro IP encaminhado", () => {
    const req = requisicao({ "x-forwarded-for": "198.51.100.7, 203.0.113.1" });
    expect(ipDoRequest(req)).toBe("198.51.100.7");
  });

  it("cai no cf-connecting-ip quando nao ha os outros headers", () => {
    const req = requisicao({ "cf-connecting-ip": "192.0.2.44" });
    expect(ipDoRequest(req)).toBe("192.0.2.44");
  });

  it("sem header reconhecivel devolve null em vez de texto inventado", () => {
    expect(ipDoRequest(requisicao({}))).toBeNull();
    expect(
      ipDoRequest(requisicao({ "x-forwarded-for": "desconhecido" })),
    ).toBeNull();
  });

  it("ignora valor invalido no primeiro item e procura o proximo valido", () => {
    const req = requisicao({ "x-forwarded-for": "lixo, 203.0.113.50" });
    expect(ipDoRequest(req)).toBe("203.0.113.50");
  });
});

describe("ipValido", () => {
  it("aceita IPv4 e IPv6", () => {
    expect(ipValido("203.0.113.9")).toBe("203.0.113.9");
    expect(ipValido("::1")).toBe("::1");
    expect(ipValido("2001:db8::1")).toBe("2001:db8::1");
  });

  it("recusa octeto fora da faixa e texto qualquer", () => {
    expect(ipValido("203.0.113.999")).toBeNull();
    expect(ipValido("unknown")).toBeNull();
    expect(ipValido("")).toBeNull();
  });
});
