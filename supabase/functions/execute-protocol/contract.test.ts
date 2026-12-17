/**
 * Etapa 072: `execute-protocol` só checava "presente".
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { validarProtocolo } from "./index.ts";

const UUID = "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01";

Deno.test("pedido válido passa e normaliza o nome", () => {
  const r = validarProtocolo({ vehicle_id: UUID, protocol_name: " REBOOT_OBD_GATEWAY " });
  assertEquals(r.ok, true);
  if (r.ok) assertEquals(r.pedido.protocol_name, "REBOOT_OBD_GATEWAY");
});

Deno.test("vehicle_id que não é uuid é recusado", () => {
  for (const id of ["", "abc", 123, null]) {
    const r = validarProtocolo({ vehicle_id: id, protocol_name: "REBOOT" });
    assertEquals(r.ok, false, String(id));
  }
});

Deno.test("protocol_name fora do formato é recusado", () => {
  for (const nome of ["", "reboot", "REBOOT OBD", "REBOOT;DROP", "X", "A".repeat(65)]) {
    const r = validarProtocolo({ vehicle_id: UUID, protocol_name: nome });
    assertEquals(r.ok, false, nome);
  }
});

Deno.test("corpo que não é objeto é recusado", () => {
  for (const corpo of [null, "texto", []]) {
    assertEquals(validarProtocolo(corpo).ok, false);
  }
});