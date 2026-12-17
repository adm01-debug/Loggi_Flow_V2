#!/usr/bin/env node
/**
 * Ficha 07-15: migration NOVA que cria funcao SECURITY DEFINER precisa do comentario de
 * justificativa (ADR 0014).
 *
 * O que conta como justificativa: a string `SECURITY DEFINER justificado` em qualquer lugar do
 * arquivo. A convencao do ADR e um bloco de comentario antes do CREATE FUNCTION.
 *
 * O que reprova: migration com SECURITY DEFINER que (a) nao esta em
 * `scripts/ci/secdef-baseline.json` e (b) nao traz o marcador. As 119 historicas estao congeladas
 * no baseline -- justificar uma e remover o timestamp de la; arquivo so encolhe.
 *
 * Sai 0 quando limpo, 1 quando falta justificativa (uma linha `::error::` por migration) e 2 em
 * uso invalido. Sem dependencia externa. `--root` existe para o teste rodar contra repo sintetico.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const MARCADOR = /security definer justificad/i;
const DEFINER = /security\s+definer/i;

function raiz(argv) {
  const i = argv.indexOf("--root");
  if (i === -1) return resolve(AQUI, "../..");
  const valor = argv[i + 1];
  if (!valor || valor.startsWith("--")) {
    console.error("::error::--root exige um caminho.");
    process.exit(2);
  }
  return resolve(valor);
}

function timestamp(nome) {
  const corte = nome.indexOf("_");
  return corte === -1 ? nome : nome.slice(0, corte);
}

function main() {
  const base = raiz(process.argv.slice(2));
  const dirMigrations = join(base, "supabase/migrations");
  const arquivoBaseline = join(base, "scripts/ci/secdef-baseline.json");

  if (!existsSync(dirMigrations)) {
    console.error("::error::supabase/migrations nao encontrado.");
    process.exit(2);
  }

  let baseline = [];
  if (existsSync(arquivoBaseline)) {
    const bruto = JSON.parse(readFileSync(arquivoBaseline, "utf8"));
    baseline = Array.isArray(bruto.migrations) ? bruto.migrations : [];
  }
  const isento = new Set(baseline.map(timestamp));

  const migrationIsentas = new Set();
  for (const nome of readdirSync(dirMigrations).filter((f) =>
    f.endsWith(".sql"),
  )) {
    migrationIsentas.add(timestamp(nome));
  }
  const orfas = baseline.filter((t) => !migrationIsentas.has(timestamp(t)));

  let comDefiner = 0;
  const falhas = [];
  for (const nome of readdirSync(dirMigrations).filter((f) =>
    f.endsWith(".sql"),
  )) {
    const texto = readFileSync(join(dirMigrations, nome), "utf8");
    if (!DEFINER.test(texto)) continue;
    comDefiner++;
    const ts = timestamp(nome);
    if (MARCADOR.test(texto) || isento.has(ts)) continue;
    falhas.push(nome);
  }

  if (orfas.length > 0) {
    console.error(
      `::error::secdef-baseline.json cita ${orfas.length} migration(s) que nao existem mais: ${orfas.join(", ")}.`,
    );
    process.exit(1);
  }

  if (falhas.length > 0) {
    for (const nome of falhas) {
      console.error(
        `::error file=supabase/migrations/${nome}::SECURITY DEFINER sem justificativa (ADR 0014). ` +
          `Acrescente um comentario com "SECURITY DEFINER justificado: <motivo>" acima do CREATE FUNCTION.`,
      );
    }
    console.error(
      `[secdef] ${falhas.length} migration(s) sem justificativa de ${comDefiner} com SECURITY DEFINER.`,
    );
    process.exit(1);
  }

  console.log(
    `[secdef] OK: ${comDefiner} migrations com SECURITY DEFINER, ${isento.size} isentas no baseline, 0 sem justificativa.`,
  );
  process.exit(0);
}

main();
