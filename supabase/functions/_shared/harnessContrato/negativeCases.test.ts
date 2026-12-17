/** Teste do proprio gerador (etapa 087): garante que ele cobre o que promete. */
import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { gerarCasosNegativos } from "./negativeCases.ts";

const VALIDO = { nome: "Fulano", idade: 30, ativo: true, tags: ["a"], extra: {} };
const CAMPOS = [
  { nome: "nome", tipo: "string" as const },
  { nome: "idade", tipo: "number" as const },
  { nome: "ativo", tipo: "boolean" as const },
  { nome: "tags", tipo: "array" as const },
  { nome: "extra", tipo: "object" as const },
  { nome: "opcional", tipo: "string" as const, obrigatorio: false },
];

Deno.test("gera casos para todos os campos obrigatorios", () => {
  const casos = gerarCasosNegativos(VALIDO, CAMPOS);
  const caminhos = new Set(casos.map((c) => c.path));
  for (const c of CAMPOS) assert(caminhos.has(c.nome), c.nome);
  assert(caminhos.has("campo_que_nao_existe"));
});

Deno.test("campo opcional nao gera caso de ausencia", () => {
  const casos = gerarCasosNegativos(VALIDO, CAMPOS);
  const ausente = casos.filter(
    (c) => c.titulo === "opcional ausente",
  );
  assertEquals(ausente.length, 0);
});

Deno.test("cada caso aplica sobre o payload valido sem mutar a origem", () => {
  const original = JSON.stringify(VALIDO);
  const casos = gerarCasosNegativos(VALIDO, CAMPOS);
  for (const caso of casos) {
    const aplicado = caso.aplicar(VALIDO);
    assert(typeof aplicado === "object" && aplicado !== null);
  }
  assertEquals(JSON.stringify(VALIDO), original);
});

Deno.test("caso de ausencia remove a chave e tipo trocado muda o tipo", () => {
  const casos = gerarCasosNegativos({ nome: "Fulano" }, [{ nome: "nome", tipo: "string" }]);
  const ausente = casos.find((c) => c.titulo === "nome ausente")!;
  assertEquals("nome" in ausente.aplicar({ nome: "Fulano" }), false);
  const trocado = casos.find((c) => c.titulo === "nome com tipo trocado")!;
  assertEquals(typeof trocado.aplicar({ nome: "Fulano" }).nome, "number");
});

Deno.test("gera as variacoes vazias por tipo", () => {
  const casos = gerarCasosNegativos({ a: "x", b: [], c: {} }, [
    { nome: "a", tipo: "string" },
    { nome: "b", tipo: "array" },
    { nome: "c", tipo: "object" },
  ]);
  const titulos = casos.map((c) => c.titulo);
  assert(titulos.includes("a como texto vazio"));
  assert(titulos.includes("b como array vazio"));
  assert(titulos.includes("c como objeto vazio"));
  assert(titulos.includes("a como null"));
});
