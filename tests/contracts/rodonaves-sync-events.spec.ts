import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  eventosOrdenados,
  statusDoEvento,
  ultimoEvento,
} from "../../supabase/functions/_shared/rodonaves-tracking";
import { normalizeRTEEvent } from "../../supabase/functions/_shared/rodonaves-events";

const EDGE = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

/** Registro de rastreio no formato do spec (`events[]`, camelCase). */
const rastreioSpec = (events: unknown[]) => ({
  protocolNumber: "123",
  cTeNumber: "456",
  events,
});

describe("rastreio v3: formato do payload", () => {
  it("le events em camelCase (spec) e Events em PascalCase (legado)", () => {
    const spec = rastreioSpec([
      { eventCode: "3", procedaCode: "0", date: "2026-06-10T09:00:00Z" },
    ]);
    const legado = {
      Events: [
        { EventCode: "3", ProcedaCode: "0", Date: "2026-06-10T09:00:00Z" },
      ],
    };
    expect(ultimoEvento(spec)?.evento.phase).toBe("em_rota");
    expect(ultimoEvento(legado)?.evento.phase).toBe("em_rota");
  });

  it("le o primeiro registro do lote em Data[]", () => {
    const lote = {
      Data: [
        rastreioSpec([
          { eventCode: "6", procedaCode: "0", date: "2026-06-12T18:00:00Z" },
        ]),
      ],
    };
    expect(statusDoEvento(ultimoEvento(lote))).toBe("entregue");
  });

  it("payload sem eventos nao inventa status", () => {
    expect(ultimoEvento(rastreioSpec([]))).toBeNull();
    expect(ultimoEvento({})).toBeNull();
    expect(ultimoEvento(null)).toBeNull();
    expect(statusDoEvento(null)).toBeNull();
  });
});

describe("rastreio v3: escolha do evento", () => {
  it("usa o evento mais recente por data, nao o primeiro do array", () => {
    const payload = rastreioSpec([
      { eventCode: "6", procedaCode: "0", date: "2026-06-01T10:00:00Z" },
      { eventCode: "3", procedaCode: "0", date: "2026-06-10T08:00:00Z" },
    ]);
    // Antes o codigo usava Events[0] e fechava a entrega com o evento antigo.
    expect(ultimoEvento(payload)?.evento.phase).toBe("em_rota");
    expect(statusDoEvento(ultimoEvento(payload))).toBe("saiu_entrega");
  });

  it("ordena datas no formato dd/mm/aaaa hh:mm do portal", () => {
    const payload = rastreioSpec([
      { eventCode: "0", procedaCode: "0", date: "01/06/2026 07:30" },
      { eventCode: "2", procedaCode: "0", date: "09/06/2026 14:05" },
    ]);
    const ordenados = eventosOrdenados(payload);
    expect(ordenados.map((e) => e.evento.phase)).toEqual([
      "no_destino",
      "coletado",
    ]);
  });

  it("evento sem data vai para o fim da lista", () => {
    const payload = rastreioSpec([
      { eventCode: "3", procedaCode: "0" },
      { eventCode: "0", procedaCode: "0", date: "2026-06-01T07:00:00Z" },
    ]);
    expect(ultimoEvento(payload)?.evento.phase).toBe("coletado");
  });
});

describe("rastreio v3: status derivado do dicionario", () => {
  it.each([
    ["0", "em_transito"],
    ["1", "em_transito"],
    ["1.1", "em_transito"],
    ["2", "em_transito"],
    ["3", "saiu_entrega"],
    ["6", "entregue"],
  ])("EventCode %s vira %s", (eventCode, esperado) => {
    const payload = rastreioSpec([
      { eventCode, procedaCode: "0", date: "2026-06-10T09:00:00Z" },
    ]);
    expect(statusDoEvento(ultimoEvento(payload))).toBe(esperado);
  });

  it("excecao vence a fase: extravio nao aparece como transito nem entrega", () => {
    const payload = rastreioSpec([
      { eventCode: "6", procedaCode: "9", date: "2026-06-10T09:00:00Z" },
    ]);
    const evento = ultimoEvento(payload)!;
    expect(evento.evento.exception).toBe("extravio");
    expect(statusDoEvento(evento)).toBe("ocorrencia");
  });

  it.each(["0", "1", "98", "99"])(
    "ProcedaCode operacional %s nao vira ocorrencia",
    (procedaCode) => {
      const payload = rastreioSpec([
        { eventCode: "3", procedaCode, date: "2026-06-10T09:00:00Z" },
      ]);
      expect(statusDoEvento(ultimoEvento(payload))).toBe("saiu_entrega");
    },
  );

  it("codigo fora do dicionario devolve null para manter o status atual", () => {
    const evento = normalizeRTEEvent({
      system: "event",
      eventCode: "999",
      procedaCode: "0",
    });
    expect(evento.phase).toBe("desconhecido");
    expect(statusDoEvento(evento)).toBeNull();
  });
});

describe("rastreio v3: texto do evento", () => {
  it("preserva a descricao enviada pela RTE", () => {
    const payload = rastreioSpec([
      {
        eventCode: "3",
        procedaCode: "0",
        description: "Saiu para entrega",
        date: "2026-06-10T09:00:00Z",
      },
    ]);
    expect(ultimoEvento(payload)?.descricao).toBe("Saiu para entrega");
  });

  it("descricao ausente cai no rotulo do dicionario", () => {
    const payload = rastreioSpec([
      { eventCode: "3", procedaCode: "0", date: "2026-06-10T09:00:00Z" },
    ]);
    expect(ultimoEvento(payload)?.evento.label).toBe("Em rota de entrega");
  });
});

describe("sync-tracking: contrato do edge", () => {
  it("nao usa mais a tabela de faixas numericas soltas", () => {
    expect(EDGE).not.toContain("mapTrackingCodeToStatus");
    expect(EDGE).not.toContain("Events[0]");
  });

  it("usa o ultimo evento cronologico e o dicionario canonico", () => {
    // Etapa 027: o sync passa o dicionario do banco; sem ele, cai no estatico.
    expect(EDGE).toContain("ultimoEvento(trackingData, dicionarioCodigos)");
    expect(EDGE).toContain("statusDoEvento(ultimo)");
  });

  it("nao grava ocorrencia duplicada a cada rodada do cron", () => {
    expect(EDGE).toContain('.eq("tipo_ocorrencia", tipo)');
  });

  it("resolve a transportadora pelo codigo de integracao, nao por nome", () => {
    // Etapa 020: renomear o cadastro nao pode interromper o cron.
    expect(EDGE).toContain('codigo_integracao", "rodonaves"');
    expect(EDGE).not.toContain('.or("nome_fantasia.ilike');
  });
});