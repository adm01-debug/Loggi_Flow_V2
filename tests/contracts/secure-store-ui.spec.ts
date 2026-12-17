import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SEGURANCA = join(process.cwd(), "src/pages/Seguranca.tsx");
const EDGE = join(process.cwd(), "supabase/functions/secure-store/index.ts");

describe("secure-store: capacidade de criptografia tem tela", () => {
  const seguranca = readFileSync(SEGURANCA, "utf8");
  const edge = readFileSync(EDGE, "utf8");

  it("a pagina Seguranca importa e renderiza o SecureStorePanel", () => {
    expect(seguranca).toContain(
      'import { SecureStorePanel } from "@/components/security/SecureStorePanel"',
    );
    expect(seguranca).toContain("<SecureStorePanel />");
  });

  it("a aba de criptografia esta na lista de tabs", () => {
    expect(seguranca).toContain('value="criptografia"');
  });

  it("a edge function continua exigindo papel admin (sem regressao de acesso)", () => {
    expect(edge).toContain('requireRole(req, ["admin"])');
  });
});
