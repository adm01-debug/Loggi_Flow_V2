// Correlação de requisição (_shared/requestId.ts).
//
// O id vem do header `x-request-id` quando o formato é seguro e é gerado quando
// não vem; o mesmo objeto `Request` sempre devolve o mesmo id; e o caminho
// ambiente nunca derruba a função quando o runtime não o sustenta.
import { describe, expect, it } from "vitest";
import {
  REQUEST_ID_HEADER,
  _reativarAmbienteParaTeste,
  comRequestId,
  gerarRequestId,
  registrarRequestId,
  requestIdAtual,
  requestIdDe,
} from "../../supabase/functions/_shared/requestId.ts";

function requisicao(header?: string): Request {
  return new Request("https://exemplo.test/funcao", {
    headers: header === undefined ? {} : { [REQUEST_ID_HEADER]: header },
  });
}

describe("requestId", () => {
  it("usa o id recebido e devolve o mesmo valor em chamadas seguidas", () => {
    const req = requisicao("abc-123-XYZ");
    expect(requestIdDe(req)).toBe("abc-123-XYZ");
    expect(requestIdDe(req)).toBe("abc-123-XYZ");
  });

  it("gera um id próprio quando o header falta ou é inseguro", () => {
    for (const valor of [undefined, "", "curto", "com espaço no meio", "x".repeat(80)]) {
      const id = requestIdDe(requisicao(valor));
      expect(id).not.toBe(valor);
      expect(id).toMatch(/^[A-Za-z0-9._:-]{8,64}$/);
    }
  });

  it("gera ids distintos por requisição", () => {
    expect(requestIdDe(requisicao())).not.toBe(requestIdDe(requisicao()));
  });

  it("mantém o gerador no formato aceito", () => {
    expect(gerarRequestId()).toMatch(/^[A-Za-z0-9._:-]{8,64}$/);
  });

  it("expõe o id ambiente dentro de comRequestId e o devolve", () => {
    const req = requisicao("id-do-handler");
    const devolvido = comRequestId(req, (id) => {
      expect(requestIdAtual()).toBe(id);
      return id;
    });
    expect(devolvido).toBe("id-do-handler");
  });

  it("registrarRequestId devolve o id e marca o ambiente", () => {
    _reativarAmbienteParaTeste();
    const req = requisicao("id-registrado");
    expect(registrarRequestId(req)).toBe("id-registrado");
    expect(requestIdAtual()).toBe("id-registrado");
  });

  it("funciona quando o header traz espaços nas pontas", () => {
    expect(requestIdDe(requisicao("  id-com-espaco  "))).toBe("id-com-espaco");
  });
});