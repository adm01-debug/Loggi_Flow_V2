import { describe, expect, it } from "vitest";
import { getTriggerEventsForEntity } from "./useBusinessRules";

describe("getTriggerEventsForEntity", () => {
  it("oferece on_create/on_update para coleta, porque o servidor dispara (tr_regras_coletas)", () => {
    const values = getTriggerEventsForEntity("coleta").map((e) => e.value);
    expect(values).toContain("on_create");
    expect(values).toContain("on_update");
    expect(values).toContain("on_status_change");
  });

  it("oferece on_create/on_update para entrega, porque o servidor dispara (tr_regras_entregas)", () => {
    const values = getTriggerEventsForEntity("entrega").map((e) => e.value);
    expect(values).toContain("on_create");
    expect(values).toContain("on_update");
  });

  it("não oferece on_create/on_update para ocorrencia, sem trigger de servidor", () => {
    const values = getTriggerEventsForEntity("ocorrencia").map((e) => e.value);
    expect(values).not.toContain("on_create");
    expect(values).not.toContain("on_update");
    expect(values).toEqual(["on_status_change"]);
  });

  it("não oferece on_create/on_update para frete, sem trigger de servidor", () => {
    const values = getTriggerEventsForEntity("frete").map((e) => e.value);
    expect(values).toEqual(["on_status_change"]);
  });

  it("nunca oferece low_performance/high_cost, sem nenhum disparador", () => {
    (["coleta", "entrega", "ocorrencia", "frete"] as const).forEach(
      (entityType) => {
        const values = getTriggerEventsForEntity(entityType).map(
          (e) => e.value,
        );
        expect(values).not.toContain("low_performance");
        expect(values).not.toContain("high_cost");
      },
    );
  });
});
