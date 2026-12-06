import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const raiz = process.cwd();
const dirMigrations = join(raiz, "supabase/migrations");
const CORRECAO = "20261206131903_fix_log_biometric_anomaly_colunas.sql";
const fix = readFileSync(join(dirMigrations, CORRECAO), "utf8");

/**
 * `nexus_tactical_logs` nunca teve `module` nem `level` (catalogo de producao,
 * 2026-12-06): a tabela tem `type` (NOT NULL, CHECK info/warn/crit), `message`,
 * `target_vehicle`, `vehicle_id` e `alert_metadata`. Gravar em `module`/`level`
 * derrubava o insert de `bio_sync_telemetry` inteiro com 42703.
 */
const COLUNAS_INEXISTENTES = ["module", "level"];

describe("log_biometric_anomaly: grava nas colunas que existem", () => {
  it("a correcao usa type='crit', que e o que o trigger do Bitrix le", () => {
    expect(fix).toContain("INSERT INTO public.nexus_tactical_logs");
    expect(fix).toContain("type,");
    expect(fix).toContain("'crit'");
  });

  it("a correcao nao grava em module nem level", () => {
    const insert = fix.slice(
      fix.indexOf("INSERT INTO public.nexus_tactical_logs"),
      fix.indexOf("RETURN NEW;"),
    );
    // `module` aparece so dentro do jsonb de `alert_metadata`, como texto: a
    // lista de colunas do INSERT e uma coluna por linha.
    const colunasDoInsert = insert.split("\n").map((linha) => linha.trim());
    for (const coluna of COLUNAS_INEXISTENTES) {
      expect(colunasDoInsert).not.toContain(`${coluna},`);
    }
  });

  it("o que era module/level continua registrado em alert_metadata", () => {
    expect(fix).toContain("'module', 'BIO_SYNC'");
    expect(fix).toContain("alert_metadata");
  });

  it("segue SECURITY DEFINER com search_path fixo e justificativa (ADR 0014)", () => {
    expect(fix).toContain("SECURITY DEFINER");
    expect(fix).toContain("SET search_path TO 'public'");
    expect(fix).toContain("SECURITY DEFINER justificado:");
  });

  it("nenhuma migration depois da correcao volta a gravar em module/level", () => {
    const posteriores = readdirSync(dirMigrations)
      .filter((f) => f.endsWith(".sql") && f > CORRECAO)
      .filter((f) => {
        const sql = readFileSync(join(dirMigrations, f), "utf8");
        const linhas = sql.split("\n").map((linha) => linha.trim());
        return (
          sql
            .toUpperCase()
            .includes("INSERT INTO PUBLIC.NEXUS_TACTICAL_LOGS") &&
          (linhas.includes("module,") || linhas.includes("level,"))
        );
      });
    expect(posteriores).toEqual([]);
  });
});
