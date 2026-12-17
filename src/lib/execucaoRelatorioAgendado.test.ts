import { describe, expect, it } from "vitest";
import {
  TEXTO_AGUARDANDO_CICLO,
  TEXTO_NUNCA_ENVIADO,
  descreverExecucao,
  formatarDataHoraBR,
  minutosDeAtraso,
} from "./execucaoRelatorioAgendado";

const AGORA = new Date("2026-12-07T15:00:00Z");

describe("formatarDataHoraBR", () => {
  it("formata em pt-BR no fuso de Brasília", () => {
    expect(formatarDataHoraBR("2026-12-07T15:30:00Z")).toBe("07/12/2026 12:30");
  });

  it("devolve null para vazio ou data inválida", () => {
    expect(formatarDataHoraBR(null)).toBeNull();
    expect(formatarDataHoraBR(undefined)).toBeNull();
    expect(formatarDataHoraBR("")).toBeNull();
    expect(formatarDataHoraBR("lixo")).toBeNull();
  });
});

describe("minutosDeAtraso", () => {
  it("conta minutos inteiros e nunca fica negativo", () => {
    expect(minutosDeAtraso("2026-12-07T14:15:30Z", AGORA)).toBe(44);
    expect(minutosDeAtraso("2026-12-07T16:00:00Z", AGORA)).toBe(0);
    expect(minutosDeAtraso(null, AGORA)).toBe(0);
  });
});

describe("descreverExecucao", () => {
  it("sem datas: Nunca enviado / Aguardando próximo ciclo, sem atraso", () => {
    const r = descreverExecucao({ is_active: true }, AGORA);
    expect(r).toEqual({
      ultimoEnvio: TEXTO_NUNCA_ENVIADO,
      proximoEnvio: TEXTO_AGUARDANDO_CICLO,
      atrasado: false,
      minutosAtraso: 0,
    });
  });

  it("trata null do banco como ausente", () => {
    const r = descreverExecucao(
      { is_active: true, last_sent_at: null, next_send_at: null },
      AGORA,
    );
    expect(r.ultimoEnvio).toBe(TEXTO_NUNCA_ENVIADO);
    expect(r.proximoEnvio).toBe(TEXTO_AGUARDANDO_CICLO);
  });

  it("no prazo: mostra as duas datas e não sinaliza atraso", () => {
    const r = descreverExecucao(
      {
        is_active: true,
        last_sent_at: "2026-12-06T11:00:00Z",
        next_send_at: "2026-12-08T11:00:00Z",
      },
      AGORA,
    );
    expect(r.ultimoEnvio).toBe("06/12/2026 08:00");
    expect(r.proximoEnvio).toBe("08/12/2026 08:00");
    expect(r.atrasado).toBe(false);
  });

  it("atraso de exatamente 30 min ainda não sinaliza", () => {
    const r = descreverExecucao(
      { is_active: true, next_send_at: "2026-12-07T14:30:00Z" },
      AGORA,
    );
    expect(r.atrasado).toBe(false);
  });

  it("atraso acima de 30 min sinaliza e informa os minutos", () => {
    const r = descreverExecucao(
      { is_active: true, next_send_at: "2026-12-07T14:29:00Z" },
      AGORA,
    );
    expect(r.atrasado).toBe(true);
    expect(r.minutosAtraso).toBe(31);
  });

  it("inativo nunca é atrasado, mesmo com next_send_at antigo", () => {
    const r = descreverExecucao(
      { is_active: false, next_send_at: "2026-12-01T10:00:00Z" },
      AGORA,
    );
    expect(r.atrasado).toBe(false);
    expect(r.minutosAtraso).toBe(0);
  });
});
