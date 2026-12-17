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

// --- Achado 5 (grupo C): o candidato nascia do dia UTC da referencia, nao do
// dia local. Entre 21:00 e 24:00 locais o instante UTC ja virou o dia e o local
// nao: o horario correto do dia local era descartado. Forca bruta contra uma
// implementacao de referencia (varredura dia a dia) acusou 1.046 divergencias,
// TODAS com time_of_day 22:00/23:00; o pior caso perdia um mes inteiro.

Deno.test("diario 22:00: antes da hora local, sai hoje (nao amanha)", () => {
  // 2026-12-01T00:30:00Z = 30/11 21:30 no Brasil; 22:00 local e 30 min depois.
  const ref = new Date("2026-12-01T00:30:00Z");
  assertEquals(
    iso(proximoEnvio(ref, { frequency: "daily", time_of_day: "22:00:00" })),
    "2026-12-01T01:00:00.000Z",
  );
});

Deno.test(
  "diario 23:00: dia local virou o mes, candidato segue no dia local",
  () => {
    // 2026-12-01T01:30:00Z = 30/11 22:30 local; 23:00 local = 2026-12-01T02:00Z.
    const ref = new Date("2026-12-01T01:30:00Z");
    assertEquals(
      iso(proximoEnvio(ref, { frequency: "daily", time_of_day: "23:00:00" })),
      "2026-12-01T02:00:00.000Z",
    );
  },
);

Deno.test(
  "semanal 22:00: no proprio dia local, antes da hora, sai hoje",
  () => {
    // 2026-12-08T00:30:00Z = 07/12 21:30 local, uma segunda-feira (day_of_week 1).
    const ref = new Date("2026-12-08T00:30:00Z");
    const d = proximoEnvio(ref, {
      frequency: "weekly",
      time_of_day: "22:00:00",
      day_of_week: 1,
    });
    assertEquals(iso(d), "2026-12-08T01:00:00.000Z");
    // 07/12 as 22:00 locais continua sendo segunda-feira.
    assertEquals(new Date(d.getTime() - 3 * 3600_000).getUTCDay(), 1);
  },
);

Deno.test(
  "semanal 23:00: uma semana de atraso quando o dia local e ignorado",
  () => {
    // 2026-12-07T02:30:00Z = 06/12 23:30 local (domingo, day_of_week 0): a
    // ocorrencia das 23:00 locais de domingo ja passou, a proxima e em 7 dias.
    const ref = new Date("2026-12-07T02:30:00Z");
    assertEquals(
      iso(
        proximoEnvio(ref, {
          frequency: "weekly",
          time_of_day: "23:00:00",
          day_of_week: 0,
        }),
      ),
      "2026-12-14T02:00:00.000Z",
    );
  },
);

Deno.test("mensal dia 31 as 22:00: o caso do mes inteiro perdido", () => {
  // 2026-12-01T00:30:00Z = 30/11 21:30 local. Novembro tem 30 dias, entao o
  // "dia 31" cai em 30/11 as 22:00 locais = 2026-12-01T01:00Z, 30 min depois.
  // Pelo dia UTC o candidato ia para 31/12 22:00 local = 2027-01-01T01:00Z.
  const ref = new Date("2026-12-01T00:30:00Z");
  assertEquals(
    iso(
      proximoEnvio(ref, {
        frequency: "monthly",
        time_of_day: "22:00:00",
        day_of_month: 31,
      }),
    ),
    "2026-12-01T01:00:00.000Z",
  );
});

Deno.test("mensal dia 10 as 23:00: respeita o dia local", () => {
  // 2026-12-11T01:30:00Z = 10/12 22:30 local; 23:00 local do dia 10 ainda vem.
  const ref = new Date("2026-12-11T01:30:00Z");
  assertEquals(
    iso(
      proximoEnvio(ref, {
        frequency: "monthly",
        time_of_day: "23:00:00",
        day_of_month: 10,
      }),
    ),
    "2026-12-11T02:00:00.000Z",
  );
});
