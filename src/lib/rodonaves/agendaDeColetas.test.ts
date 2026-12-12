import { describe, expect, it } from "vitest";
import {
  CAPACIDADE_DIARIA_PADRAO,
  chaveDoDia,
  montarAgenda,
  resumoDoDia,
  type ColetaDaAgenda,
} from "./agendaDeColetas";

const coleta = (
  id: string,
  data: string,
  extra: Partial<ColetaDaAgenda> = {},
): ColetaDaAgenda => ({
  id,
  numero_coleta: `COL-${id}`,
  data_prevista_coleta: data,
  status: "solicitada",
  transportadora: "Rodonaves",
  ...extra,
});

describe("chaveDoDia", () => {
  it("usa o fuso local, nao UTC", () => {
    // 22h local de 12/12 nao pode virar 13/12.
    expect(chaveDoDia(new Date(2026, 11, 12, 22, 0, 0))).toBe("2026-12-12");
  });

  it("devolve null para data invalida", () => {
    expect(chaveDoDia("xx")).toBeNull();
  });
});

describe("montarAgenda", () => {
  it("agrupa por dia e marca o excedente de doca", () => {
    const agenda = montarAgenda(
      [
        coleta("1", "2026-12-12T09:00:00"),
        coleta("2", "2026-12-12T10:00:00"),
        coleta("3", "2026-12-12T11:00:00"),
      ],
      { capacidadePorDia: { "2026-12-12": 2 } },
    );
    expect(agenda).toHaveLength(1);
    expect(agenda[0].total).toBe(3);
    expect(agenda[0].excedente).toBe(1);
    expect(resumoDoDia(agenda[0])).toBe("3/2 — 1 acima da doca");
  });

  it("usa a capacidade padrao quando o dia nao tem configuracao", () => {
    const agenda = montarAgenda([coleta("1", "2026-12-15T09:00:00")]);
    expect(agenda[0].capacidade).toBe(CAPACIDADE_DIARIA_PADRAO);
    expect(agenda[0].excedente).toBe(0);
    expect(resumoDoDia(agenda[0])).toBe(`1/${CAPACIDADE_DIARIA_PADRAO} na doca`);
  });

  it("nao conta coleta finalizada", () => {
    const agenda = montarAgenda([
      coleta("1", "2026-12-12T09:00:00"),
      coleta("2", "2026-12-12T10:00:00", { status: "finalizada" }),
    ]);
    expect(agenda[0].total).toBe(1);
  });

  it("ignora data invalida e ordena por dia", () => {
    const agenda = montarAgenda([
      coleta("2", "2026-12-20T09:00:00"),
      coleta("1", "2026-12-12T09:00:00"),
      coleta("x", "xx"),
    ]);
    expect(agenda.map((d) => d.dia)).toEqual(["2026-12-12", "2026-12-20"]);
  });

  it("ordena as coletas do dia pela hora prevista", () => {
    const agenda = montarAgenda([
      coleta("b", "2026-12-12T15:00:00"),
      coleta("a", "2026-12-12T08:00:00"),
    ]);
    expect(agenda[0].coletas.map((c) => c.id)).toEqual(["a", "b"]);
  });
});
