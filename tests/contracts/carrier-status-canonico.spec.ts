import { describe, expect, it } from "vitest";

import {
  classificarStatus,
  ehFaseFinal,
  ENTREGA_STATUS_POR_FASE,
  FASE_LABELS,
  FASE_POR_ENTREGA_STATUS,
  FASES_CANONICAS,
  faseDeEntregaStatus,
  faseDeEventoRodonaves,
  faseDeStatusBruto,
  paraEntregaStatus,
} from "../../supabase/functions/_shared/carrierStatusCanonico";
import type {
  RTEExceptionCategory,
  RTEPhase,
} from "../../supabase/functions/_shared/rodonaves-events";
import { statusDoEvento } from "../../supabase/functions/_shared/rodonaves-tracking";

const FASES_RTE: readonly RTEPhase[] = [
  "coletado",
  "transferencia",
  "distribuicao",
  "no_destino",
  "em_rota",
  "entregue",
  "desconhecido",
];

const EXCECOES: readonly (RTEExceptionCategory | null)[] = [
  null,
  "tentativa",
  "recusa",
  "estabelecimento_fechado",
  "endereco_nao_localizado",
  "pessoa_nao_localizada",
  "aguardando_retirada",
  "avaria",
  "extravio",
  "reagendado",
  "devolucao",
  "parcial",
];

describe("etapa 028 - fases canonicas", () => {
  it("declara exatamente as doze fases do plano", () => {
    expect([...FASES_CANONICAS]).toEqual([
      "cotado",
      "coleta_agendada",
      "coletado",
      "transferencia",
      "distribuicao",
      "no_destino",
      "em_rota",
      "entregue",
      "ocorrencia",
      "devolvido",
      "extraviado",
      "cancelado",
    ]);
  });

  it("tem rotulo legivel para toda fase", () => {
    for (const fase of FASES_CANONICAS) {
      expect(FASE_LABELS[fase].length).toBeGreaterThan(0);
    }
  });

  it("so entregue, devolvido, extraviado e cancelado encerram o frete", () => {
    const finais = FASES_CANONICAS.filter((fase) => ehFaseFinal(fase));
    expect(finais).toEqual(["entregue", "devolvido", "extraviado", "cancelado"]);
    expect(ehFaseFinal(null)).toBe(false);
  });

  it("toda fase tem valor do enum entrega_status", () => {
    for (const fase of FASES_CANONICAS) {
      expect(ENTREGA_STATUS_POR_FASE[fase]).toBeTruthy();
    }
    expect(ENTREGA_STATUS_POR_FASE.entregue).toBe("entregue");
    expect(ENTREGA_STATUS_POR_FASE.em_rota).toBe("saiu_entrega");
  });

  it("volta do enum para a fase sem escorregar no valor gravado", () => {
    for (const fase of FASES_CANONICAS) {
      const gravado = ENTREGA_STATUS_POR_FASE[fase];
      const volta = faseDeEntregaStatus(gravado);
      expect(volta).not.toBeNull();
      expect(ENTREGA_STATUS_POR_FASE[volta as keyof typeof ENTREGA_STATUS_POR_FASE]).toBe(
        gravado,
      );
    }
    expect(faseDeEntregaStatus("aguardando_producao")).toBeNull();
    expect(faseDeEntregaStatus("nf_emitida")).toBeNull();
    expect(faseDeEntregaStatus("")).toBeNull();
  });

  it("nao inventa fase para status que nao existe", () => {
    expect(Object.keys(FASE_POR_ENTREGA_STATUS)).toHaveLength(10);
  });
});

describe("etapa 028 - mapa da Rodonaves (RTE)", () => {
  it("traduz cada fase de evento", () => {
    expect(faseDeEventoRodonaves("coletado", null)).toBe("coletado");
    expect(faseDeEventoRodonaves("transferencia", null)).toBe("transferencia");
    expect(faseDeEventoRodonaves("distribuicao", null)).toBe("distribuicao");
    expect(faseDeEventoRodonaves("no_destino", null)).toBe("no_destino");
    expect(faseDeEventoRodonaves("em_rota", null)).toBe("em_rota");
    expect(faseDeEventoRodonaves("entregue", null)).toBe("entregue");
    expect(faseDeEventoRodonaves("desconhecido", null)).toBeNull();
  });

  it("excecao vence a fase e extravio/devolucao tem fase propria", () => {
    expect(faseDeEventoRodonaves("transferencia", "avaria")).toBe("ocorrencia");
    expect(faseDeEventoRodonaves("em_rota", "tentativa")).toBe("ocorrencia");
    expect(faseDeEventoRodonaves("em_rota", "extravio")).toBe("extraviado");
    expect(faseDeEventoRodonaves("em_rota", "devolucao")).toBe("devolvido");
  });

  it("concorda com o status que o sync da Rodonaves grava hoje", () => {
    for (const fase of FASES_RTE) {
      for (const excecao of EXCECOES) {
        const canonico = faseDeEventoRodonaves(fase, excecao);
        const gravadoPeloCanonico =
          canonico === null ? null : ENTREGA_STATUS_POR_FASE[canonico];
        const gravadoHoje = statusDoEvento({
          system: "event",
          phase: fase,
          exception: excecao,
          severity: "info",
          isFinal: false,
          label: "",
          rawCode: "1",
          date: null,
        });
        expect(gravadoPeloCanonico).toBe(gravadoHoje);
      }
    }
  });
});

describe("etapa 028 - mapa da Lalamove", () => {
  it("traduz os status do pedido", () => {
    expect(faseDeStatusBruto("lalamove", "ASSIGNED")).toBe("coleta_agendada");
    expect(faseDeStatusBruto("lalamove", "PICKED_UP")).toBe("coletado");
    expect(faseDeStatusBruto("lalamove", "ON_GOING")).toBe("coletado");
    expect(faseDeStatusBruto("lalamove", "COMPLETED")).toBe("entregue");
    expect(faseDeStatusBruto("lalamove", "CANCELED")).toBe("cancelado");
    expect(faseDeStatusBruto("lalamove", "CANCELLED")).toBe("cancelado");
    expect(faseDeStatusBruto("lalamove", "REJECTED")).toBe("ocorrencia");
    expect(faseDeStatusBruto("lalamove", "EXPIRED")).toBe("cancelado");
  });

  it("nao reconhece texto que nao e da Lalamove", () => {
    expect(faseDeStatusBruto("lalamove", "delivered")).toBeNull();
  });
});

describe("etapa 028 - mapa do Melhor Envio", () => {
  it("traduz os status da etiqueta", () => {
    expect(faseDeStatusBruto("melhor-envio", "pending")).toBe("cotado");
    expect(faseDeStatusBruto("melhor-envio", "released")).toBe("coleta_agendada");
    expect(faseDeStatusBruto("melhor-envio", "posted")).toBe("coletado");
    expect(faseDeStatusBruto("melhor-envio", "in_transit")).toBe("transferencia");
    expect(faseDeStatusBruto("melhor-envio", "out_for_delivery")).toBe("em_rota");
    expect(faseDeStatusBruto("melhor-envio", "delivered")).toBe("entregue");
    expect(faseDeStatusBruto("melhor-envio", "delivery_failed")).toBe("ocorrencia");
    expect(faseDeStatusBruto("melhor-envio", "withdrawn")).toBe("devolvido");
    expect(faseDeStatusBruto("melhor-envio", "canceled")).toBe("cancelado");
  });
});

describe("etapa 028 - vocabulario generico (Total Express, webhook livre)", () => {
  it("reconhece devolucao, extravio e cancelamento que antes sumiam", () => {
    expect(paraEntregaStatus("total-express", "devolvido ao remetente")).toBe(
      "ocorrencia",
    );
    expect(faseDeStatusBruto("total-express", "extravio confirmado")).toBe(
      "extraviado",
    );
    expect(faseDeStatusBruto("total-express", "cancelado pelo cliente")).toBe(
      "cancelado",
    );
  });

  it("nao confunde 'nao entregue' com entrega concluida", () => {
    expect(faseDeStatusBruto("generico", "nao entregue - ausente")).toBe(
      "ocorrencia",
    );
    expect(faseDeStatusBruto("generico", "DELIVERED")).toBe("entregue");
  });

  it("a negacao vale tambem no status que o webhook grava", () => {
    // `paraEntregaStatus` roda antes do vocabulario e casava "entreg" dentro de
    // "nao entregue", gravando a entrega como concluida.
    expect(paraEntregaStatus("generico", "nao entregue - ausente")).toBe(
      "ocorrencia",
    );
    expect(paraEntregaStatus("generico", "NAO ENTREGUE")).toBe("ocorrencia");
    expect(paraEntregaStatus("generico", "not delivered")).toBe("ocorrencia");
    expect(paraEntregaStatus("generico", "sem sucesso na entrega")).toBe(
      "ocorrencia",
    );
    expect(paraEntregaStatus("generico", "nao devolvido")).toBe("ocorrencia");
    expect(paraEntregaStatus("total-express", "nao entregue")).toBe(
      "ocorrencia",
    );
    // O caminho positivo continua igual.
    expect(paraEntregaStatus("generico", "entregue")).toBe("entregue");
    expect(paraEntregaStatus("generico", "ENTREGUE AO DESTINATARIO")).toBe(
      "entregue",
    );
  });

  it("mantem o mapeamento que o webhook generico ja provava", () => {
    expect(paraEntregaStatus("generico", "DELIVERED")).toBe("entregue");
    expect(paraEntregaStatus("generico", "entregue")).toBe("entregue");
    expect(paraEntregaStatus("generico", "em transito")).toBe("em_transito");
    expect(paraEntregaStatus("generico", "out_for_delivery")).toBe("saiu_entrega");
    expect(paraEntregaStatus("generico", "despachado")).toBe("despachado");
    expect(paraEntregaStatus("generico", "finalizada")).toBe("finalizado");
    expect(paraEntregaStatus("generico", "ocorrencia registrada")).toBe(
      "ocorrencia",
    );
    expect(paraEntregaStatus("generico", "aguardando_producao")).toBe(
      "aguardando_producao",
    );
    expect(paraEntregaStatus("generico", "algo-desconhecido")).toBeNull();
  });

  it("devolve null para entrada vazia", () => {
    expect(paraEntregaStatus("generico", null)).toBeNull();
    expect(paraEntregaStatus("generico", "   ")).toBeNull();
    expect(faseDeStatusBruto("generico", undefined)).toBeNull();
  });
});

describe("etapa 028 - classificacao completa", () => {
  it("diz se reconheceu o texto e qual status gravar", () => {
    expect(classificarStatus("lalamove", "COMPLETED")).toEqual({
      fase: "entregue",
      entregaStatus: "entregue",
      reconhecido: true,
    });
    expect(classificarStatus("lalamove", "xyz")).toEqual({
      fase: null,
      entregaStatus: null,
      reconhecido: false,
    });
  });

  it("reconhece status escrito direto no enum do banco", () => {
    expect(classificarStatus("melhor-envio", "despachado").entregaStatus).toBe(
      "despachado",
    );
  });
});