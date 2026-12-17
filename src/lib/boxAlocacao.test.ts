import { describe, expect, it } from "vitest";
import { encontrarEntregaPendente } from "./boxAlocacao";
import type { DeliveryWithRelations } from "@/hooks/logistics/useBoxManagement";

const entrega = (
  id: string,
  numero_entrega: string,
): DeliveryWithRelations => ({
  id,
  numero_entrega,
  endereco_entrega: "Rua A, 1",
  status: "pendente",
  previsao_entrega: null,
  box_alocado: null,
  is_cross_docking: false,
  version: 1,
  cliente: null,
  transportadora: null,
});

const lista = [
  entrega("11111111-1111-1111-1111-111111111111", "ENT-0001"),
  entrega("22222222-2222-2222-2222-222222222222", "ENT-0002"),
];

describe("encontrarEntregaPendente", () => {
  it("acha pelo número de entrega completo", () => {
    expect(encontrarEntregaPendente(lista, "ENT-0002")?.id).toBe(
      "22222222-2222-2222-2222-222222222222",
    );
  });

  it("acha pelo id completo", () => {
    expect(
      encontrarEntregaPendente(lista, "11111111-1111-1111-1111-111111111111")
        ?.numero_entrega,
    ).toBe("ENT-0001");
  });

  it("ignora maiúsculas e espaços em volta", () => {
    expect(
      encontrarEntregaPendente(lista, "  ent-0001  ")?.numero_entrega,
    ).toBe("ENT-0001");
  });

  it("não casa pedaço de id nem código vazio", () => {
    expect(encontrarEntregaPendente(lista, "1111")).toBeUndefined();
    expect(encontrarEntregaPendente(lista, "1")).toBeUndefined();
    expect(encontrarEntregaPendente(lista, "   ")).toBeUndefined();
  });

  it("não casa entrega que já saiu da lista", () => {
    expect(encontrarEntregaPendente(lista, "ENT-0099")).toBeUndefined();
  });
});
