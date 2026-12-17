import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  atrasoEmDiasUteis,
  diasUteisEntre,
  FERIADOS_NACIONAIS_FIXOS,
} from "./diasUteis.ts";

Deno.test("diasUteisEntre pula fim de semana", () => {
  // sexta 2026-12-11 -> segunda 2026-12-14: só a sexta conta
  assertEquals(
    diasUteisEntre(new Date("2026-12-11T10:00:00Z"), new Date("2026-12-14T10:00:00Z")),
    1,
  );
});

Deno.test("diasUteisEntre pula feriado nacional", () => {
  // 2026-12-24 (qui) -> 2026-12-28 (seg): 24 e 28? 28 é exclusivo; 25 é feriado
  assertEquals(
    diasUteisEntre(new Date("2026-12-24T09:00:00Z"), new Date("2026-12-28T09:00:00Z")),
    1,
  );
});

Deno.test("diasUteisEntre devolve 0 quando fim não é posterior", () => {
  const d = new Date("2026-12-11T10:00:00Z");
  assertEquals(diasUteisEntre(d, d), 0);
  assertEquals(diasUteisEntre(d, new Date("2026-12-10T10:00:00Z")), 0);
  assertEquals(diasUteisEntre(new Date("nao-e-data"), d), 0);
});

Deno.test("atrasoEmDiasUteis zera previsão no futuro ou inválida", () => {
  const hoje = new Date("2026-12-14T12:00:00Z");
  assertEquals(atrasoEmDiasUteis("2026-12-18", hoje), 0);
  assertEquals(atrasoEmDiasUteis("2026-12-14", hoje), 0);
  assertEquals(atrasoEmDiasUteis(null, hoje), 0);
  assertEquals(atrasoEmDiasUteis("18/12/2026", hoje), 0);
});

Deno.test("atrasoEmDiasUteis conta só dias úteis vencidos", () => {
  // previsão qui 2026-12-10, hoje seg 2026-12-14 -> sex 11 e seg 14 = 2
  assertEquals(atrasoEmDiasUteis("2026-12-10", new Date("2026-12-14T08:00:00Z")), 2);
  // previsão sex 2026-12-04 -> hoje seg 2026-12-14: 7,8,9,10,11,14 = 6
  assertEquals(atrasoEmDiasUteis("2026-12-04", new Date("2026-12-14T08:00:00Z")), 6);
});

Deno.test("FERIADOS_NACIONAIS_FIXOS cobre 25/12 e 01/01", () => {
  assert(FERIADOS_NACIONAIS_FIXOS.has("12-25"));
  assert(FERIADOS_NACIONAIS_FIXOS.has("01-01"));
});
