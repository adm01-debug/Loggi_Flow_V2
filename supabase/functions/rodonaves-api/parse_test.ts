import { assertEquals, assertThrows } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { ValidationError } from "../_shared/validate.ts";
import { parseAcao } from "./parse.ts";

const cnpj = "12345678901234";

Deno.test("track aceita os identificadores que o front manda", () => {
  parseAcao("track", { nfNumero: "123", protocolNumber: "P-1" });
  parseAcao("track", { invoiceKey: "0".repeat(44) });
});

Deno.test("track recusa chave da NF-e fora dos 44 digitos", () => {
  const erro = assertThrows(
    () => parseAcao("track", { invoiceKey: "123" }),
    ValidationError,
  );
  assertEquals(erro.field, "invoiceKey");
});

Deno.test("startDate fora do formato ISO recusa antes do gateway", () => {
  const erro = assertThrows(
    () =>
      parseAcao("track-batch", {
        startDate: "31/12/2026",
        endDate: "2026-12-31",
        cnpjRemetente: cnpj,
      }),
    ValidationError,
  );
  assertEquals(erro.field, "startDate");
});

Deno.test("cnpjRemetente enviado curto recusa; ausente usa a env", () => {
  // O handler resolve pelo fallback RODONAVES_CNPJ_REMETENTE: exigir aqui
  // quebraria a malha onde a env esta configurada.
  assertEquals(
    assertThrows(
      () =>
        parseAcao("track-batch", {
          startDate: "2026-12-01",
          endDate: "2026-12-31",
          cnpjRemetente: "123",
        }),
      ValidationError,
    ).field,
    "cnpjRemetente",
  );
  parseAcao("track-batch", { startDate: "2026-12-01", endDate: "2026-12-31" });
});

Deno.test("page que nao e numero inteiro recusa", () => {
  const erro = assertThrows(
    () =>
      parseAcao("track-batch", {
        startDate: "2026-12-01",
        endDate: "2026-12-31",
        cnpjRemetente: cnpj,
        page: "abc",
      }),
    ValidationError,
  );
  assertEquals(erro.field, "page");
});

Deno.test("protocols vazio ou com item vazio recusa", () => {
  assertEquals(
    assertThrows(
      () => parseAcao("delivery-receipt-by-protocols", { protocols: [] }),
      ValidationError,
    ).field,
    "protocols",
  );
  assertEquals(
    assertThrows(
      () => parseAcao("delivery-receipt-by-protocols", { protocols: [""] }),
      ValidationError,
    ).field,
    "protocols[0]",
  );
});

Deno.test("body do recebimento acima de 256 KB recusa", () => {
  const erro = assertThrows(
    () =>
      parseAcao("delivery-receipt-batch", {
        body: { recheio: "x".repeat(300 * 1024) },
      }),
    ValidationError,
  );
  assertEquals(erro.field, "body");
});

Deno.test("retry-comprovantes exige uuid nas entregas", () => {
  const erro = assertThrows(
    () => parseAcao("retry-comprovantes", { entregaIds: ["abc"] }),
    ValidationError,
  );
  assertEquals(erro.field, "entregaIds[0]");
  parseAcao("retry-comprovantes", {
    entregaIds: ["3f2504e0-4f89-41d3-9a0c-0305e82c3301"],
    limite: 10,
  });
});

Deno.test("cep da cotacao precisa de 8 digitos", () => {
  const erro = assertThrows(
    () => parseAcao("quotation", { cepOrigem: "123", cepDestino: "01001000" }),
    ValidationError,
  );
  assertEquals(erro.field, "cepOrigem");
});

Deno.test("campo que nao pertence a acao recusa", () => {
  const erro = assertThrows(
    () => parseAcao("track", { bilhete: "x" }),
    ValidationError,
  );
  assertEquals(erro.field, "bilhete");
});

Deno.test("acao fora da etapa 054 segue como estava", () => {
  parseAcao("customer-list", { lastChangedDate: "2026-12-01", page: 1 });
});

Deno.test("page e amountByPage como numero passam (o front manda numero)", () => {
  const periodo = { startDate: "2026-12-01", endDate: "2026-12-31" };
  const pagina = { cnpjRemetente: cnpj, page: 2, amountByPage: 20 };
  for (
    const acao of [
      "track-batch",
      "track-batch-paginated",
      "track-batch-by-occurrence",
      "orders",
    ]
  ) {
    parseAcao(acao, { ...periodo, ...pagina });
  }
  parseAcao("track-batch-by-params", pagina);
});

Deno.test("page fracionada continua recusada", () => {
  const erro = assertThrows(
    () =>
      parseAcao("track-batch-by-params", {
        cnpjRemetente: cnpj,
        page: 1.5,
      }),
    ValidationError,
  );
  assertEquals(erro.field, "page");
});
