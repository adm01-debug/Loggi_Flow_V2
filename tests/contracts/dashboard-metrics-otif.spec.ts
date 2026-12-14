import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const MIGRATION = join(
  process.cwd(),
  "supabase/migrations/20261214123000_dashboard_metrics_otif_real.sql",
);
const ROLLBACK = join(
  process.cwd(),
  "supabase/rollbacks/20261214123000_rollback_dashboard_metrics_otif_real.sql",
);
const HOOK = join(process.cwd(), "src/hooks/analytics/useDashboardMetrics.tsx");

describe("get_dashboard_metrics: OTIF real e sem registro excluido", () => {
  const migracao = readFileSync(MIGRATION, "utf8");
  const rollback = readFileSync(ROLLBACK, "utf8");
  const hook = readFileSync(HOOK, "utf8");

  it("o denominador do OTIF sao as entregas com data efetiva", () => {
    expect(migracao).toContain("entregas_concluidas");
    expect(migracao).toContain("data_entrega_efetiva IS NOT NULL");
    expect(migracao).toContain(
      "entregas_no_prazo::numeric / entregas_concluidas",
    );
  });

  it("operacao sem entrega concluida nao mostra 100% de OTIF", () => {
    expect(migracao).toContain("ELSE 0");
    expect(migracao).not.toContain("otif_count");
  });

  it("contagens ignoram registros em soft delete", () => {
    const filtros = migracao.match(/WHERE deleted_at IS NULL/g) ?? [];
    expect(filtros.length).toBeGreaterThanOrEqual(3);
  });

  it("o rollback devolve o comportamento anterior", () => {
    expect(rollback).toContain("ELSE 100");
    expect(rollback).toContain("otif_count::numeric / total_entregas");
  });

  it("o hook publica o otifRate da RPC sem numero de reserva", () => {
    expect(hook).toContain("taxaEntregaNoPrazo: data.otifRate ?? 0");
  });
});