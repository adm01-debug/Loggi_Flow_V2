import { describe, expect, it, vi } from "vitest";
import {
  identificadoresDeRastreio,
  mascararIdentificador,
  parametrosDeRastreio,
  rastrearComCadeia,
} from "../../supabase/functions/_shared/rodonaves-tracking";

describe("etapa 053: identificadores do rastreio na ordem da RTE", () => {
  it("coloca chave da NF-e, protocolo, CT-e e numero da NF nesta ordem", () => {
    const ids = identificadoresDeRastreio({
      nfNumero: "123",
      cTeNumber: 456,
      protocolNumber: "789",
      invoiceKey: "3524".padEnd(44, "0"),
    });
    expect(ids.map((i) => i.tipo)).toEqual([
      "invoiceKey",
      "protocolNumber",
      "cTeNumber",
      "nfNumero",
    ]);
  });

  it("ignora campo vazio, nulo e so espacos", () => {
    const ids = identificadoresDeRastreio({
      invoiceKey: "   ",
      protocolNumber: null,
      nfNumero: "987",
    });
    expect(ids).toEqual([
      { tipo: "nfNumero", valor: "987", rotulo: "numero da NF" },
    ]);
  });

  it("pedido sem identificador devolve lista vazia", () => {
    expect(identificadoresDeRastreio({})).toEqual([]);
  });

  it("traduz numero da NF para InvoiceNumber e CT-e para numero", () => {
    const params = parametrosDeRastreio(
      identificadoresDeRastreio({ nfNumero: "987", cTeNumber: "1234" }),
      { taxIdRegistration: "12345678000199" },
    );
    expect(params).toMatchObject({
      taxIdRegistration: "12345678000199",
      invoiceNumber: "987",
      cTeNumber: 1234,
    });
  });

  it("mascara deixando so o final do identificador", () => {
    const [primeiro] = identificadoresDeRastreio({
      invoiceKey: "35240612345678000199550010000012341000012345",
    });
    expect(mascararIdentificador(primeiro)).toBe("…2345");
  });
});

describe("etapa 053: cadeia de tentativas", () => {
  const comEvento = (r: { events: unknown[] }) => r.events.length > 0;

  it("resolve na primeira chamada quando o grupo traz eventos", async () => {
    const consultar = vi.fn(async () => ({ events: [{ eventCode: 1 }] }));
    const cadeia = await rastrearComCadeia(
      identificadoresDeRastreio({ nfNumero: "1", protocolNumber: "2" }),
      consultar,
      comEvento,
    );
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(cadeia.tentativas).toBe(1);
    expect(cadeia.usado).toBeNull();
  });

  it("cai para o identificador individual que responde", async () => {
    const consultar = vi.fn(async (grupo: readonly { tipo: string }[]) =>
      grupo.length === 1 && grupo[0].tipo === "protocolNumber"
        ? { events: [{ eventCode: 1 }] }
        : { events: [] },
    );
    const cadeia = await rastrearComCadeia(
      identificadoresDeRastreio({ nfNumero: "1", protocolNumber: "2" }),
      consultar,
      comEvento,
    );
    expect(cadeia.usado?.tipo).toBe("protocolNumber");
    expect(cadeia.tentativas).toBe(2);
  });

  it("nao repete tentativa individual quando so existe um identificador", async () => {
    const consultar = vi.fn(async () => ({ events: [] as unknown[] }));
    const cadeia = await rastrearComCadeia(
      identificadoresDeRastreio({ nfNumero: "1" }),
      consultar,
      comEvento,
    );
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(cadeia.usado).toBeNull();
  });

  it("devolve o ultimo resultado quando nenhum identificador responde", async () => {
    const consultar = vi.fn(async () => ({ events: [] as unknown[] }));
    const cadeia = await rastrearComCadeia(
      identificadoresDeRastreio({ nfNumero: "1", protocolNumber: "2" }),
      consultar,
      comEvento,
    );
    expect(cadeia.tentativas).toBe(3);
    expect(cadeia.usado).toBeNull();
    expect(cadeia.resultado.events).toEqual([]);  });
});