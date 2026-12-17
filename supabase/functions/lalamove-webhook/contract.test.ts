/**
 * Contrato v1 do `lalamove-webhook` — etapa 039.
 *
 * Os corpos abaixo sao os que o handler realmente recebe: cada evento testado
 * aqui e um dos ramos do `switch` de `index.ts:180`.
 */
import {
  assertEquals,
  AssertionError,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { v1 } from "./contract.ts";

function ok(corpo: unknown) {
  const r = v1.safeParse(corpo);
  if (!r.success) {
    throw new AssertionError(
      `deveria passar: ${JSON.stringify(r.error.issues)}`,
    );
  }
  return r.data as { eventType: string; eventId?: string };
}

/** Caminhos de todos os ramos da uniao: o zod so guarda o "union" no topo. */
function caminhosDeErro(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  const saida: string[] = [];
  for (const i of r.error.issues) {
    if (i.code === "invalid_union") {
      for (const lista of i.unionErrors) {
        for (const x of lista.issues) saida.push(x.path.join("."));
        for (const x of lista.issues) {
          if (x.code === "invalid_union") {
            for (const l of x.unionErrors) {
              for (const y of l.issues) saida.push(y.path.join("."));
            }
          }
        }
      }
    }
    saida.push(i.path.join("."));
  }
  return saida;
}

function falha(corpo: unknown, caminho: string) {
  const r = v1.safeParse(corpo);
  assertEquals(r.success, false, "deveria recusar");
  const caminhos = caminhosDeErro(corpo);
  assertEquals(
    caminhos.some((c) => c === caminho || c.endsWith(`.${caminho}`)),
    true,
    `esperava erro em ${caminho}, veio ${caminhos.join("|") || "(vazio)"}`,
  );
}

Deno.test("ORDER_STATUS_CHANGED com orderId, status e coordenada passa", () => {
  const d = ok({
    eventType: "ORDER_STATUS_CHANGED",
    eventId: "evt_1",
    data: {
      orderId: "ord-123",
      status: "COMPLETED",
      timestamp: "2026-12-19T10:00:00Z",
      location: { lat: -23.55, lng: -46.63 },
    },
  });
  assertEquals(d.eventType, "ORDER_STATUS_CHANGED");
});

Deno.test("ORDER_STATUS_CHANGED sem orderId recusa apontando data.orderId", () => {
  falha(
    { eventType: "ORDER_STATUS_CHANGED", data: { status: "COMPLETED" } },
    "data.orderId",
  );
});

Deno.test("ORDER_STATUS_CHANGED sem status recusa apontando data.status", () => {
  falha(
    { eventType: "ORDER_STATUS_CHANGED", data: { orderId: "ord-1" } },
    "data.status",
  );
});

Deno.test("ORDER_STATUS_CHANGED com latitude fora da faixa recusa", () => {
  falha(
    {
      eventType: "ORDER_STATUS_CHANGED",
      data: { orderId: "o", status: "PICKED_UP", location: { lat: 120, lng: 0 } },
    },
    "data.location.lat",
  );
});

Deno.test("DRIVER_LOCATION_UPDATED exige location", () => {
  ok({
    eventType: "DRIVER_LOCATION_UPDATED",
    data: { orderId: "ord-1", driverId: "drv-1", location: { lat: -23, lng: -46 } },
  });
  falha(
    { eventType: "DRIVER_LOCATION_UPDATED", data: { orderId: "ord-1" } },
    "data.location",
  );
});

Deno.test("DRIVER_ASSIGNED aceita driver completo e minimo", () => {
  ok({
    eventType: "DRIVER_ASSIGNED",
    data: {
      orderId: "ord-1",
      driver: {
        driverId: "drv-1",
        name: "Jose",
        phone: "+5511999999999",
        plateNumber: "ABC1D23",
        location: { lat: -23, lng: -46 },
      },
    },
  });
  ok({ eventType: "DRIVER_ASSIGNED", data: { orderId: "ord-1", driver: {} } });
});

Deno.test("ORDER_CANCELED e ORDER_EXPIRED aceitam motivo opcional", () => {
  ok({ eventType: "ORDER_CANCELED", data: { orderId: "ord-1" } });
  ok({
    eventType: "ORDER_EXPIRED",
    data: { orderId: "ord-1", reason: "Sem motorista" },
  });
});

Deno.test("evento desconhecido passa (handler responde 202 com alerta)", () => {
  const d = ok({ eventType: "ORDER_NEW", data: { orderId: "ord-9" } });
  assertEquals(d.eventType, "ORDER_NEW");
});

Deno.test("eventType ausente ou vazio recusa", () => {
  falha({ data: { orderId: "ord-1" } }, "eventType");
  falha({ eventType: "", data: {} }, "eventType");
});

Deno.test("eventId nao e obrigatorio (chave vem de orderId-status-timestamp)", () => {
  const d = ok({
    eventType: "ORDER_STATUS_CHANGED",
    data: { orderId: "ord-1", status: "ON_GOING" },
  });
  assertEquals(d.eventId, undefined);
});

Deno.test("data acima de 64 KB recusa", () => {
  falha({
    eventType: "ORDER_STATUS_CHANGED",
    data: { orderId: "ord-1", status: "X", blob: "a".repeat(70 * 1024) },
  }, "data");
});