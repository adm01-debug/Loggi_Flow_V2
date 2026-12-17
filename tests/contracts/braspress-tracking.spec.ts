// Timeline do rastreio Braspress — etapas 036 e 037 do
// PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.
//
// Duas regras caras de errar: (1) v1/v2 nao tem timeline, so o ultimo status —
// a tela nao pode ficar vazia por isso; (2) a data vem em `DD/MM/YYYY HH:mm` no
// horario de Brasilia, e um evento das 23h pertence ao dia dele, nao ao dia
// seguinte em UTC.
import { describe, expect, it } from "vitest";

import {
  dataBraspressParaIso,
  normalizarTimelineBraspress,
} from "../../supabase/functions/_shared/braspressTracking";

describe("dataBraspressParaIso", () => {
  it("23:30 do dia 12 continua sendo 12 no calendario de Brasilia", () => {
    const data = dataBraspressParaIso("12/12/2026 23:30");

    expect(data?.isoLocal).toBe("2026-12-12T23:30:00-03:00");
    expect(data?.isoUtc).toBe("2026-12-13T02:30:00.000Z");
    expect(data?.diaLocal).toBe("2026-12-12");
  });

  it("aceita ISO com Z e mantem o dia de Brasilia", () => {
    const data = dataBraspressParaIso("2026-12-13T02:30:00Z");

    expect(data?.diaLocal).toBe("2026-12-12");
    expect(data?.isoLocal).toBe("2026-12-12T23:30:00-03:00");
  });

  it("data inexistente nao vira data inventada", () => {
    expect(dataBraspressParaIso("31/02/2026 10:00")).toBeNull();
    expect(dataBraspressParaIso("12/13/2026 10:00")).toBeNull();
    expect(dataBraspressParaIso("")).toBeNull();
    expect(dataBraspressParaIso(null)).toBeNull();
    expect(dataBraspressParaIso(12345)).toBeNull();
  });

  it("data sem hora conta como inicio do dia", () => {
    const data = dataBraspressParaIso("01/03/2026");

    expect(data?.isoLocal).toBe("2026-03-01T00:00:00-03:00");
    expect(data?.diaLocal).toBe("2026-03-01");
  });
});

describe("normalizarTimelineBraspress", () => {
  it("v3 ordena a timeline cronologicamente e le a fase do statusEntrega", () => {
    const timeline = normalizarTimelineBraspress({
      statusEntrega: "ENTREGUE",
      timeline: [
        { descricao: "Entrega Realizada", data: "14/12/2026 09:12" },
        { descricao: "Encomenda na Origem (Braspress)", data: "11/12/2026 18:00" },
        { descricao: "Em Transito", data: "12/12/2026 23:30" },
        { descricao: "Saiu Para Entrega", data: "14/12/2026 06:40" },
      ],
    });

    expect(timeline.temTimeline).toBe(true);
    expect(timeline.eventos.map((evento) => evento.descricao)).toEqual([
      "Encomenda na Origem (Braspress)",
      "Em Transito",
      "Saiu Para Entrega",
      "Entrega Realizada",
    ]);
    expect(timeline.eventos.map((evento) => evento.fase)).toEqual([
      "coletado",
      "transferencia",
      "em_rota",
      "entregue",
    ]);
    expect(timeline.faseAtual).toBe("entregue");
    expect(timeline.statusAtual).toBe("entregue");
    expect(timeline.eventos[1].data?.diaLocal).toBe("2026-12-12");
  });

  it("v1/v2 sem timeline usa dataOcorrencia + ultimaOcorrencia", () => {
    const timeline = normalizarTimelineBraspress({
      dataOcorrencia: "12/12/2026 23:30",
      ultimaOcorrencia: "Saiu Para Entrega",
      status: "EM_TRANSITO",
    });

    expect(timeline.temTimeline).toBe(false);
    expect(timeline.eventos).toHaveLength(1);
    expect(timeline.eventos[0].fase).toBe("em_rota");
    expect(timeline.faseAtual).toBe("transferencia");
  });

  it("PENDENTE nao inventa fase (a doc nao diz onde ele esta)", () => {
    const timeline = normalizarTimelineBraspress({ statusEntrega: "PENDENTE" });

    expect(timeline.faseAtual).toBeNull();
    expect(timeline.eventos).toEqual([]);
  });

  it("evento sem data vai para o fim sem derrubar a ordem dos demais", () => {
    const timeline = normalizarTimelineBraspress({
      timeline: [
        { descricao: "Sem data ainda" },
        { descricao: "Em Transito", data: "12/12/2026 10:00" },
      ],
    });

    expect(timeline.eventos.map((evento) => evento.descricao)).toEqual([
      "Em Transito",
      "Sem data ainda",
    ]);
    expect(timeline.eventos[1].data).toBeNull();
  });

  it("conhecimento irreconhecivel devolve timeline vazia em vez de lixo", () => {
    const timeline = normalizarTimelineBraspress({ qualquer: "coisa" });

    expect(timeline.eventos).toEqual([]);
    expect(timeline.temTimeline).toBe(false);
    expect(timeline.faseAtual).toBeNull();
    expect(timeline.statusAtual).toBeNull();
  });
});