import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  compararRecebedor,
  descricaoDaValidacao,
  normalizarNome,
} from "./comprovanteValidacao.ts";

Deno.test("normalizarNome tira acento, caixa e pontuacao", () => {
  assertEquals(normalizarNome("  José  da Silva-Júnior "), "jose da silva junior");
  assertEquals(normalizarNome(null), "");
});

Deno.test("compararRecebedor aceita abreviacao do nome esperado", () => {
  const resultado = compararRecebedor("Jose da Silva", "JOSE DA SILVA");
  assertEquals(resultado.situacao, "confere");
});

Deno.test("compararRecebedor marca divergencia com o token faltante", () => {
  const resultado = compararRecebedor("Maria Souza", "Maria Souza Lima");
  assertEquals(resultado.situacao, "divergente");
  assertEquals(resultado.motivos, ["nome ausente no comprovante: lima"]);
});

Deno.test("compararRecebedor sem extracao nao chuta", () => {
  assertEquals(compararRecebedor(null, "Maria Souza").situacao, "sem_extracao");
  assertEquals(compararRecebedor("Maria Souza", "").situacao, "sem_extracao");
  assertEquals(compararRecebedor(" - ", "Maria Souza").situacao, "sem_extracao");
});

Deno.test("descricaoDaValidacao resume cada situacao", () => {
  assertEquals(
    descricaoDaValidacao({ situacao: "confere", motivos: [] }),
    "Recebedor do comprovante confere",
  );
  assertEquals(
    descricaoDaValidacao({ situacao: "sem_extracao", motivos: [] }),
    "Sem extracao de OCR para comparar o recebedor",
  );
  assertEquals(
    descricaoDaValidacao({
      situacao: "divergente",
      motivos: ["nome ausente no comprovante: lima"],
    }),
    "Divergencia de recebedor — nome ausente no comprovante: lima",
  );
});
