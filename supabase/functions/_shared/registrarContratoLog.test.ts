import { assertEquals } from "jsr:@std/assert@1";
import { registrarContratoLog } from "./registrarContratoLog.ts";
import { ValidationError } from "./validate.ts";

type Linha = Record<string, unknown>;

function clienteFalso(linhas: Linha[], falhar = false) {
  return {
    from(tabela: string) {
      return {
        insert: (valor: Linha) => {
          linhas.push({ tabela, ...valor });
          return Promise.resolve({ error: falhar ? { message: "boom" } : null });
        },
      };
    },
  };
}

const espera = () => new Promise((r) => setTimeout(r, 0));

Deno.test("registra contrato valido com hash do payload e sem o corpo", async () => {
  const linhas: Linha[] = [];
  await registrarContratoLog(clienteFalso(linhas), "lalamove-webhook", {
    event_type: "x",
    token: "segredo-do-parceiro",
  });

  assertEquals(linhas.length, 1);
  const linha = linhas[0];
  assertEquals(linha.tabela, "contract_test_logs");
  assertEquals(linha.entity_name, "lalamove-webhook");
  assertEquals(linha.is_valid, true);
  assertEquals(linha.errors, null);
  assertEquals(typeof linha.payload_hash, "string");
  assertEquals((linha.payload_hash as string).length, 64);
  assertEquals(JSON.stringify(linha).includes("segredo-do-parceiro"), false);
  assertEquals(typeof linha.latency_ms, "number");
});

Deno.test("erro de validacao vira is_valid=false com campo e mensagem", async () => {
  const linhas: Linha[] = [];
  await registrarContratoLog(
    clienteFalso(linhas),
    "rodonaves-webhook",
    { payload: {} },
    new ValidationError("status_code", "status_code is required"),
  );

  assertEquals(linhas[0].is_valid, false);
  assertEquals(linhas[0].errors, [
    "status_code: status_code is required",
  ]);
});

Deno.test("erro simples mantem a mensagem original", async () => {
  const linhas: Linha[] = [];
  await registrarContratoLog(
    clienteFalso(linhas),
    "nexus-webhook-receiver",
    {},
    new Error("Unsupported event source or type"),
  );

  assertEquals(linhas[0].errors, ["Unsupported event source or type"]);
});

Deno.test("falha de banco nao derruba nem repete a insercao", async () => {
  const linhas: Linha[] = [];
  await registrarContratoLog(
    clienteFalso(linhas, true),
    "carrier-webhook-receiver",
    { carrier_id: "RTE", event_type: "entrega" },
  );
  await espera();

  assertEquals(linhas.length, 1);
  assertEquals(linhas[0].is_valid, true);
});

Deno.test("payload nao serializavel continua sendo registrado", async () => {
  const linhas: Linha[] = [];
  const circular: Record<string, unknown> = {};
  circular.self = circular;

  await registrarContratoLog(clienteFalso(linhas), "normalize-freight-response", circular);

  assertEquals(linhas.length, 1);
  assertEquals(linhas[0].payload_hash, null);
});
