import { assertEquals } from "jsr:@std/assert";
import {
  montarOcorrenciaDeColeta,
  precisaReporColeta,
  validarOcorrenciaDeColeta,
} from "./coletaFrustrada.ts";

Deno.test("sem motivo de baixa a ocorrencia nao sai", () => {
  assertEquals(validarOcorrenciaDeColeta({ pickupId: 10 }), [
    "Escolha o motivo da baixa",
  ]);
  assertEquals(montarOcorrenciaDeColeta({ pickupId: 10 }), null);
});

Deno.test("sem coleta da RTE a ocorrencia nao sai", () => {
  assertEquals(validarOcorrenciaDeColeta({ writeoffId: 3 }), [
    "Informe a coleta da RTE (id da coleta)",
  ]);
});

Deno.test("monta o corpo com motivo, observacao e finalizacao", () => {
  assertEquals(
    montarOcorrenciaDeColeta({
      pickupId: "10",
      writeoffId: "3",
      writeoffObservation: "  portao fechado  ",
      finalizingOccurrence: true,
    }),
    {
      pickupId: 10,
      writeoffId: 3,
      writeoffObservation: "portao fechado",
      finalizingOccurrence: true,
    },
  );
});

Deno.test("observacao vazia vira null e finalizar falso continua falso", () => {
  assertEquals(
    montarOcorrenciaDeColeta({ pickupId: 10, writeoffId: 3, writeoffObservation: "   " }),
    { pickupId: 10, writeoffId: 3, writeoffObservation: null, finalizingOccurrence: false },
  );
});

Deno.test("reposicao exige configuracao ligada e coleta finalizada", () => {
  const base = { pickupId: 1, writeoffId: 2, finalizingOccurrence: true };
  assertEquals(precisaReporColeta(base), false);
  assertEquals(precisaReporColeta(base, { reporColetaFrustrada: false }), false);
  assertEquals(precisaReporColeta(base, { reporColetaFrustrada: true }), true);
  assertEquals(
    precisaReporColeta(
      { ...base, finalizingOccurrence: false },
      { reporColetaFrustrada: true },
    ),
    false,
  );
});
