import { describe, expect, it } from "vitest";
import { conferirPedido, normalizarParada, type PedidoCorrida } from "./usePedirCorrida";

const parada = (ordem: number, papel: "coleta" | "entrega", extra = {}) => ({
  ordem,
  papel,
  local_nome: "Promo",
  logradouro: "Rua A",
  numero: "10",
  bairro: "Centro",
  cidade: "Sao Paulo",
  uf: "SP",
  cep: "03000000",
  ...extra,
});

const pedido = (extra: Partial<PedidoCorrida> = {}): PedidoCorrida => ({
  loggi_corrida_id: "0b7d6a52-1111-4a10-9c10-000000000001",
  tipo: "coleta",
  solicitada_em: "2027-01-11T10:00:00-03:00",
  paradas: [parada(1, "coleta"), parada(2, "entrega")],
  valor_maximo: 150,
  ...extra,
});

describe("conferirPedido (E284, saida do Loggi)", () => {
  it("aceita pedido completo com teto", () => {
    expect(conferirPedido(pedido())).toBeNull();
  });

  it("recusa uma parada so e explica o que fazer", () => {
    const r = conferirPedido(pedido({ paradas: [parada(1, "coleta")] }));
    expect(r).toContain("pelo menos duas paradas");
  });

  it("recusa CEP que nao tem 8 digitos", () => {
    const r = conferirPedido(
      pedido({ paradas: [parada(1, "coleta"), parada(2, "entrega", { cep: "0300-000" })] }),
    );
    expect(r).toContain("CEP");
  });

  it("recusa sem teto: sem ele o Lalamove nao chama sozinho", () => {
    const r = conferirPedido(pedido({ valor_maximo: 0 }));
    expect(r).toContain("teto");
  });
});

describe("normalizarParada", () => {
  it("numero vazio vira S/N", () => {
    expect(normalizarParada(parada(1, "coleta", { numero: "  " })).numero).toBe("S/N");
  });

  it("CEP com traco sai so com digitos", () => {
    expect(normalizarParada(parada(1, "coleta", { cep: "03000-000" })).cep).toBe("03000000");
  });
});