import { describe, expect, it } from "vitest";
import {
  eventosDoRastreio,
  rastreioSemEventos,
  type EventoTimeline,
} from "./trackingTypes";

const eventoSpec = {
  eventCode: "1",
  procedaCode: "1",
  description: "Mercadoria coletada",
  date: "2026-12-01T09:15:00",
  city: "PORTO ALEGRE",
  state: "RS",
  branch: "POA",
};

describe("eventosDoRastreio", () => {
  it("le events[] do spec v3 em camelCase", () => {
    const r = eventosDoRastreio({
      success: true,
      data: { protocolNumber: "123", events: [eventoSpec] },
    });

    expect(r.vazio).toBe(false);
    expect(r.protocolNumber).toBe("123");
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject<Partial<EventoTimeline>>({
      codigo: "1",
      descricao: "Mercadoria coletada",
      data: "2026-12-01",
      hora: "09:15",
      cidade: "PORTO ALEGRE",
      uf: "RS",
      filial: "POA",
    });
  });

  it("mantem compatibilidade com Events[] e Tracking[] antigos", () => {
    const r = eventosDoRastreio({
      success: true,
      data: {
        Events: [
          {
            EventCode: 6,
            Description: "Entregue",
            EventDate: "2026-12-02",
            EventTime: "14:30",
          },
        ],
      },
    });

    expect(r.events[0].codigo).toBe("6");
    expect(r.events[0].descricao).toBe("Entregue");
    expect(r.events[0].data).toBe("2026-12-02");
    expect(r.events[0].hora).toBe("14:30");

    const legado = eventosDoRastreio({
      data: {
        Tracking: [
          {
            CodigoOcorrencia: 3,
            DescricaoOcorrencia: "Saiu para entrega",
            DataOcorrencia: "2026-12-02",
            HoraOcorrencia: "08:00",
            Cidade: "CANOAS",
            UF: "RS",
            Filial: "CNO",
          },
        ],
      },
    });

    expect(legado.events[0]).toMatchObject({
      codigo: "3",
      descricao: "Saiu para entrega",
      cidade: "CANOAS",
      filial: "CNO",
    });
  });

  it("trata 204, corpo nulo e payload vazio como estado vazio", () => {
    for (const payload of [null, undefined, {}, { success: true, data: null }]) {
      const r = eventosDoRastreio(payload);
      expect(r.events).toEqual([]);
      expect(r.vazio).toBe(true);
    }

    expect(rastreioSemEventos({ data: { events: [] } })).toBe(true);
    expect(rastreioSemEventos({ data: { events: [eventoSpec] } })).toBe(false);
  });

  it("usa o codigo no texto quando o evento nao traz descricao", () => {
    const r = eventosDoRastreio({ events: [{ eventCode: "98" }] });
    expect(r.events[0].descricao).toBe("Codigo 98");
  });

  it("descarta itens que nao sao objeto e nao inventa data", () => {
    const r = eventosDoRastreio({
      events: [null, "x", { description: "Sem data" }],
    });
    expect(r.events).toHaveLength(1);
    expect(r.events[0].data).toBe("");
    expect(r.events[0].hora).toBe("");
  });

  it("aceita a lista solta de eventos", () => {
    const r = eventosDoRastreio([eventoSpec]);
    expect(r.events).toHaveLength(1);
    expect(r.vazio).toBe(false);
  });
});