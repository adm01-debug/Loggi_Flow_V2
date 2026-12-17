import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { avisoRastreioPublico } from "../../src/lib/rastreioPublico";

const MIGRATION = join(
  process.cwd(),
  "supabase/migrations/20261206145222_flag_rastreio_publico.sql",
);
const ROLLBACK = join(
  process.cwd(),
  "supabase/rollbacks/20261206145222_rollback_flag_rastreio_publico.sql",
);
const TELA = join(process.cwd(), "src/pages/RastreamentoPublico.tsx");

describe("flag public_tracking_enabled: aviso da tela", () => {
  it("avisa que a consulta esta desativada quando a flag esta desligada", () => {
    const aviso = avisoRastreioPublico(false);
    expect(aviso.titulo).toBe("Consulta pública desativada");
    expect(aviso.permiteNovaBusca).toBe(false);
  });

  it("mantem o aviso de codigo nao encontrado quando a consulta esta ligada", () => {
    const aviso = avisoRastreioPublico(true);
    expect(aviso.titulo).toBe("Código não encontrado");
    expect(aviso.permiteNovaBusca).toBe(true);
  });

  it("trata estado desconhecido como consulta ligada", () => {
    expect(avisoRastreioPublico(undefined).permiteNovaBusca).toBe(true);
  });
});

describe("flag public_tracking_enabled: contrato do banco", () => {
  const sql = readFileSync(MIGRATION, "utf8");

  it("bloqueia get_public_tracking quando a flag esta desligada", () => {
    expect(sql).toContain("IF NOT public.is_public_tracking_enabled() THEN");
    expect(sql).toMatch(
      /CREATE OR REPLACE FUNCTION public\.get_public_tracking/,
    );
  });

  it("trata flag ausente como desligada e libera execucao para anon", () => {
    expect(sql).toContain("public_tracking_enabled");
    expect(sql).toMatch(/COALESCE\([\s\S]*false\s*\)/);
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.is_public_tracking_enabled() TO anon;",
    );
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.is_public_tracking_enabled() FROM PUBLIC;",
    );
  });

  it("tem rollback que remove o helper e volta a funcao sem a checagem", () => {
    const rollback = readFileSync(ROLLBACK, "utf8");
    expect(rollback).toContain(
      "DROP FUNCTION IF EXISTS public.is_public_tracking_enabled();",
    );
    expect(rollback).not.toContain(
      "IF NOT public.is_public_tracking_enabled()",
    );
  });

  it("a tela consulta a flag pelo RPC", () => {
    expect(readFileSync(TELA, "utf8")).toContain(
      'supabase.rpc("is_public_tracking_enabled")',
    );
  });
});
