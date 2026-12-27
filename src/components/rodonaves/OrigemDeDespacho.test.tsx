import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { withQuery } from "@/test/renderWithQuery";
import { OrigemDeDespacho } from "./OrigemDeDespacho";
import { CHAVE_ORIGENS } from "@/lib/rodonaves/origens";

const params = {
  cepDestino: "01310100",
  peso: 10,
  volumes: 1,
  valorMercadoria: 500,
  documentoDestinatario: "12345678000199",
};

const texto = () => (document.body.textContent ?? "").replace(/\s+/g, " ");

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(
    CHAVE_ORIGENS,
    JSON.stringify({
      "207": { cep: "01310100", cnpj: "12345678000199" },
      goias: { cep: "74000000", cnpj: "98765432000188" },
    }),
  );
});

describe("OrigemDeDespacho", () => {
  it("nao compara sem CEP de destino", () => {
    render(<OrigemDeDespacho params={{ ...params, cepDestino: "" }} cotar={vi.fn()} />, { wrapper: withQuery() });
    expect(screen.getByRole("button", { name: /comparar origens/i })).toBeDisabled();
  });

  it("avisa que nenhuma origem cotou quando todas estao incompletas", async () => {
    localStorage.clear();
    const cotar = vi.fn();
    render(<OrigemDeDespacho params={params} cotar={cotar} />, { wrapper: withQuery() });
    fireEvent.click(screen.getByRole("button", { name: /comparar origens/i }));
    await waitFor(() => expect(texto()).toContain("Nenhuma origem conseguiu cotar"));
    expect(texto()).toContain("origem incompleta");
    expect(cotar).not.toHaveBeenCalled();
  });

  it("mostra a origem mais barata com selo de despacho", async () => {
    const cotar = vi.fn((p: { cepOrigem: string }) =>
      Promise.resolve(p.cepOrigem === "74000000"
        ? { success: true, data: { ValorFrete: 95, PrazoEntrega: 4 } }
        : { success: true, data: { ValorFrete: 120, PrazoEntrega: 2 } }),
    );
    render(<OrigemDeDespacho params={params} cotar={cotar} />, { wrapper: withQuery() });
    fireEvent.click(screen.getByRole("button", { name: /comparar origens/i }));
    await waitFor(() => expect(texto()).toContain("despachar daqui"));
    expect(cotar).toHaveBeenCalledTimes(2);
    expect(cotar.mock.calls[0][0]).toMatchObject({
      cepOrigem: "01310100",
      cnpjRemetente: "12345678000199",
      cepDestino: "01310100",
    });
    const linhaVencedora = screen.getByText("despachar daqui").closest("td");
    expect(linhaVencedora?.textContent).toContain("Goi");
    expect(texto()).toContain("4 dia(s)");
  });

  it("erro de uma origem aparece na linha dela", async () => {
    const cotar = vi.fn((p: { cepOrigem: string }) => {
      if (p.cepOrigem === "74000000") return Promise.reject(new Error("RTE fora do ar"));
      return Promise.resolve({ success: true, data: { ValorFrete: 120, PrazoEntrega: 2 } });
    });
    render(<OrigemDeDespacho params={params} cotar={cotar} />, { wrapper: withQuery() });
    fireEvent.click(screen.getByRole("button", { name: /comparar origens/i }));
    await waitFor(() => expect(texto()).toContain("RTE fora do ar"));
    expect(texto()).toContain("despachar daqui");
  });
});
