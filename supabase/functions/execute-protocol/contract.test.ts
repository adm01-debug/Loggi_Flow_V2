/**
 * Etapa 072: `execute-protocol` só checava "presente".
 *
 * Quem recusa agora é o schema `v1` ligado ao handler (`index.ts`); os casos são
 * os mesmos que o antigo `validarProtocolo` media, mais a conta de erros por
 * campo: um só, porque o front monta a mensagem do formulário por `fields[].path`.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { MAX_PROTOCOL_NAME, v1 } from "./contract.ts";

const UUID = "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01";

Deno.test("pedido válido passa e normaliza o nome", () => {
  const r = v1.safeParse({
    vehicle_id: UUID,
    protocol_name: " REBOOT_OBD_GATEWAY ",
  });
  assertEquals(r.success, true);
  if (r.success) assertEquals(r.data.protocol_name, "REBOOT_OBD_GATEWAY");
});

Deno.test("vehicle_id que não é uuid é recusado", () => {
  for (const vehicle_id of ["", "abc", 123, null, ` ${UUID} `]) {
    // O uuid com espaço em volta era recusado pelo handler antigo (o regex
    // rodava sem `trim`), então continua recusado aqui.
    const r = v1.safeParse({ vehicle_id, protocol_name: "REBOOT" });
    assertEquals(r.success, false, String(vehicle_id));
    if (!r.success) {
      assertEquals(r.error.issues[0].path.join("."), "vehicle_id");
    }
  }
});

Deno.test("protocol_name fora do formato é recusado, com um erro só", () => {
  for (const protocol_name of [
    "",
    "   ",
    "reboot",
    "REBOOT OBD",
    "REBOOT;DROP",
    "X",
    "A".repeat(MAX_PROTOCOL_NAME + 1),
  ]) {
    const r = v1.safeParse({ vehicle_id: UUID, protocol_name });
    assertEquals(r.success, false, protocol_name);
    if (!r.success) {
      assertEquals(r.error.issues.length, 1, protocol_name);
      assertEquals(r.error.issues[0].path.join("."), "protocol_name");
    }
  }
});

Deno.test("nome no teto com espaço sobrando continua aceito", () => {
  // O teto mede o texto APARADO, como `validarProtocolo` media.
  const nome = "A".repeat(MAX_PROTOCOL_NAME);
  assertEquals(
    v1.safeParse({ vehicle_id: UUID, protocol_name: `  ${nome}  ` }).success,
    true,
  );
});

Deno.test("corpo que não é objeto é recusado", () => {
  for (const corpo of [null, "texto", 42, []]) {
    assertEquals(v1.safeParse(corpo).success, false, String(corpo));
  }
});

Deno.test("campo extra não derruba a requisição", () => {
  // `.passthrough()`: o handler lê só `vehicle_id` e `protocol_name`.
  assertEquals(
    v1.safeParse({
      vehicle_id: UUID,
      protocol_name: "REBOOT_OBD_GATEWAY",
      __fuzz__: true,
    }).success,
    true,
  );
});
