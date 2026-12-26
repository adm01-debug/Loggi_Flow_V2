import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { REGISTRO, registroDe, versaoAposentada } from "./registry.ts";

Deno.test("todo parceiro declarado aceita v1 e v2 menos o que so tem v1", () => {
  assertEquals(registroDe("carrier").versoes, ["v2", "v1"]);
  assertEquals(registroDe("melhorenvio").versoes, ["v1"]);
});

Deno.test("padrao e sempre uma versao aceita", () => {
  for (const contrato of Object.values(REGISTRO)) {
    if (!contrato.versoes.includes(contrato.padrao)) {
      throw new Error(`${contrato.nome}: padrao ${contrato.padrao} fora de versoes`);
    }
  }
});

Deno.test("sem sunset a versao nao aposenta", () => {
  assertEquals(versaoAposentada("carrier", "v1", new Date("2099-01-01T00:00:00Z")), false);
});

Deno.test("sunset no passado aposenta a versao", () => {
  assertEquals(versaoAposentada("rodonaves", "v1", new Date("2027-04-01T00:00:00Z")), true);
  assertEquals(versaoAposentada("rodonaves", "v1", new Date("2027-03-30T00:00:00Z")), false);
});
