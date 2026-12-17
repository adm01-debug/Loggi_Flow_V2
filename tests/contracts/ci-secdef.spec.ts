import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Ficha 07-15: migration nova com SECURITY DEFINER e sem justificativa reprova a CI (ADR 0014).
const AQUI = dirname(fileURLToPath(import.meta.url));
const GATE = resolve(AQUI, "../../scripts/ci/check-definer.mjs");

const DEFINER_SEM_COMENTARIO =
  "create function public.x() returns void language sql security definer as $$ select 1 $$;\n";
const DEFINER_JUSTIFICADO =
  "-- SECURITY DEFINER justificado: policy de rls precisa chamar sem recursao.\n" +
  DEFINER_SEM_COMENTARIO;

function montarRepo({
  migrations = {},
  baseline = [],
}: {
  migrations?: Record<string, string>;
  baseline?: string[];
} = {}) {
  const raiz = mkdtempSync(join(tmpdir(), "secdef-"));
  mkdirSync(join(raiz, "supabase/migrations"), { recursive: true });
  mkdirSync(join(raiz, "scripts/ci"), { recursive: true });
  for (const [nome, conteudo] of Object.entries(migrations)) {
    writeFileSync(join(raiz, "supabase/migrations", nome), conteudo);
  }
  writeFileSync(
    join(raiz, "scripts/ci/secdef-baseline.json"),
    JSON.stringify({ migrations: baseline }),
  );
  return raiz;
}

type ErroExec = {
  status?: number | null;
  stdout?: string | null;
  stderr?: string | null;
};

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

describe("gate de justificativa em SECURITY DEFINER (07-15)", () => {
  it("reprova migration nova com SECURITY DEFINER sem justificativa", () => {
    const raiz = montarRepo({
      migrations: { "20261203999999_x.sql": DEFINER_SEM_COMENTARIO },
    });
    try {
      const { codigo, saida } = rodar(raiz);
      expect(codigo).toBe(1);
      expect(saida).toContain("20261203999999_x.sql");
      expect(saida).toContain("ADR 0014");
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("aprova migration com o marcador de justificativa", () => {
    const raiz = montarRepo({
      migrations: { "20261203999999_x.sql": DEFINER_JUSTIFICADO },
    });
    try {
      expect(rodar(raiz).codigo).toBe(0);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("isenta migration listada no baseline, mas so quando ela existe", () => {
    const raiz = montarRepo({
      migrations: { "20261203999999_x.sql": DEFINER_SEM_COMENTARIO },
      baseline: ["20261203999999"],
    });
    try {
      expect(rodar(raiz).codigo).toBe(0);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("reprova baseline que cita migration removida (baseline so encolhe)", () => {
    const raiz = montarRepo({ baseline: ["20250101000000"] });
    try {
      const { codigo, saida } = rodar(raiz);
      expect(codigo).toBe(1);
      expect(saida).toContain("20250101000000");
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  it("ignora migration sem SECURITY DEFINER", () => {
    const raiz = montarRepo({
      migrations: {
        "20261203999999_x.sql":
          "create function public.y() returns void language sql as $$ select 1 $$;\n",
      },
    });
    try {
      expect(rodar(raiz).codigo).toBe(0);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });
});

describe("baseline congelado de SECURITY DEFINER", () => {
  const raiz = resolve(AQUI, "../..");
  const baseline = JSON.parse(
    readFileSync(join(raiz, "scripts/ci/secdef-baseline.json"), "utf8"),
  ).migrations;

  it("o gate passa no repo real", () => {
    const saida = execFileSync(process.execPath, [GATE], { encoding: "utf8" });
    expect(saida).toContain("[secdef] OK");
  });

  it("o baseline nao cita migration inexistente", () => {
    const arquivos = readdirSync(join(raiz, "supabase/migrations"));
    for (const ts of baseline) {
      const existe = arquivos.some((f) => f.startsWith(`${ts}_`));
      expect(
        existe,
        `baseline cita ${ts}, que nao existe em supabase/migrations`,
      ).toBe(true);
    }
  });
});
