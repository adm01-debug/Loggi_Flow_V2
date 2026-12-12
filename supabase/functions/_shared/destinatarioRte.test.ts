import { assertEquals } from "jsr:@std/assert@1";
import {
  clienteRteExato,
  documentoSoDigitos,
  idDoClienteRte,
  mensagemSemDestinatario,
  registrosDeCliente,
} from "./destinatarioRte.ts";

Deno.test("documento perde a mascara", () => {
  assertEquals(documentoSoDigitos("12.345.678/0001-90"), "12345678000190");
  assertEquals(documentoSoDigitos(null), "");
});

Deno.test("resposta com vetor em data vira lista", () => {
  const registros = registrosDeCliente({
    data: [{ PersonId: 1 }, { PersonId: 2 }],
  });
  assertEquals(registros.length, 2);
  assertEquals(idDoClienteRte({ data: [{ PersonId: 77 }] }), 77);
});

Deno.test("match por sufixo nao confunde: exato vence", () => {
  const resposta = {
    Items: [
      { PersonId: 1, TaxIdRegistration: "987654321", Name: "Sufixo" },
      { PersonId: 2, TaxIdRegistration: "12345678000190", Name: "Exato" },
    ],
  };
  assertEquals(clienteRteExato(resposta, "12.345.678/0001-90"), {
    id: 2,
    nome: "Exato",
    documento: "12345678000190",
  });
});

Deno.test("so vizinhos por sufixo devolve null", () => {
  const resposta = {
    Items: [{ PersonId: 1, TaxIdRegistration: "987654321" }],
  };
  assertEquals(clienteRteExato(resposta, "12345678"), null);
});

Deno.test("registro unico sem lista tambem e lido", () => {
  assertEquals(
    clienteRteExato(
      { CustomerId: 15, taxIdRegistration: "123", tradeName: "Loja" },
      "123",
    ),
    { id: 15, nome: "Loja", documento: "123" },
  );
});

Deno.test("mensagem explica o sufixo", () => {
  assertEquals(mensagemSemDestinatario(""), "Informe o CNPJ/CPF do destinatario antes de conferir");
  assertEquals(
    mensagemSemDestinatario("12.345.678/0001-90"),
    "Destinatario 12345678000190 nao encontrado na RTE — a API casou apenas por sufixo",
  );
});
