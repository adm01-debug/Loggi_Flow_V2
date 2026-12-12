import { assertEquals } from "jsr:@std/assert@1";
import {
  CONTA_RTE_ESPERADA,
  diasDesde,
  divergenciasDaConta,
  precisaRevisao,
  resumoDaConta,
} from "./contaRte.ts";

const agora = new Date(2026, 11, 17, 12, 0, 0);

Deno.test("contrato registra Diamond e filial 207", () => {
  assertEquals(CONTA_RTE_ESPERADA.rank, "Diamond");
  assertEquals(CONTA_RTE_ESPERADA.companyIds, [1, 22]);
});

Deno.test("situacao igual ao esperado nao gera aviso", () => {
  assertEquals(
    divergenciasDaConta({ rank: "diamond", filial: "207 — Vila Guilherme" }),
    [],
  );
});

Deno.test("rank diferente gera aviso", () => {
  const avisos = divergenciasDaConta({ rank: "Gold" });
  assertEquals(avisos.length, 1);
  assertEquals(avisos[0].includes("Gold"), true);
});

Deno.test("filial diferente gera aviso", () => {
  const avisos = divergenciasDaConta({ filial: "200 — Osasco" });
  assertEquals(avisos, [
    "A filial vinculada mudou de 207 — Vila Guilherme para 200 — Osasco — conferir prazo e coleta.",
  ]);
});

Deno.test("nunca registrado exige revisao", () => {
  assertEquals(precisaRevisao(null, agora), true);
  assertEquals(diasDesde(null, agora), null);
});

Deno.test("revisao semanal", () => {
  assertEquals(diasDesde("2026-12-10T12:00:00.000Z", agora), 7);
  assertEquals(precisaRevisao("2026-12-10T12:00:00.000Z", agora), true);
  assertEquals(precisaRevisao("2026-12-15T12:00:00.000Z", agora), false);
});

Deno.test("resumo mostra o que falta", () => {
  assertEquals(
    resumoDaConta({ rank: "Diamond" }),
    "Rank Diamond · Filial não registrada · Status comercial não registrado",
  );
});
