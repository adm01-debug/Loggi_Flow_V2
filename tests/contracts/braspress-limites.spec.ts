// Limite de peso por modal da Braspress — etapa 025 do
// PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS (achado B11: o aéreo declara
// 500 kg e aceitava 30 t). Prova que o pedido que não cabe é recusado antes da
// chamada e que o teto pode ser configurado pelo ambiente.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  LIMITE_PESO_AEREO_PADRAO_KG,
  lerLimitePesoAereoKg,
  validarPesoPorModal,
} from "../../supabase/functions/_shared/braspressLimites";
import { braspressAdapter } from "../../supabase/functions/_shared/carrierRegistry";

const AMBIENTE_BASE: Record<string, string> = {
  BRASPRESS_BASE_URL: "https://api.braspress.test",
  BRASPRESS_USER: "usuario-prd",
  BRASPRESS_PASS: "senha-prd",
};

let ambiente: Record<string, string> = {};

beforeEach(() => {
  ambiente = { ...AMBIENTE_BASE };
  vi.stubGlobal("Deno", { env: { get: (chave: string) => ambiente[chave] } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function comFetchFake() {
  const fn = vi.fn(async () =>
    new Response(JSON.stringify({ idCotacao: 1 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

const COTACAO = {
  cnpjRemetente: "36835552000167",
  cnpjDestinatario: "11222333000181",
  tipoFrete: 1,
  cepOrigem: "01310100",
  cepDestino: "20040020",
  vlrMercadoria: 1500,
  peso: 50,
  volumes: 10,
  cubagem: [{ comprimento: 0.67, largura: 0.67, altura: 0.46, volumes: 10 }],
};

describe("Braspress: teto configurado por ambiente (etapa 025)", () => {
  it("sem variavel usa os 500 kg da doc oficial", () => {
    expect(LIMITE_PESO_AEREO_PADRAO_KG).toBe(500);
    expect(lerLimitePesoAereoKg(undefined)).toBe(500);
    expect(lerLimitePesoAereoKg("")).toBe(500);
  });

  it("le numero e texto, incluindo virgula decimal", () => {
    expect(lerLimitePesoAereoKg("300")).toBe(300);
    expect(lerLimitePesoAereoKg(450)).toBe(450);
    expect(lerLimitePesoAereoKg("150,5")).toBe(150.5);
  });

  it("valor invalido ou nao positivo volta ao padrao", () => {
    expect(lerLimitePesoAereoKg("abc")).toBe(500);
    expect(lerLimitePesoAereoKg("0")).toBe(500);
    expect(lerLimitePesoAereoKg("-20")).toBe(500);
  });
});

describe("Braspress: recusa do peso acima do modal (etapa 025)", () => {
  it("aereo exatamente no teto passa", () => {
    expect(validarPesoPorModal({ modal: "A", pesoKg: 500, limiteAereoKg: 500 })).toBeNull();
  });

  it("aereo acima do teto explica o limite e sugere o rodoviario", () => {
    const motivo = validarPesoPorModal({ modal: "A", pesoKg: 600, limiteAereoKg: 500 });
    expect(motivo).toContain("500");
    expect(motivo).toContain("600");
    expect(motivo).toContain("rodoviário");
  });

  it("rodoviario nao tem teto", () => {
    expect(validarPesoPorModal({ modal: "R", pesoKg: 30000, limiteAereoKg: 500 })).toBeNull();
  });

  it("modal escrito por extenso tambem e reconhecido", () => {
    expect(validarPesoPorModal({ modal: "aéreo", pesoKg: 700, limiteAereoKg: 500 })).not.toBeNull();
  });

  it("peso ausente nao e assunto deste limite", () => {
    expect(validarPesoPorModal({ modal: "A", pesoKg: undefined, limiteAereoKg: 500 })).toBeNull();
    expect(validarPesoPorModal({ modal: "A", pesoKg: "abc", limiteAereoKg: 500 })).toBeNull();
  });
});

describe("Braspress: cotacao aerea acima do teto nao chama a API (etapa 025)", () => {
  it("peso 600 no aereo vira payload_invalido sem nenhuma requisicao", async () => {
    const fetchFake = comFetchFake();

    const envelope = await braspressAdapter.execute(
      "quote",
      { ...COTACAO, modal: "A", peso: 600 },
      { timeoutMs: 1_000 },
    );

    expect(fetchFake).not.toHaveBeenCalled();
    expect(envelope.ok).toBe(false);
    expect(envelope.error?.code).toBe("payload_invalido");
    expect(envelope.error?.message).toContain("modal aéreo");
  });

  it("teto maior no ambiente libera o mesmo pedido", async () => {
    ambiente.BRASPRESS_PESO_MAX_AEREO_KG = "800";
    const fetchFake = comFetchFake();

    const envelope = await braspressAdapter.execute(
      "quote",
      { ...COTACAO, modal: "A", peso: 600 },
      { timeoutMs: 1_000 },
    );

    expect(fetchFake).toHaveBeenCalledTimes(1);
    expect(envelope.ok).toBe(true);
  });
});
