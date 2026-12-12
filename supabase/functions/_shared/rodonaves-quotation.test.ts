import { assertEquals } from "jsr:@std/assert@1";
import type { QuotationInput } from "./rodonaves-quotation.ts";
import { montaSimulacaoCotacao, normalizaPacks } from "./rodonaves-quotation.ts";

const BASE: QuotationInput = {
  cepOrigem: "01310-100",
  cepDestino: "04538-133",
  originCityId: 123,
  destinationCityId: 456,
  peso: 12.5,
};

Deno.test("etapa 037: sem volumes no pedido, TotalPackages vai 1", () => {
  const body = montaSimulacaoCotacao(BASE);
  assertEquals(body?.TotalPackages, 1);
  assertEquals(body?.TotalWeight, 12.5);
});

Deno.test("etapa 037: volumes validos viram TotalPackages", () => {
  const body = montaSimulacaoCotacao({ ...BASE, volumes: 7 });
  assertEquals(body?.TotalPackages, 7);
});

Deno.test("etapa 037: Packs sempre no corpo, vazio quando nada foi medido", () => {
  const body = montaSimulacaoCotacao(BASE);
  assertEquals(body?.Packs, []);
  assertEquals("Packs" in (body ?? {}), true);
});

Deno.test("etapa 037: Packs ignora item sem peso e mantem o valido", () => {
  assertEquals(
    normalizaPacks([{ Weight: 0 }, { Weight: 2, AmountPackages: 3 }]),
    [{ AmountPackages: 3, Weight: 2, Length: undefined, Height: undefined, Width: undefined }],
  );
});

Deno.test("sem CityId a simulacao nao e montada (segue a regra da etapa 042)", () => {
  assertEquals(montaSimulacaoCotacao({ ...BASE, destinationCityId: 99999 }), undefined);
});
