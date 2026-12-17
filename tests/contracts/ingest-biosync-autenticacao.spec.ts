import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const EDGE = join(process.cwd(), "supabase/functions/ingest-biosync/index.ts");
const src = readFileSync(EDGE, "utf8");

// A funcao grava em bio_sync_telemetry com service role a partir do corpo do
// request. Quem chama e dispositivo/integracao, nao usuario: o guard e o segredo
// interno (INTERNAL_FN_SECRET via x-internal-secret), nao JWT de papel.
describe("ingest-biosync: autenticacao por segredo interno", () => {
  it("importa e exige requireInternalSecret, sem requireRole", () => {
    expect(src).toContain(
      'import { requireInternalSecret } from "../_shared/auth.ts";',
    );
    expect(src).toContain("if (!requireInternalSecret(req)) {");
    expect(src).not.toContain("requireRole");
  });

  it("recusa com 401 antes de criar o cliente service role e de ler o corpo", () => {
    const guard = src.indexOf("requireInternalSecret(req)");
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(src.indexOf("createClient("));
    expect(guard).toBeLessThan(src.indexOf("await req.json()"));
    const trecho = src.slice(guard, src.indexOf("const supabaseClient"));
    expect(trecho).toContain("status: 401");
    expect(trecho).toContain('error: "Unauthorized"');
  });
});
