import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { excedeTamanho, v1 } from "./contract.ts";

function ok(r: ReturnType<typeof v1.safeParse>) {
  if (!r.success) {
    throw new Error(
      "esperava sucesso, veio: " + JSON.stringify(r.error.issues),
    );
  }
  return r.data;
}

function falhou(r: ReturnType<typeof v1.safeParse>, caminho: string) {
  if (r.success) throw new Error("esperava falha em " + caminho);
  const achou = r.error.issues.some((i) =>
    (i.path.join(".") || "") === caminho ||
    i.path.join(".").startsWith(caminho + ".")
  );
  assert(
    achou,
    "caminho esperado " + caminho + ", veio " +
      JSON.stringify(r.error.issues.map((i) => i.path.join("."))),
  );
}

const base = { driver_id: "mot-1", vehicle_id: "vei-1", heart_rate: 88 };

Deno.test("biosync v1: aceita o minimo que o handler consome", () => {
  const d = ok(v1.safeParse(base));
  assertEquals(d.heart_rate, 88);
});

Deno.test("biosync v1: aceita envelope de telemetria com metrics", () => {
  const d = ok(
    v1.safeParse({
      ...base,
      device_id: "dev-9",
      captured_at: "2026-12-19T10:00:00Z",
      metrics: [
        { name: "hr", value: 88, unit: "bpm" },
        { name: "spo2", value: 97 },
      ],
      fatigue_index: "HIGH",
    }),
  );
  assertEquals(d.metrics?.length, 2);
});

Deno.test("biosync v1: body livre (sem driver_id) recebe 422", () => {
  falhou(v1.safeParse({ qualquer: "coisa" }), "driver_id");
});

Deno.test("biosync v1: heart_rate texto nao passa (B-04)", () => {
  falhou(v1.safeParse({ ...base, heart_rate: "200" }), "heart_rate");
});

Deno.test("biosync v1: heart_rate fora da faixa fisiologica nao passa", () => {
  falhou(v1.safeParse({ ...base, heart_rate: 0 }), "heart_rate");
  falhou(v1.safeParse({ ...base, heart_rate: 301 }), "heart_rate");
});

Deno.test("biosync v1: metrica sem value aponta o caminho", () => {
  falhou(
    v1.safeParse({ ...base, metrics: [{ name: "hr" }] }),
    "metrics.0.value",
  );
});

Deno.test("biosync v1: fatigue_index fora dos tres niveis nao passa", () => {
  falhou(v1.safeParse({ ...base, fatigue_index: "ALTO" }), "fatigue_index");
});

Deno.test("biosync v1: campo desconhecido e recusado (strict)", () => {
  falhou(v1.safeParse({ ...base, injetado: 1 }), "");
});

Deno.test("excedeTamanho: limite de 64 KB", () => {
  assertEquals(excedeTamanho("x".repeat(64 * 1024)), false);
  assertEquals(excedeTamanho("x".repeat(64 * 1024 + 1)), true);
});