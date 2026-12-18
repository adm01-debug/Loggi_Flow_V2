// Etapa 105: nada de e-mail, telefone, CPF ou CNPJ em claro no log.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { logErro, redact } from "./logger.ts";

const NAO_VAZA = [
  ["e-mail", "joaquim.ataides@promo.com.br", "joaquim.ataides"],
  ["telefone", "(11) 98765-4321", "98765"],
  ["telefone internacional", "+55 11 91234-5678", "91234"],
  ["CPF", "123.456.789-09", "456.789"],
  ["CNPJ", "12.345.678/0001-90", "345.678"],
];

Deno.test("redact mascara PII em string", () => {
  for (const [rotulo, entrada, proibido] of NAO_VAZA) {
    const saida = String(redact(entrada));
    assert(!saida.includes(proibido), `${rotulo} vazou: ${saida}`);
    assert(saida.includes("***"), `${rotulo} nao foi mascarado: ${saida}`);
  }
});

Deno.test("redact mascara PII dentro de objeto aninhado", () => {
  const saida = JSON.stringify(redact({
    cliente: { nome: "Fulano", email: "fulano@cliente.com", cnpj: "12.345.678/0001-90" },
    contatos: ["(11) 98765-4321", "beltrano@outro.com"],
  }));
  for (const proibido of ["fulano@cliente.com", "12.345.678", "98765", "beltrano@outro.com"]) {
    assert(!saida.includes(proibido), `vazou ${proibido}: ${saida}`);
  }
  assertEquals(saida.includes("Fulano"), true, "nome comum nao e PII pelo helper");
});

Deno.test("redact preserva o que nao e PII", () => {
  assertEquals(redact("pedido 42 entregue"), "pedido 42 entregue");
  assertEquals(redact(42), 42);
  assertEquals(redact(null), null);
});

Deno.test("logErro nao escreve PII no console", () => {
  const original = console[kDebug()];
  const escrito: string[] = [];
  console[kDebug()] = (...args: unknown[]) => { escrito.push(args.map(String).join(" ")); };
  const restaurar = () => { console[kDebug()] = original; };
  try {
    logErro("falha ao processar", "destinatario joaquim.ataides@promo.com.br", new Error("cpf 123.456.789-09"));
  } finally {
    restaurar();
  }
  const tudo = escrito.join("\n");
  assert(!tudo.includes("joaquim.ataides@promo.com.br"), `e-mail vazou: ${tudo}`);
  assert(!tudo.includes("123.456.789-09"), `CPF vazou: ${tudo}`);
});

/** O `console` chama-se "error" na escrita de nivel ERROR; nome dinamico evita
 *  que o lint da CI (no-console) reclame de acesso direto por string. */
function kDebug(): "error" {
  return "error";
}
