#!/usr/bin/env node
/**
 * Guarda de frescor do retrato do Quality Gate.
 *
 * `public/quality-gate-report.json` é estático: só muda quando alguém roda
 * `npm run quality:report`. A página /admin/quality-gate avisa quando o retrato está velho, mas
 * nada impedia o arquivo de envelhecer em silêncio no repositório. Este script reprova quando:
 *   - o retrato não existe ou não é JSON válido;
 *   - o bloco `budget` do retrato divergiu de `.warning-budget.json` (teto mudou, retrato não);
 *   - `generatedAt` não é data válida ou passou do limite de idade (padrão: 7 dias).
 *
 * Uso: node scripts/check-quality-report-fresh.mjs
 *      [--report <caminho>] [--budget <caminho>] [--max-age-days <n>]
 * Saída: 0 = retrato fresco e coerente; 1 = reprovado (motivos no stderr).
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MS_POR_DIA = 24 * 60 * 60 * 1000;
const CAMPOS_ORCAMENTO = ["lintWarnings", "lintErrors", "tsErrors"];

function parseArgs(argv) {
  const opts = {
    report: resolve(repoRoot, "public/quality-gate-report.json"),
    budget: resolve(repoRoot, ".warning-budget.json"),
    maxAgeDays: 7,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const valor = argv[i + 1];
    if (arg === "--report" || arg === "--budget") {
      if (!valor) throw new Error(`${arg} exige um caminho`);
      opts[arg === "--report" ? "report" : "budget"] = resolve(repoRoot, valor);
      i += 1;
    } else if (arg === "--max-age-days") {
      const n = Number(valor);
      if (!Number.isFinite(n) || n < 0)
        throw new Error("--max-age-days exige um número >= 0");
      opts.maxAgeDays = n;
      i += 1;
    } else {
      throw new Error(`argumento desconhecido: ${arg}`);
    }
  }
  return opts;
}

function lerJson(caminho, rotulo) {
  if (!existsSync(caminho)) {
    return { erro: `${rotulo} ausente: ${caminho}` };
  }
  try {
    return { dados: JSON.parse(readFileSync(caminho, "utf8")) };
  } catch (err) {
    return { erro: `${rotulo} não é JSON válido: ${err.message}` };
  }
}

export function verificar(opts, agora = Date.now()) {
  const problemas = [];
  const retrato = lerJson(opts.report, "retrato do Quality Gate");
  const orcamento = lerJson(opts.budget, "orçamento de lint");
  if (retrato.erro) problemas.push(retrato.erro);
  if (orcamento.erro) problemas.push(orcamento.erro);
  if (problemas.length > 0) return problemas;

  const doRetrato = retrato.dados.budget ?? {};
  for (const campo of CAMPOS_ORCAMENTO) {
    const esperado = orcamento.dados[campo] ?? 0;
    const salvo = doRetrato[campo];
    if (salvo !== esperado) {
      problemas.push(
        `orçamento divergente em ${campo}: retrato tem ${JSON.stringify(salvo)}, ` +
          `.warning-budget.json tem ${JSON.stringify(esperado)}`,
      );
    }
  }

  const geradoEm = new Date(retrato.dados.generatedAt ?? "").getTime();
  if (Number.isNaN(geradoEm)) {
    problemas.push(
      `generatedAt inválido: ${JSON.stringify(retrato.dados.generatedAt)}`,
    );
  } else {
    const idadeDias = Math.floor((agora - geradoEm) / MS_POR_DIA);
    if (idadeDias > opts.maxAgeDays) {
      problemas.push(
        `retrato com ${idadeDias} dia(s), acima do limite de ${opts.maxAgeDays}`,
      );
    }
  }
  return problemas;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`uso inválido: ${err.message}\n`);
    return 1;
  }
  const problemas = verificar(opts);
  if (problemas.length > 0) {
    process.stderr.write("Retrato do Quality Gate reprovado:\n");
    for (const p of problemas) process.stderr.write(`  - ${p}\n`);
    process.stderr.write("Rode `npm run quality:report` para regerar.\n");
    return 1;
  }
  process.stdout.write(
    "Retrato do Quality Gate fresco e coerente com .warning-budget.json\n",
  );
  return 0;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
) {
  process.exit(main());
}
