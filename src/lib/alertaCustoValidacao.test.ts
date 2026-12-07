import { describe, expect, it } from "vitest";
import {
  alertaParaForm,
  validarAlertaCusto,
  type AlertaCustoFormValues,
} from "./alertaCustoValidacao";
import type { AlertaCusto } from "@/hooks/logistics/useCostAlerts";

const alerta: AlertaCusto = {
  id: "a-1",
  tipo: "rota",
  transportadora_id: null,
  estado_destino: "SP",
  limite_mensal: 5000,
  limite_por_entrega: null,
  ativo: true,
  notificar_percentual: 80,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  created_by: null,
};

const valido: AlertaCustoFormValues = {
  tipo: "global",
  transportadora_id: "",
  estado_destino: "",
  limite_mensal: "1000",
  limite_por_entrega: "",
  notificar_percentual: "80",
  ativo: true,
};

describe("alertaParaForm", () => {
  it("converte o alerta em texto editável, com nulos viram vazio", () => {
    expect(alertaParaForm(alerta)).toEqual({
      tipo: "rota",
      transportadora_id: "",
      estado_destino: "SP",
      limite_mensal: "5000",
      limite_por_entrega: "",
      notificar_percentual: "80",
      ativo: true,
    });
  });
});

describe("validarAlertaCusto", () => {
  it("aceita alerta global e grava nulo no que o tipo não usa", () => {
    const r = validarAlertaCusto({
      ...valido,
      transportadora_id: "t-antiga",
      estado_destino: "RJ",
    });
    expect(r).toEqual({
      ok: true,
      payload: {
        tipo: "global",
        transportadora_id: null,
        estado_destino: null,
        limite_mensal: 1000,
        limite_por_entrega: null,
        notificar_percentual: 80,
        ativo: true,
      },
    });
  });

  it("aceita vírgula decimal e limite por entrega", () => {
    const r = validarAlertaCusto({
      ...valido,
      limite_mensal: "1500,50",
      limite_por_entrega: "99,9",
    });
    expect(r.ok && r.payload.limite_mensal).toBe(1500.5);
    expect(r.ok && r.payload.limite_por_entrega).toBe(99.9);
  });

  it("recusa limite mensal vazio, zero ou negativo", () => {
    for (const v of ["", "0", "-5", "abc"]) {
      const r = validarAlertaCusto({ ...valido, limite_mensal: v });
      expect(r.ok).toBe(false);
      expect(!r.ok && r.erros.limite_mensal).toBeTruthy();
    }
  });

  it("recusa limite por entrega preenchido e não positivo", () => {
    const r = validarAlertaCusto({ ...valido, limite_por_entrega: "0" });
    expect(!r.ok && r.erros.limite_por_entrega).toBeTruthy();
  });

  it("recusa percentual fora de 1..100 ou fracionado", () => {
    for (const v of ["0", "101", "50.5", ""]) {
      const r = validarAlertaCusto({ ...valido, notificar_percentual: v });
      expect(!r.ok && r.erros.notificar_percentual).toBeTruthy();
    }
  });

  it("exige transportadora no tipo transportadora", () => {
    const r = validarAlertaCusto({ ...valido, tipo: "transportadora" });
    expect(!r.ok && r.erros.transportadora_id).toBeTruthy();
    const ok = validarAlertaCusto({
      ...valido,
      tipo: "transportadora",
      transportadora_id: "t-1",
      estado_destino: "SP",
    });
    expect(ok.ok && ok.payload.transportadora_id).toBe("t-1");
    expect(ok.ok && ok.payload.estado_destino).toBeNull();
  });

  it("exige estado de destino no tipo rota", () => {
    const r = validarAlertaCusto({ ...valido, tipo: "rota" });
    expect(!r.ok && r.erros.estado_destino).toBeTruthy();
    const ok = validarAlertaCusto({
      ...valido,
      tipo: "rota",
      estado_destino: "MG",
    });
    expect(ok.ok && ok.payload.estado_destino).toBe("MG");
  });
});
