import { afterEach, describe, expect, it, vi } from "vitest";
import { todayISO } from "./formatters";
import {
  MOTIVOS_AJUSTE_DESPACHO,
  precisaMotivo,
  situacaoPrazo,
} from "./prazoDespacho";

const diaRelativo = (dias: number) => {
  const [ano, mes, dia] = todayISO().split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
};
const amanha = () => diaRelativo(1);
const ontem = () => diaRelativo(-1);

afterEach(() => {
  vi.useRealTimers();
});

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

  it("as 22h em Brasilia o prazo de hoje ainda nao venceu", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T01:00:00Z")); // 22h de 21/12 em Brasilia
    expect(
      situacaoPrazo(
        {
          despacho_limite: "2026-12-21",
          despacho_limite_confirmado_em: "2026-12-20T12:00:00Z",
        },
        "nf_emitida",
      ),
    ).toBe("confirmado");
  });

  it("as 22h em Brasilia o prazo de ontem ja venceu", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T01:00:00Z"));
    expect(
      situacaoPrazo(
        {
          despacho_limite: "2026-12-20",
          despacho_limite_confirmado_em: "2026-12-19T12:00:00Z",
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
