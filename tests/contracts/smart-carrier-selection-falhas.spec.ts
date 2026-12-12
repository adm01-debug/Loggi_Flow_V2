import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ler = (...partes: string[]) =>
  readFileSync(join(process.cwd(), ...partes), "utf-8");

const edge = ler("supabase", "functions", "smart-carrier-selection", "index.ts");
const motor = ler("supabase", "functions", "_shared", "motorMulticanal.ts");
const hook = ler("src", "hooks", "logistics", "useSmartCarrierSelection.tsx");
const tela = ler("src", "components", "freight", "SmartCarrierSelector.tsx");

/**
 * Etapa 159: quando a cotacao real de uma transportadora falha, o preco cai
 * para a tabela. A cadeia edge -> hook -> tela precisa continuar inteira,
 * senao o usuario ve preco velho sem saber.
 */
describe("falha de cotacao por transportadora", () => {
  it("a edge devolve falhasCotacao com motivo legivel", () => {
    expect(edge).toContain("falhasCotacao:");
    expect(edge).toContain("explicarFalhaDeCotacao");
    expect(motor).toContain("export function explicarFalhaDeCotacao");
  });

  it("o motivo tecnico nao chega cru na tela", () => {
    expect(motor).toContain('"nao respondeu no tempo limite"');
    expect(motor).toContain('"a API respondeu sem preco ou prazo"');
  });

  it("o hook expoe a falha e a origem do preco", () => {
    expect(hook).toContain("falhasCotacao?: CarrierComFalha[]");
    expect(hook).toContain('fonte?: "real" | "tabela"');
  });

  it("a tela avisa quem esta com preco de tabela", () => {
    expect(tela).toContain("falhasCotacao");
    expect(tela).toContain('rec.fonte === "tabela"');
  });
});
