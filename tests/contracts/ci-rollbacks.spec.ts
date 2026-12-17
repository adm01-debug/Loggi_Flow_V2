import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Ficha 09-07: migration nova sem rollback reprova a CI.
const AQUI = dirname(fileURLToPath(import.meta.url));
const GATE = resolve(AQUI, "../../scripts/ci/check-rollbacks.mjs");

type OpcoesRepo = {
  migrations?: string[];
  rollbacks?: string[];
  baseline?: string[];
};

type ErroExec = {
  status?: number | null;
  stdout?: string | null;
  stderr?: string | null;
};

function montarRepo({
  migrations = [],
  rollbacks = [],
  baseline = [],
}: OpcoesRepo = {}) {
  const raiz = mkdtempSync(join(tmpdir(), "rollbacks-"));
  mkdirSync(join(raiz, "supabase/migrations"), { recursive: true });
  mkdirSync(join(raiz, "supabase/rollbacks"), { recursive: true });
  mkdirSync(join(raiz, "scripts/ci"), { recursive: true });
  for (const m of migrations)
    writeFileSync(join(raiz, "supabase/migrations", m), "-- x\n");
  for (const r of rollbacks)
    writeFileSync(join(raiz, "supabase/rollbacks", r), "-- x\n");
  writeFileSync(
    join(raiz, "scripts/ci/rollbacks-baseline.json"),
    JSON.stringify({ migrations: baseline }),
  );
  return raiz;
}

function rodar(raiz: string): { codigo: number | null; saida: string } {
  try {
    const saida = execFileSync(process.execPath, [GATE, "--root", raiz], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { codigo: 0, saida };
  } catch (bruto) {
    const erro = bruto as ErroExec;
    return {
      codigo: erro.status ?? null,
      saida: `${erro.stdout ?? ""}${erro.stderr ?? ""}`,
    };
  }
}

describe("gate de rollback de migration (09-07)", () => {
  it("reprova migration nova sem rollback", () => {
    const raiz = montarRepo({
      migrations: ["20260101000000_base.sql", "20261203140000_nova.sql"],
      rollbacks: [],
      baseline: ["20260101000000_base.sql"],
    });
    try {
      const { codigo, saida } = rodar(raiz);
      expect(codigo).toBe(1);
      expect(saida).toContain("20261203140000_nova.sql");
      expect(saida).not.toContain("20260101000000_base.sql");
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("passa quando o rollback com o mesmo timestamp existe", () => {
    const raiz = montarRepo({
      migrations: ["20260101000000_base.sql", "20261203140000_nova.sql"],
      rollbacks: ["20261203140000_rollback_nova.sql"],
      baseline: ["20260101000000_base.sql"],
    });
    try {
      expect(rodar(raiz).codigo).toBe(0);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("rollback com outro timestamp nao isenta a migration", () => {
    const raiz = montarRepo({
      migrations: ["20261203140000_nova.sql"],
      rollbacks: ["20261203130000_rollback_outra.sql"],
    });
    try {
      const { codigo, saida } = rodar(raiz);
      expect(codigo).toBe(1);
      expect(saida).toContain("20261203140000_nova.sql");
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("baseline so isenta o historico declarado", () => {
    const raiz = montarRepo({
      migrations: ["20260101000000_base.sql"],
      baseline: ["20260101000000_base.sql"],
    });
    try {
      expect(rodar(raiz).codigo).toBe(0);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });
});
