import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RotaFormDialog } from "./RotaFormDialog";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

const renderEnvolvido = (ui: React.ReactElement) =>
  render(<ConfirmProvider>{ui}</ConfirmProvider>);
import type { TransportadoraRota } from "@/hooks/logistics/useTransportadoraRotas";

// O dialogo passou a aceitar controle externo (`open`/`onOpenChange`) porque a
// edicao e disparada pelo item da lista, que nao renderiza gatilho proprio.
// Estes testes cobrem os dois modos e os campos editaveis do formulario.

const transportadoras = [{ id: "t-1", nome_fantasia: "Transportadora Teste" }];

const rota: TransportadoraRota = {
  id: "rota-1",
  transportadora_id: "t-1",
  origem_estado: "SP",
  origem_cidade: "São Paulo",
  origem_cep_inicio: "01000-000",
  origem_cep_fim: "01999-999",
  destino_estado: "RJ",
  destino_cidade: "Rio de Janeiro",
  destino_cep_inicio: "20000-000",
  destino_cep_fim: "20999-999",
  prazo_dias: 3,
  preco_por_kg: 2.5,
  taxa_fixa: 10,
  ativo: true,
  observacoes: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("RotaFormDialog", () => {
  it("edita os campos e envia os valores alterados", () => {
    const onSubmit = vi.fn();
    const onOpenChange = vi.fn();

    renderEnvolvido(
      <RotaFormDialog
        transportadoras={transportadoras}
        rota={rota}
        onSubmit={onSubmit}
        open
        onOpenChange={onOpenChange}
      />,
    );

    expect(screen.getByText("Editar Rota")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Ex: Curitiba"), {
      target: { value: "Campinas" },
    });
    fireEvent.change(screen.getByPlaceholderText("80000-000"), {
      target: { value: "13000-000" },
    });
    fireEvent.change(screen.getByPlaceholderText("82999-999"), {
      target: { value: "13999-999" },
    });
    fireEvent.change(screen.getByPlaceholderText("Ex: São Paulo"), {
      target: { value: "Niterói" },
    });
    fireEvent.change(screen.getByPlaceholderText("01000-000"), {
      target: { value: "24000-000" },
    });
    fireEvent.change(screen.getByPlaceholderText("09999-999"), {
      target: { value: "24999-999" },
    });
    fireEvent.change(
      screen.getByPlaceholderText("Observações sobre esta rota..."),
      { target: { value: "Rota expressa" } },
    );

    const numeros = screen.getAllByRole("spinbutton");
    fireEvent.change(numeros[0], { target: { value: "7" } });
    fireEvent.change(numeros[1], { target: { value: "15.5" } });
    fireEvent.change(numeros[2], { target: { value: "3.25" } });

    fireEvent.click(screen.getByRole("switch"));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        transportadora_id: "t-1",
        origem_estado: "SP",
        origem_cidade: "Campinas",
        origem_cep_inicio: "13000-000",
        origem_cep_fim: "13999-999",
        destino_estado: "RJ",
        destino_cidade: "Niterói",
        destino_cep_inicio: "24000-000",
        destino_cep_fim: "24999-999",
        prazo_dias: 7,
        taxa_fixa: 15.5,
        preco_por_kg: 3.25,
        observacoes: "Rota expressa",
        ativo: false,
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("limpa campo opcional para undefined quando esvaziado", () => {
    const onSubmit = vi.fn();

    renderEnvolvido(
      <RotaFormDialog
        transportadoras={transportadoras}
        rota={rota}
        onSubmit={onSubmit}
        open
        onOpenChange={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText("Ex: Curitiba"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSubmit.mock.calls[0][0].origem_cidade).toBeUndefined();
  });

  it("sem controle externo abre pelo gatilho proprio e fecha no cancelar", () => {
    renderEnvolvido(
      <RotaFormDialog transportadoras={transportadoras} onSubmit={vi.fn()} />,
    );

    expect(screen.queryByText("Adicionar Rota")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /nova rota/i }));
    expect(screen.getByText("Adicionar Rota")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByText("Adicionar Rota")).not.toBeInTheDocument();
  });
});

describe("descartar o que foi digitado", () => {
  it("Esc com o formulario alterado pede confirmacao e so fecha ao descartar", async () => {
    const onOpenChange = vi.fn();
    renderEnvolvido(
      <RotaFormDialog
        transportadoras={transportadoras}
        rota={rota}
        onSubmit={vi.fn()}
        open
        onOpenChange={onOpenChange}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText("Ex: Curitiba"), {
      target: { value: "Campinas" },
    });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(
      await screen.findByText("Descartar o que foi digitado?"),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Descartar" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
  it("Esc com os dados intactos fecha sem perguntar", async () => {
    const onOpenChange = vi.fn();
    renderEnvolvido(
      <RotaFormDialog
        transportadoras={transportadoras}
        rota={rota}
        onSubmit={vi.fn()}
        open
        onOpenChange={onOpenChange}
      />,
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(screen.queryByText("Descartar o que foi digitado?")).toBeNull();
  });
});
