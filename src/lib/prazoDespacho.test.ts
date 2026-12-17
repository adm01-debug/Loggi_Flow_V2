import { describe, expect, it } from "vitest";
import {
  MOTIVOS_AJUSTE_DESPACHO,
  precisaMotivo,
  situacaoPrazo,
} from "./prazoDespacho";

const amanha = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};
const ontem = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  // Fuso local, igual a hojeISO(): toISOString() aqui vira "hoje" local a partir das 21h em Brasília.
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

describe("situacaoPrazo", () => {
  it("entrega sem prazo do pedido", () => {
    expect(situacaoPrazo(null)).toBe("sem_prazo");
    expect(situacaoPrazo({})).toBe("sem_prazo");
  });

  it("sugerido gravado e nada confirmado ainda", () => {
    expect(
      situacaoPrazo({
        despacho_limite_sugerido: amanha(),
        despacho_limite: amanha(),
      }),
    ).toBe("pendente");
  });

  it("confirmado com data futura", () => {
    expect(
      situacaoPrazo({
        despacho_limite_sugerido: amanha(),
        despacho_limite: amanha(),
        despacho_limite_confirmado_em: new Date().toISOString(),
      }),
    ).toBe("confirmado");
  });

  it("confirmado, mas a data passou e a entrega nao saiu", () => {
    expect(
      situacaoPrazo(
        {
          despacho_limite_sugerido: ontem(),
          despacho_limite: ontem(),
          despacho_limite_confirmado_em: new Date().toISOString(),
        },
        "nf_emitida",
      ),
    ).toBe("vencido");
  });

  it("data vencida de uma entrega ja despachada nao conta como vencida", () => {
    expect(
      situacaoPrazo(
        {
          despacho_limite: ontem(),
          despacho_limite_confirmado_em: new Date().toISOString(),
        },
        "despachado",
      ),
    ).toBe("confirmado");
  });
});

describe("precisaMotivo", () => {
  it("confirmar o sugerido nao pede motivo", () => {
    expect(precisaMotivo("2026-12-18", "2026-12-18")).toBe(false);
  });

  it("ajustar para outra data pede motivo", () => {
    expect(precisaMotivo("2026-12-18", "2026-12-16")).toBe(true);
  });

  it("sem sugerido nao ha ajuste a justificar", () => {
    expect(precisaMotivo(null, "2026-12-16")).toBe(false);
  });
});

describe("MOTIVOS_AJUSTE_DESPACHO", () => {
  it("todo motivo tem codigo e rotulo", () => {
    for (const m of MOTIVOS_AJUSTE_DESPACHO) {
      expect(m.codigo).toMatch(/^[a-z_]+$/);
      expect(m.label.length).toBeGreaterThan(3);
    }
  });
});
