// Teste da guarda de frescor do retrato do Quality Gate. Cada caso roda o CLI como a CI rodaria,
// com retrato e orçamento sintéticos em pasta temporária. Offline, sem credencial.
// Rodar da raiz: node --test scripts/gates/check-quality-report-fresh.unit.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "..", "..");
const CLI = path.join(RAIZ, "scripts", "check-quality-report-fresh.mjs");
const MS_POR_DIA = 24 * 60 * 60 * 1000;

function fixtura({ diasAtras = 0, generatedAt, budgetRetrato, budgetArquivo }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qg-fresh-"));
  const report = path.join(dir, "quality-gate-report.json");
  const budget = path.join(dir, "warning-budget.json");
  fs.writeFileSync(
    report,
    JSON.stringify({
      generatedAt:
        generatedAt ??
        new Date(Date.now() - diasAtras * MS_POR_DIA).toISOString(),
      budget: budgetRetrato ?? { lintWarnings: 77, lintErrors: 0, tsErrors: 0 },
      totals: { files: 1, warnings: 1, errors: 0 },
      rules: [],
      files: [],
    }),
  );
  fs.writeFileSync(
    budget,
    JSON.stringify(
      budgetArquivo ?? { lintWarnings: 77, lintErrors: 0, tsErrors: 0 },
    ),
  );
  return { report, budget };
}

function rodar({ report, budget }, extra = []) {
  const res = spawnSync(
    process.execPath,
    [
      CLI,
      "--report",
      path.relative(RAIZ, report),
      "--budget",
      path.relative(RAIZ, budget),
      ...extra,
    ],
    { cwd: RAIZ, encoding: "utf8" },
  );
  return { code: res.status, out: res.stdout ?? "", err: res.stderr ?? "" };
}

test("aprova retrato recente e coerente com o orçamento", () => {
  const r = rodar(fixtura({ diasAtras: 1 }));
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /fresco e coerente/);
});

test("reprova retrato acima do limite de idade", () => {
  const r = rodar(fixtura({ diasAtras: 30 }));
  assert.equal(r.code, 1);
  assert.match(r.err, /retrato com 30 dia\(s\), acima do limite de 7/);
});

test("reprova quando o teto do retrato divergiu do .warning-budget.json", () => {
  const r = rodar(
    fixtura({
      diasAtras: 0,
      budgetRetrato: { lintWarnings: 80, lintErrors: 0, tsErrors: 0 },
      budgetArquivo: { lintWarnings: 77, lintErrors: 0, tsErrors: 0 },
    }),
  );
  assert.equal(r.code, 1);
  assert.match(r.err, /orçamento divergente em lintWarnings: retrato tem 80/);
});

test("reprova generatedAt inválido", () => {
  const r = rodar(fixtura({ generatedAt: "ontem" }));
  assert.equal(r.code, 1);
  assert.match(r.err, /generatedAt inválido/);
});

test("reprova retrato ausente", () => {
  const f = fixtura({ diasAtras: 0 });
  fs.rmSync(f.report);
  const r = rodar(f);
  assert.equal(r.code, 1);
  assert.match(r.err, /retrato do Quality Gate ausente/);
});

test("--max-age-days ajusta o limite", () => {
  const f = fixtura({ diasAtras: 10 });
  assert.equal(rodar(f).code, 1);
  assert.equal(rodar(f, ["--max-age-days", "30"]).code, 0);
});

test("reprova argumento desconhecido", () => {
  const r = rodar(fixtura({ diasAtras: 0 }), ["--sei-la"]);
  assert.equal(r.code, 1);
  assert.match(r.err, /uso inválido/);
});
