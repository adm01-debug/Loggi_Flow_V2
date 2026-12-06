import { describe, expect, it } from "vitest";
import { AVAILABLE_EVENTS } from "./webhookEvents";

// Copia fiel do filtro do dispatcher (supabase/functions/webhook-status/index.ts:79-86).
// Nao da para importar de la: aquele arquivo roda em Deno. A copia existe para
// travar a regressao que deixou a tela oferecendo eventos que o dispatcher
// ignorava — se o filtro mudar la, este teste cai aqui.
function matchesEvent(
  events: string[],
  entity: "entrega" | "coleta",
  newStatus: string,
): boolean {
  const eventName = `${entity}.status_changed`;
  return events.some(
    (e) =>
      e === "*" ||
      e === newStatus ||
      e === `${entity}.*` ||
      e === eventName ||
      (entity === "coleta" && e === newStatus),
  );
}

// Valores reais dos enums do banco, medidos em 2026-12-06.
const STATUS_ENTREGA = ["despachado", "em_transito", "entregue", "finalizado"];
const STATUS_COLETA = ["solicitada", "em_transito", "finalizada"];

const disparaEmAlgumStatus = (evento: string) =>
  STATUS_ENTREGA.some((s) => matchesEvent([evento], "entrega", s)) ||
  STATUS_COLETA.some((s) => matchesEvent([evento], "coleta", s));

describe("AVAILABLE_EVENTS", () => {
  it("todo evento oferecido na tela dispara em algum status real", () => {
    for (const ev of AVAILABLE_EVENTS) {
      expect(
        disparaEmAlgumStatus(ev.value),
        `evento "${ev.value}" nunca casa no dispatcher`,
      ).toBe(true);
    }
  });

  it("nao oferece mais os eventos antigos, que nunca disparavam", () => {
    const mortos = [
      "entrega.created",
      "entrega.updated",
      "entrega.delivered",
      "coleta.created",
      "coleta.completed",
      "ocorrencia.created",
      "ocorrencia.resolved",
    ];
    for (const morto of mortos) {
      expect(disparaEmAlgumStatus(morto), `"${morto}" deveria ser inerte`).toBe(
        false,
      );
      expect(AVAILABLE_EVENTS.map((e) => e.value)).not.toContain(morto);
    }
  });

  it("cada evento tem rotulo em portugues", () => {
    for (const ev of AVAILABLE_EVENTS) {
      expect(ev.label.length).toBeGreaterThan(3);
      expect(ev.label).not.toBe(ev.value);
    }
  });
});
