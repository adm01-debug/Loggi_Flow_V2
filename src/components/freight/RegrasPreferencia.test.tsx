import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RegrasPreferencia } from "./RegrasPreferencia";
import { CHAVE_REGRAS, listarRegras, salvarRegra } from "@/lib/regrasPreferencia";

beforeEach(() => localStorage.clear());

describe("RegrasPreferencia", () => {
  it("nao envia payload nenhum sem regra escolhida", () => {
    const onMudar = vi.fn();
    render(<RegrasPreferencia onMudar={onMudar} />);
    expect(onMudar).toHaveBeenCalledWith(undefined);
  });

  it("salva a regra e envia o payload da edge", async () => {
    const onMudar = vi.fn();
    render(<RegrasPreferencia onMudar={onMudar} />);
    fireEvent.change(screen.getByPlaceholderText("ACME / brinde de vidro"), {
      target: { value: "ACME" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Braspress/), {
      target: { value: "Braspress" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Total Express, Rodonaves/), {
      target: { value: "Total Express, Rodonaves" },
    });
    fireEvent.click(screen.getByLabelText(/Carga frágil/i));
    fireEvent.click(screen.getByRole("button", { name: /salvar regra/i }));

    await waitFor(() => expect(listarRegras()).toHaveLength(1));
    expect(listarRegras()[0].proibidas).toEqual(["Total Express", "Rodonaves"]);
    await waitFor(() =>
      expect(onMudar).toHaveBeenLastCalledWith({
        transportadoras_proibidas: ["Total Express", "Rodonaves"],
        transportadora_preferida: "Braspress",
        carga_fragil: true,
      }),
    );
  });

  it("carrega regra salva ao escolher e volta a undefined em Sem regra", async () => {
    salvarRegra({ chave: "acme", nome: "ACME", proibidas: ["Total Express"], fragil: false, volumosa: false });
    const onMudar = vi.fn();
    render(<RegrasPreferencia onMudar={onMudar} />);
    fireEvent.change(screen.getByLabelText(/Regra salva/i), { target: { value: "acme" } });
    await waitFor(() =>
      expect(onMudar).toHaveBeenLastCalledWith({ transportadoras_proibidas: ["Total Express"] }),
    );
    fireEvent.change(screen.getByLabelText(/Regra salva/i), { target: { value: "" } });
    await waitFor(() => expect(onMudar).toHaveBeenLastCalledWith(undefined));
  });

  it("exclui a regra ativa", async () => {
    localStorage.setItem(
      CHAVE_REGRAS,
      JSON.stringify([{ chave: "acme", nome: "ACME", proibidas: [], fragil: false, volumosa: false }]),
    );
    render(<RegrasPreferencia onMudar={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Regra salva/i), { target: { value: "acme" } });
    fireEvent.click(screen.getByRole("button", { name: /excluir/i }));
    await waitFor(() => expect(listarRegras()).toHaveLength(0));
    expect(screen.queryByRole("option", { name: "ACME" })).toBeNull();
  });
});
