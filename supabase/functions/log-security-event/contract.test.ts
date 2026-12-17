/**
 * Etapa 067: `log-security-event` aceitava qualquer corpo.
 *
 * `event_type` sem formato virava coluna grepável em `security_events`;
 * `metadata` sem teto inflava a linha; `severity` inventada era gravada como
 * veio. O enum NÃO é fechado de propósito: a tabela não tem check e a UI manda
 * rótulo novo sem deploy da função.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { validarEvento } from "./index.ts";

const BASE = { event_type: "logout", description: "Saiu do sistema" };

Deno.test("evento minimo passa com severity info por padrão", () => {
  const r = validarEvento(BASE);
  assertEquals(r.ok, true);
  if (r.ok) {
    assertEquals(r.event.severity, "info");
    assertEquals(r.event.metadata, {});
  }
});

Deno.test("event_type fora do formato é recusado", () => {
  for (const tipo of ["", "Logout", "dois espacos", "a", "x".repeat(65), "linha\nquebrada"]) {
    const r = validarEvento({ ...BASE, event_type: tipo });
    assertEquals(r.ok, false, `deveria recusar: ${JSON.stringify(tipo)}`);
  }
});

Deno.test("event_type de rótulo novo continua aceito (UI não precisa deploy)", () => {
  const r = validarEvento({ ...BASE, event_type: "mfa_device_removido_" + "x".repeat(30) });
  assertEquals(r.ok, true);
});

Deno.test("description vazia ou gigante é recusada", () => {
  assertEquals(validarEvento({ ...BASE, description: "   " }).ok, false);
  assertEquals(validarEvento({ ...BASE, description: "x".repeat(2_001) }).ok, false);
});

Deno.test("severity fora da lista é recusada", () => {
  const r = validarEvento({ ...BASE, severity: "urgente" });
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.campo, "severity");
});

Deno.test("user_id não-uuid é recusado", () => {
  const r = validarEvento({ ...BASE, user_id: "abc" });
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.campo, "user_id");
});

Deno.test("metadata acima de 8 KB serializados é recusada", () => {
  const r = validarEvento({ ...BASE, metadata: { lixo: "x".repeat(9_000) } });
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.campo, "metadata");
});

Deno.test("user_agent acima de 512 é recusado", () => {
  assertEquals(validarEvento({ ...BASE, user_agent: "x".repeat(513) }).ok, false);
});

Deno.test("corpo que não é objeto é recusado", () => {
  for (const corpo of [null, "texto", 42, [1]]) {
    assertEquals(validarEvento(corpo).ok, false);
  }
});