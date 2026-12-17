/**
 * Etapa 066: o link do e-mail de reset saía do `Origin` que o cliente mandou.
 *
 * Um admin com token válido — ou qualquer função que rode com a chave dele —
 * mandava `Origin: https://site-do-atacante` e o e-mail legítimo entregava o
 * token de recuperação ao atacante. Agora origem fora da allowlist cai em
 * produção.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { origemDeReset } from "./index.ts";

const LIBERADAS = ["https://loggi.gift.app.br", "http://localhost:5173"];

Deno.test("sem header de origem vale produção", () => {
  assertEquals(origemDeReset(null, LIBERADAS), "https://loggi.gift.app.br");
});

Deno.test("origem da allowlist é usada", () => {
  assertEquals(
    origemDeReset("https://loggi.gift.app.br", LIBERADAS),
    "https://loggi.gift.app.br",
  );
  assertEquals(
    origemDeReset("http://localhost:5173", LIBERADAS),
    "http://localhost:5173",
  );
});

Deno.test("origem fora da allowlist é trocada por produção", () => {
  assertEquals(
    origemDeReset("https://site-do-atacante.example", LIBERADAS),
    "https://loggi.gift.app.br",
  );
});

Deno.test("truque de sufixo não passa", () => {
  for (const origem of [
    "https://loggi.gift.app.br.atacante.example",
    "https://loggi.gift.app.br@atacante.example",
    "http://loggi.gift.app.br",
  ]) {
    assertEquals(origemDeReset(origem, LIBERADAS), "https://loggi.gift.app.br", origem);
  }
});

Deno.test("barra final da origem não impede o casamento", () => {
  assertEquals(
    origemDeReset("https://loggi.gift.app.br/", LIBERADAS),
    "https://loggi.gift.app.br",
  );
});

Deno.test("curinga da lista nunca vira destino de e-mail", () => {
  assertEquals(origemDeReset("https://qualquer.example", ["*"]), "https://loggi.gift.app.br");
});

Deno.test("lista vazia cai em produção", () => {
  assertEquals(origemDeReset("http://localhost:5173", []), "https://loggi.gift.app.br");
});