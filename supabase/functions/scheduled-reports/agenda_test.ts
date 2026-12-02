import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { proximoEnvio } from "./agenda.ts";

// Ficha 06-03: nada lia frequency/time_of_day/day_of_week/day_of_month —
// o "agendado" do relatório agendado não existia.
const iso = (d: Date) => d.toISOString();

Deno.test("diario: cai no mesmo dia quando a hora ainda nao passou", () => {
  // 08:00 no Brasil = 11:00Z (UTC-3, sem horario de verao desde 2019).
  const ref = new Date("2026-12-02T09:00:00Z");
  assertEquals(
    iso(proximoEnvio(ref, { frequency: "daily", time_of_day: "08:00:00" })),
    "2026-12-02T11:00:00.000Z",
  );
});

Deno.test("diario: vai para o dia seguinte quando a hora ja passou", () => {
  const ref = new Date("2026-12-02T12:00:00Z");
  assertEquals(
    iso(proximoEnvio(ref, { frequency: "daily", time_of_day: "08:00:00" })),
    "2026-12-03T11:00:00.000Z",
  );
});

Deno.test("diario sem time_of_day usa o default da coluna (08:00)", () => {
  const ref = new Date("2026-12-02T12:00:00Z");
  assertEquals(
    iso(proximoEnvio(ref, { frequency: "daily", time_of_day: null })),
    "2026-12-03T11:00:00.000Z",
  );
});

Deno.test("semanal: proxima segunda-feira, nunca o mesmo instante", () => {
  // 2026-12-02 e uma quarta-feira; day_of_week 1 = segunda.
  const ref = new Date("2026-12-02T12:00:00Z");
  const d = proximoEnvio(ref, {
    frequency: "weekly",
    time_of_day: "08:00:00",
    day_of_week: 1,
  });
  assertEquals(iso(d), "2026-12-07T11:00:00.000Z");
  // 2026-12-07 as 08:00 locais e uma segunda-feira.
  assertEquals(new Date(d.getTime() - 3 * 3600_000).getUTCDay(), 1);
});

Deno.test("semanal: no proprio dia, antes da hora, sai hoje", () => {
  // 2026-12-07 e segunda; 09:00Z = 06:00 local, antes das 08:00.
  const ref = new Date("2026-12-07T09:00:00Z");
  assertEquals(
    iso(
      proximoEnvio(ref, {
        frequency: "weekly",
        time_of_day: "08:00:00",
        day_of_week: 1,
      }),
    ),
    "2026-12-07T11:00:00.000Z",
  );
});

Deno.test(
  "mensal: dia 31 em mes curto cai no ultimo dia, nao vira o mes",
  () => {
    const ref = new Date("2027-01-31T23:00:00Z");
    // Fevereiro de 2027 tem 28 dias.
    assertEquals(
      iso(
        proximoEnvio(ref, {
          frequency: "monthly",
          time_of_day: "08:00:00",
          day_of_month: 31,
        }),
      ),
      "2027-02-28T11:00:00.000Z",
    );
  },
);

Deno.test("mensal: mesmo mes quando o dia ainda nao chegou", () => {
  const ref = new Date("2026-12-02T12:00:00Z");
  assertEquals(
    iso(
      proximoEnvio(ref, {
        frequency: "monthly",
        time_of_day: "08:00:00",
        day_of_month: 10,
      }),
    ),
    "2026-12-10T11:00:00.000Z",
  );
});

Deno.test("frequencia desconhecida nao trava: trata como diaria", () => {
  const ref = new Date("2026-12-02T12:00:00Z");
  assertEquals(
    iso(
      proximoEnvio(ref, { frequency: "sexta-feira 13", time_of_day: "08:00" }),
    ),
    "2026-12-03T11:00:00.000Z",
  );
});

Deno.test("o resultado e sempre estritamente depois da referencia", () => {
  const ref = new Date("2026-12-02T11:00:00Z"); // exatamente a hora do envio
  for (const f of ["daily", "weekly", "monthly"]) {
    const d = proximoEnvio(ref, {
      frequency: f,
      time_of_day: "08:00:00",
      day_of_week: 3,
      day_of_month: 2,
    });
    if (d <= ref) throw new Error(`${f} devolveu ${iso(d)} <= ${iso(ref)}`);
  }
});
