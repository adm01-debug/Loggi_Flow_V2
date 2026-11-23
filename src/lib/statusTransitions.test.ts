import { describe, expect, it } from "vitest";

import type { ColetaStatus, EntregaStatus } from "./statusTransitions";
import {
  TRANSICOES_COLETA,
  TRANSICOES_ENTREGA,
  faltaNfRemessa,
  podeTransicionarColeta,
  podeTransicionarEntrega,
} from "./statusTransitions";

const ENTREGA_STATUS_TODOS: EntregaStatus[] = [
  "aguardando_producao",
  "pronto_despacho",
  "cotacao_frete",
  "nf_emitida",
  "despachado",
  "em_transito",
  "saiu_entrega",
  "entregue",
  "ocorrencia",
  "finalizado",
];

const COLETA_STATUS_TODOS: ColetaStatus[] = [
  "aguardando_liberacao",
  "solicitada",
  "em_transito",
  "chegou_expedicao",
  "conferencia_ok",
  "divergencia",
  "finalizada",
];

describe("TRANSICOES_ENTREGA", () => {
  it("todo valor do enum e chave do mapa", () => {
    for (const s of ENTREGA_STATUS_TODOS) {
      expect(TRANSICOES_ENTREGA).toHaveProperty(s);
    }
  });

  it("pronto_despacho nao pode ir direto para entregue", () => {
    expect(podeTransicionarEntrega("pronto_despacho", "entregue")).toBe(false);
  });

  it("saiu_entrega pode ir para entregue ou ocorrencia", () => {
    expect(podeTransicionarEntrega("saiu_entrega", "entregue")).toBe(true);
    expect(podeTransicionarEntrega("saiu_entrega", "ocorrencia")).toBe(true);
  });

  it("finalizado nao tem transicoes", () => {
    expect(TRANSICOES_ENTREGA.finalizado).toHaveLength(0);
  });

  it("fluxo linear de despacho valido", () => {
    expect(podeTransicionarEntrega("pronto_despacho", "cotacao_frete")).toBe(
      true,
    );
    expect(podeTransicionarEntrega("cotacao_frete", "nf_emitida")).toBe(true);
    expect(podeTransicionarEntrega("nf_emitida", "despachado")).toBe(true);
  });
});

describe("TRANSICOES_COLETA", () => {
  it("todo valor do enum e chave do mapa", () => {
    for (const s of COLETA_STATUS_TODOS) {
      expect(TRANSICOES_COLETA).toHaveProperty(s);
    }
  });

  it("finalizada nao tem transicoes", () => {
    expect(TRANSICOES_COLETA.finalizada).toHaveLength(0);
  });

  it("chegou_expedicao pode bifurcar para conferencia_ok ou divergencia", () => {
    expect(podeTransicionarColeta("chegou_expedicao", "conferencia_ok")).toBe(
      true,
    );
    expect(podeTransicionarColeta("chegou_expedicao", "divergencia")).toBe(
      true,
    );
    expect(podeTransicionarColeta("chegou_expedicao", "finalizada")).toBe(
      false,
    );
  });

  it("fluxo linear valido", () => {
    expect(podeTransicionarColeta("aguardando_liberacao", "solicitada")).toBe(
      true,
    );
    expect(podeTransicionarColeta("solicitada", "em_transito")).toBe(true);
    expect(podeTransicionarColeta("em_transito", "chegou_expedicao")).toBe(
      true,
    );
  });
});

// Casos de negocio do achado C-01 (etapa 276). Um teste por familia: caminho
// feliz, salto, retrocesso e a regra da NF, o caso que o negocio mais teme.
describe("fluxo permitido de entrega (caminho completo)", () => {
  const CAMINHO: [EntregaStatus, EntregaStatus][] = [
    ["aguardando_producao", "pronto_despacho"],
    ["pronto_despacho", "cotacao_frete"],
    ["cotacao_frete", "nf_emitida"],
    ["nf_emitida", "despachado"],
    ["despachado", "em_transito"],
    ["em_transito", "saiu_entrega"],
    ["saiu_entrega", "entregue"],
    ["entregue", "finalizado"],
  ];

  it.each(CAMINHO)("%s -> %s e valido", (de, para) => {
    expect(podeTransicionarEntrega(de, para)).toBe(true);
  });
});

describe("salto de etapa e recusado", () => {
  const SALTOS: [EntregaStatus, EntregaStatus][] = [
    ["pronto_despacho", "entregue"],
    ["aguardando_producao", "despachado"],
    ["nf_emitida", "em_transito"],
    ["pronto_despacho", "finalizado"],
  ];

  it.each(SALTOS)("%s -> %s e invalido", (de, para) => {
    expect(podeTransicionarEntrega(de, para)).toBe(false);
  });
});

describe("retrocesso de etapa e recusado", () => {
  const RETROCESSOS: [EntregaStatus, EntregaStatus][] = [
    ["entregue", "despachado"],
    ["despachado", "nf_emitida"],
    ["finalizado", "entregue"],
    ["em_transito", "pronto_despacho"],
  ];

  it.each(RETROCESSOS)("%s -> %s e invalido", (de, para) => {
    expect(podeTransicionarEntrega(de, para)).toBe(false);
  });
});

describe("faltaNfRemessa", () => {
  it("recusa nf_emitida -> despachado sem NF de remessa", () => {
    expect(faltaNfRemessa("nf_emitida", "despachado", null)).toBe(true);
  });

  it("recusa tambem NF em branco, nao so ausente", () => {
    expect(faltaNfRemessa("nf_emitida", "despachado", "   ")).toBe(true);
  });

  it("aceita nf_emitida -> despachado com NF preenchida", () => {
    expect(faltaNfRemessa("nf_emitida", "despachado", "NF-123")).toBe(false);
  });

  it("nao se aplica a transicao que nao despacha", () => {
    expect(faltaNfRemessa("cotacao_frete", "nf_emitida", null)).toBe(false);
  });

  it("nao se aplica a transicao invalida (quem recusa e o mapa)", () => {
    expect(faltaNfRemessa("pronto_despacho", "despachado", null)).toBe(false);
  });
});

describe("fluxo permitido de coleta (caminho completo)", () => {
  const CAMINHO: [ColetaStatus, ColetaStatus][] = [
    ["aguardando_liberacao", "solicitada"],
    ["solicitada", "em_transito"],
    ["em_transito", "chegou_expedicao"],
    ["chegou_expedicao", "conferencia_ok"],
    ["conferencia_ok", "finalizada"],
  ];

  it.each(CAMINHO)("%s -> %s e valido", (de, para) => {
    expect(podeTransicionarColeta(de, para)).toBe(true);
  });
});

describe("salto e retrocesso de coleta sao recusados", () => {
  const INVALIDAS: [ColetaStatus, ColetaStatus][] = [
    ["aguardando_liberacao", "finalizada"],
    ["solicitada", "conferencia_ok"],
    ["finalizada", "conferencia_ok"],
    ["em_transito", "solicitada"],
  ];

  it.each(INVALIDAS)("%s -> %s e invalido", (de, para) => {
    expect(podeTransicionarColeta(de, para)).toBe(false);
  });
});
