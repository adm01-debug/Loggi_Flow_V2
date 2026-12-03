#!/usr/bin/env node
/**
 * Ficha 09-07: toda migration NOVA precisa de rollback.
 *
 * Convencao (docs/agentes/banco.md): `supabase/migrations/<timestamp>_<nome>.sql` tem par em
 * `supabase/rollbacks/<timestamp>_rollback_<nome>.sql` — mesmo timestamp, prefixo `rollback_`.
 * A reversao e aplicada a mao pelo mesmo `aplicar-migration.yml`.
 *
 * Migrations anteriores ao gate estao em `scripts/ci/rollbacks-baseline.json` (historico ja
 * aplicado; reverter hoje quebraria o schema). Arquivo de baseline so encolhe.
 *
 * O que reprova: migration fora do baseline e sem arquivo em `supabase/rollbacks/` com o mesmo
 * timestamp. Renomear/editar arquivo antigo nao escapa — o gate olha o conjunto de timestamps.
 *
 * Sai 0 quando limpo, 1 quando falta rollback (uma linha `::error::` por migration) e 2 em uso
 * invalido. Sem dependencia externa. `--root` existe para o teste rodar contra repo sintetico.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));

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

/** `20261203140000_fix_x.sql` -> `20261203140000`. */
function timestamp(nome) {
  return nome.slice(0, nome.indexOf("_"));
}

function sqls(dir) {
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".sql")) : [];
}

function main() {
  const base = raiz(process.argv.slice(2));
  const dirMigrations = join(base, "supabase/migrations");
  const dirRollbacks = join(base, "supabase/rollbacks");
  const arquivoBaseline = join(base, "scripts/ci/rollbacks-baseline.json");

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

  const comRollback = new Set(sqls(dirRollbacks).map(timestamp));
  const migrations = sqls(dirMigrations).sort();

  const faltando = migrations.filter(
    (m) => !isento.has(timestamp(m)) && !comRollback.has(timestamp(m)),
  );

  // Baseline citando migration que nao existe mais: sinal de limpeza esquecida, nao reprova.
  const orfas = baseline.filter((m) => !migrations.includes(m));
  if (orfas.length > 0) {
    console.warn(
      `[rollbacks] aviso: ${orfas.length} entrada(s) do baseline nao existem mais em supabase/migrations:\n  ` +
        orfas.join("\n  "),
    );
  }

  if (faltando.length > 0) {
    for (const m of faltando) {
      console.error(
        `::error file=supabase/migrations/${m}::migration sem rollback: crie supabase/rollbacks/${timestamp(m)}_rollback_<nome>.sql (convencao em docs/agentes/banco.md)`,
      );
    }
    console.error(
      `[rollbacks] ${faltando.length} migration(oes) nova(s) sem rollback. ` +
        "Nao adicione ao baseline: o baseline e so para o historico anterior ao gate.",
    );
    process.exit(1);
  }

  console.log(
    `[rollbacks] OK: ${migrations.length} migrations, ${comRollback.size} rollbacks, ` +
      `${isento.size} isentas no baseline, 0 sem rollback.`,
  );
}

main();