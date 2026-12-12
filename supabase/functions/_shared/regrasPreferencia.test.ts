import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { aplicarRegrasDePreferencia } from "./regrasPreferencia.ts";

const opcao = (carrierId: string, nome: string, nota: number, custo: number, prazoDias: number) => ({
  carrierId,
  nome,
  nota,
  custo,
  prazoDias,
  prazoPrometido: prazoDias,
  fonte: "real" as const,
  explicacao: [`nota ${nota}`],
});

const base = [
  opcao("braspress", "Braspress", 90, 120, 2),
  opcao("total", "Total Express", 80, 95, 4),
  opcao("rte", "Rodonaves", 70, 150, 1),
];

Deno.test("sem regras devolve tudo como veio", () => {
  const r = aplicarRegrasDePreferencia(base, []);
  assertEquals(r.opcoes, base);
  assertEquals(r.aplicadas, []);
});

Deno.test("proibida sai das opcoes e entra nas descartadas com motivo", () => {
  const r = aplicarRegrasDePreferencia(base, [], {
    transportadorasProibidas: ["total express"],
  });
  assertEquals(r.opcoes.map((o) => o.carrierId), ["braspress", "rte"]);
  assertEquals(r.descartadas.length, 1);
  assertEquals(r.descartadas[0].carrierId, "total");
  assertEquals(
    r.descartadas[0].motivo,
    "transportadora proibida para este cliente/produto (total express)",
  );
  assertEquals(r.aplicadas, ["transportadora proibida: total express"]);
});

Deno.test("proibida aceita id do carrier", () => {
  const r = aplicarRegrasDePreferencia(base, [], { transportadorasProibidas: ["rte"] });
  assertEquals(r.opcoes.map((o) => o.carrierId), ["braspress", "total"]);
});

Deno.test("preferida sobe para o topo e explica", () => {
  const r = aplicarRegrasDePreferencia(base, [], { transportadoraPreferida: "Rodonaves" });
  assertEquals(r.opcoes[0].carrierId, "rte");
  assertEquals(r.opcoes.length, 3);
  assertEquals(r.opcoes[0].explicacao.at(-1), "preferida do cliente/produto (Rodonaves)");
});

Deno.test("preferida proibida nao volta", () => {
  const r = aplicarRegrasDePreferencia(base, [], {
    transportadoraPreferida: "Total Express",
    transportadorasProibidas: ["Total Express"],
  });
  assertEquals(r.opcoes.map((o) => o.carrierId), ["braspress", "rte"]);
});

Deno.test("carga fragil prioriza prazo e volumosa prioriza preco", () => {
  const fragil = aplicarRegrasDePreferencia(base, [], { cargaFragil: true });
  assertEquals(fragil.opcoes.map((o) => o.carrierId), ["rte", "braspress", "total"]);
  assertEquals(fragil.aplicadas, ["carga fragil: prazo na frente"]);
  const volumosa = aplicarRegrasDePreferencia(base, [], { cargaVolumosa: true });
  assertEquals(volumosa.opcoes.map((o) => o.carrierId), ["total", "braspress", "rte"]);
});

Deno.test("preferida ganha do criterio de fragilidade", () => {
  const r = aplicarRegrasDePreferencia(base, [], {
    cargaFragil: true,
    transportadoraPreferida: "Braspress",
  });
  assertEquals(r.opcoes[0].carrierId, "braspress");
});

Deno.test("regra que nao encontra nenhuma transportadora nao aplica nada", () => {
  const r = aplicarRegrasDePreferencia(base, [], { transportadorasProibidas: ["inexistente"] });
  assertEquals(r.opcoes.length, 3);
  assertEquals(r.aplicadas, []);
});
