/**
 * Etapa 072: apagar dado do titular não tem desfazer.
 *
 * `confirm` é literal `true` de propósito: string "true", 1 ou "sim" não valem,
 * para que script mal montado não apague o usuário errado.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { validarEliminacao } from "./index.ts";

const UUID = "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01";

Deno.test("uuid com confirm true passa", () => {
  const r = validarEliminacao({ userId: UUID, confirm: true });
  assertEquals(r.ok, true);
  if (r.ok) assertEquals(r.userId, UUID);
});

Deno.test("sem confirm é recusado", () => {
  const r = validarEliminacao({ userId: UUID });
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.campo, "confirm");
});

Deno.test("confirm em texto ou número não vale", () => {
  for (const confirm of ["true", 1, "sim", {}]) {
    const r = validarEliminacao({ userId: UUID, confirm });
    assertEquals(r.ok, false, String(confirm));
  }
});

Deno.test("confirm false é recusado", () => {
  assertEquals(validarEliminacao({ userId: UUID, confirm: false }).ok, false);
});

Deno.test("userId que não é uuid é recusado antes de apagar", () => {
  for (const userId of ["", "abc", 42, undefined]) {
    const r = validarEliminacao({ userId, confirm: true });
    assertEquals(r.ok, false, String(userId));
  }
});

Deno.test("corpo que não é objeto é recusado", () => {
  for (const corpo of [null, "texto", []]) {
    assertEquals(validarEliminacao(corpo).ok, false);
  }
});