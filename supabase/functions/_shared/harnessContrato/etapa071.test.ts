// Etapas 071, 074 e 075: leitura pura por GET, e os booleanos de controle
// (`preview`, `persist`) recusam valor invalido em vez de ignorar calado.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler as health } from "../../health/index.ts";
import { handler as healthCheck } from "../../health-check/index.ts";
import { handler as dbHealthSnapshot } from "../../db-health-snapshot/index.ts";

Deno.env.set("SUPABASE_URL", "https://local.invalid");
Deno.env.set("SUPABASE_ANON_KEY", "anon");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key-de-teste-0123456789");
Deno.env.set("INTERNAL_FN_SECRET", "segredo-interno-de-teste");

const req = (url: string, method = "GET", headers: Record<string, string> = {}) =>
  new Request(url, { method, headers });

Deno.test("health e health-check recusam metodo de escrita com 405 e Allow", async () => {
  for (const [nome, handler] of [["health", health], ["health-check", healthCheck]] as const) {
    for (const metodo of ["POST", "PUT", "DELETE", "PATCH"]) {
      const res = await handler(req(`http://local/${nome}`, metodo));
      assertEquals(res.status, 405, `${nome} aceitou ${metodo}`);
      assertEquals(res.headers.get("allow"), "GET, HEAD, OPTIONS", `${nome} sem Allow`);
    }
  }
});

Deno.test("health e health-check mantem OPTIONS 204 (preflight)", async () => {
  for (const [nome, handler] of [["health", health], ["health-check", healthCheck]] as const) {
    const res = await handler(req(`http://local/${nome}`, "OPTIONS"));
    assertEquals(res.status, 204, nome);
    assertEquals(await res.text(), "", `${nome} devolveu corpo no preflight`);
  }
});

Deno.test("db-health-snapshot recusa persist fora de true/false (422)", async () => {
  for (const valor of ["1", "sim", "TRUE", ""]) {
    const res = await dbHealthSnapshot(
      req(
        `http://local/db-health-snapshot?persist=${valor}`,
        "GET",
        { "x-internal-secret": "segredo-interno-de-teste" },
      ),
    );
    assertEquals(res.status, 422, `persist=${valor} deveria ser recusado`);
    const corpo = await res.json();
    assertEquals(corpo.code, "VALIDATION_FAILED");
    assertEquals(corpo.fields[0].path, "persist");
  }
});

Deno.test("db-health-snapshot aceita persist ausente, true e false", async () => {
  for (const url of [
    "http://local/db-health-snapshot",
    "http://local/db-health-snapshot?persist=true",
    "http://local/db-health-snapshot?persist=false",
  ]) {
    const res = await dbHealthSnapshot(
      req(url, "GET", { "x-internal-secret": "segredo-interno-de-teste" }),
    );
    assertEquals(res.status !== 422, true, `${url} recusou valor valido`);
  }
});
