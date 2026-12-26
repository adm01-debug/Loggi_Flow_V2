import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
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
  const achou = r.error.issues.some(
    (i) =>
      (i.path.join(".") || "") === caminho ||
      i.path.join(".").startsWith(caminho + "."),
  );
  assert(
    achou,
    "caminho esperado " +
      caminho +
      ", veio " +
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

Deno.test(
  "biosync v1: heart_rate texto numerico continua aceito (requireNumber)",
  () => {
    // Medido: `requireNumber` coerge texto, entao `{"heart_rate":"88"}` responde
    // 200 hoje. A coercao do schema devolve o numero, como o handler ja fazia.
    assertEquals(
      ok(v1.safeParse({ ...base, heart_rate: "88" })).heart_rate,
      88,
    );
    assertEquals(
      ok(v1.safeParse({ ...base, heart_rate: " 88 " })).heart_rate,
      88,
    );
  },
);

Deno.test("biosync v1: heart_rate texto nao numerico nao passa (B-04)", () => {
  falhou(v1.safeParse({ ...base, heart_rate: "abc" }), "heart_rate");
  falhou(v1.safeParse({ ...base, heart_rate: "" }), "heart_rate");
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

Deno.test(
  "biosync v1: etiqueta de fadiga fora de LOW/MEDIUM/HIGH continua aceita",
  () => {
    // `optionalString` aceita qualquer texto e a coluna e `TEXT NOT NULL` sem
    // CHECK: medido, `"MODERADO"`, `"low"` e `"HIGH "` gravam hoje. O teto de
    // tamanho tambem nao existe la, so o do corpo.
    assertEquals(
      ok(v1.safeParse({ ...base, fatigue_index: "MODERADO" })).fatigue_index,
      "MODERADO",
    );
    assertEquals(
      ok(v1.safeParse({ ...base, fatigue_index: "low" })).fatigue_index,
      "low",
    );
    assertEquals(
      ok(v1.safeParse({ ...base, fatigue_index: "HIGH " })).fatigue_index,
      "HIGH",
    );
  },
);

Deno.test(
  "biosync v1: identificador longo continua aceito (sem maxLength)",
  () => {
    // `parse.ts:24-25` chama `requireString` sem `maxLength`: id de 65 caracteres
    // grava hoje. Vale para `event_time`, que `index.ts:82` le cru.
    const longo = "x".repeat(65);
    const d = ok(
      v1.safeParse({
        ...base,
        driver_id: longo,
        vehicle_id: longo,
        device_id: longo,
        event_time: "2026-12-19T10:00:00.123456789-03:00[America/Sao_Paulo]",
      }),
    );
    assertEquals(d.driver_id, longo);
    assert((d.event_time?.length ?? 0) > 40);
  },
);

Deno.test(
  "biosync v1: metrics que o handler nao le nao derruba a leitura",
  () => {
    // Medido: chave extra na metrica, `value` como texto e lote longo passam em
    // `parse.ts`, que nem olha `metrics[]`.
    const d = ok(
      v1.safeParse({
        ...base,
        metrics: [
          { name: "bateria", value: "87", unit: "%", source: "firmware-2.1" },
          ...Array.from({ length: 120 }, (_, i) => ({ name: "hr", value: i })),
        ],
      }),
    );
    assertEquals(d.metrics?.length, 121);
  },
);

Deno.test(
  "biosync v1: campo desconhecido nao derruba a leitura (passthrough)",
  () => {
    // Era `.strict()` enquanto o schema nao chegava ao handler, entao a recusa
    // nunca aconteceu de verdade. Ligado ao handler, `.strict()` passaria a
    // descartar a leitura inteira quando a banda mandasse um campo acessorio
    // (bateria, firmware) — e `parse.ts` ignora chave que nao conhece. O
    // batimento, que dispara o alerta de fadiga, vale mais que o campo extra.
    const d = ok(v1.safeParse({ ...base, injetado: 1 }));
    assertEquals(d.heart_rate, base.heart_rate);
  },
);

Deno.test("excedeTamanho: limite de 64 KB", () => {
  assertEquals(excedeTamanho("x".repeat(64 * 1024)), false);
  assertEquals(excedeTamanho("x".repeat(64 * 1024 + 1)), true);
});

Deno.test(
  "biosync v1: opcional como null continua aceito (paridade parse.ts)",
  () => {
    // `optionalString` trata null/"" como ausencia e devolve o default LOW: a
    // ligacao ao handler nao pode transformar isso em 422.
    const d = ok(
      v1.safeParse({
        ...base,
        fatigue_index: null,
        device_id: null,
        captured_at: null,
        metrics: null,
        event_time: null,
        timestamp: null,
      }),
    );
    assertEquals(d.fatigue_index, null);
    const vazio = ok(v1.safeParse({ ...base, fatigue_index: "" }));
    assertEquals(vazio.fatigue_index, "");
  },
);

Deno.test(
  "biosync v1: identificador so com espaco e recusado (requireString)",
  () => {
    falhou(v1.safeParse({ ...base, driver_id: "   " }), "driver_id");
    falhou(v1.safeParse({ ...base, vehicle_id: " " }), "vehicle_id");
  },
);
