/**
 * Contrato das ações bloqueadas da Rodonaves (etapa 011, R13).
 *
 * A matriz de capacidades existia, mas botao de acao 403 continuava saindo:
 * comprovante de ocorrencia, cotacao TMS instavel e lista de clientes. Aqui
 * ficam travados o escopo por acao, o despacho com fallback e a guarda no
 * hook central de mutations.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  actionScope,
  aplicarLiberacoes,
  canDispatch,
  capabilityWarning,
  dispatchBlockReason,
  isWriteAction,
  type LiberacaoObservada,
} from "../../src/lib/rodonaves/actionScope.ts";
import { getCapability, listCapabilities } from "../../src/lib/rodonaves/capabilities.ts";

const ler = (rel: string) =>
  readFileSync(join(process.cwd(), rel), "utf8");

const receipts = ler("src/components/rodonaves/RTEDeliveryReceipts.tsx");
const advanced = ler("src/components/rodonaves/RTEAdvancedQuotation.tsx");
const mutations = ler("src/hooks/logistics/useRodonavesTracking.tsx");

describe("escopo por acao", () => {
  it("classifica alteracao de cadastro, cotacao e coleta como escrita", () => {
    for (const acao of [
      "customer-save",
      "address-create",
      "address-update",
      "address-delete",
      "person-update",
      "generate-quotation",
      "pickup-create",
      "pickup-reschedule",
      "pickup-cancel",
    ]) {
      expect(isWriteAction(acao), acao).toBe(true);
    }
  });

  it("classifica leitura e consulta como leitura", () => {
    for (const acao of ["track", "track-batch", "quotation", "delivery-proof"]) {
      expect(actionScope(acao), acao).toBe("leitura");
    }
  });

  it("acao nao mapeada conta como leitura (fail-open)", () => {
    expect(actionScope("acao-inexistente")).toBe("leitura");
    expect(isWriteAction("acao-inexistente")).toBe(false);
  });
});

describe("despacho", () => {
  it("libera acao nativa", () => {
    expect(canDispatch("track")).toBe(true);
    expect(dispatchBlockReason("track")).toBeNull();
  });

  it("libera acao bloqueada que tem alternativa (o gateway troca)", () => {
    expect(canDispatch("track-batch-paginated")).toBe(true);
    expect(canDispatch("delivery-proof-hq")).toBe(true);
    expect(dispatchBlockReason("track-batch-paginated")).toBeNull();
  });

  it("impede acao bloqueada sem alternativa, com motivo", () => {
    expect(canDispatch("occurrence-receipt")).toBe(false);
    expect(dispatchBlockReason("occurrence-receipt")).toBeTruthy();
    expect(canDispatch("customer-list")).toBe(false);
  });

  it("impede endpoint instavel e gateway offline", () => {
    expect(canDispatch("generate-first-quotation")).toBe(false);
    expect(dispatchBlockReason("generate-first-quotation")).toContain("500");
  });

  it("avisa acao que ainda nao foi validada em producao", () => {
    expect(canDispatch("pickup-create-by-quotation")).toBe(true);
    expect(capabilityWarning("pickup-create-by-quotation")).toBeTruthy();
    expect(capabilityWarning("track")).toBeNull();
  });
});

describe("liberacoes observadas (gancho da etapa 112)", () => {
  const liberacoes: LiberacaoObservada[] = [
    {
      action: "customer-list",
      status: "liberado",
      observadoEm: "2026-12-07T00:00:00.000Z",
    },
    {
      action: "generate-first-quotation",
      status: "liberado",
      note: "Responde 200 apos a correcao da RTE.",
      observadoEm: "2026-12-07T00:00:00.000Z",
    },
  ];

  it("nao muta a matriz versionada", () => {
    const antes = getCapability("customer-list")?.status;
    const efetiva = aplicarLiberacoes(listCapabilities(), liberacoes);
    expect(getCapability("customer-list")?.status).toBe(antes);
    expect(efetiva).toHaveLength(listCapabilities().length);
  });

  it("libera a acao na matriz efetiva e remove o fallback", () => {
    const efetiva = aplicarLiberacoes(listCapabilities(), liberacoes);
    const customerList = efetiva.find((c) => c.action === "customer-list");
    expect(customerList?.status).toBe("liberado");
    expect(customerList?.fallback).toBeUndefined();
  });
});

describe("botoes e guarda", () => {
  it("comprovante de ocorrencia sai desabilitado com motivo", () => {
    for (const acao of [
      "occurrence-receipt",
      "occurrence-receipt-list",
      "occurrence-receipt-image",
    ]) {
      expect(receipts).toContain(`blocked("${acao}")`);
      expect(receipts).toContain(`reasonOf("${acao}")`);
    }
  });

  it("cotacao TMS instavel nao e disparada pelo botao", () => {
    // Etapa 041: o botao tambem exige o fechamento completo (contato e entrega),
    // por isso a condicao virou `blocked(...) || !fechamentoCompleto(...)`.
    expect(advanced).toContain('blocked("generate-quotation")');
    expect(advanced).toContain('title={reasonOf("generate-quotation")}');
    expect(advanced).toContain('blocked("generate-first-quotation")');
    expect(advanced).toContain("!fechamentoCompleto(genForm)");
    expect(advanced).toContain("!fechamentoCompleto(firstForm)");
  });

  it("o hook central de mutations barra acao indisponivel", () => {
    expect(mutations).toContain("if (!canDispatch(action)) {");
    expect(mutations).toContain("dispatchBlockReason(action)");
  });
});
