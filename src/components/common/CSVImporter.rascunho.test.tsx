import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { z } from "zod";
import { CSVImporter } from "./CSVImporter";

// Etapa 092: arquivo ja lido e validado nao volta do zero.
const chave = "logiflow:rascunho:importacao-entregas:anonimo";
const schema = z.object({ nome: z.string() });

const guardarRascunho = () => {
  localStorage.setItem(
    chave,
    JSON.stringify({
      dados: {
        arquivo: "entregas-novembro.csv",
        resultado: {
          success: [{ nome: "A" }, { nome: "B" }],
          successRows: [2, 3],
          errors: [],
          total: 2,
        },
      },
      atualizadoEm: new Date().toISOString(),
    }),
  );
};

describe("CSVImporter — rascunho da importação (etapa 092)", () => {
  beforeEach(() => localStorage.clear());

  it("oferece retomar a importação já lida em vez de exigir o arquivo de novo", async () => {
    guardarRascunho();
    render(<CSVImporter schema={schema} onImport={vi.fn()} templateName="entregas" />);

    expect(await screen.findByText("Importação começada")).toBeInTheDocument();
    expect(screen.getByText(/2 linhas válidas de 2 lidas/)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Continuar de onde parei/i }),
    );

    expect(
      await screen.findByRole("button", {
        name: /AUTORIZAR_INJEÇÃO_DE_2_ITENS/i,
      }),
    ).toBeInTheDocument();
  });

  it("começar do zero apaga o rascunho guardado", async () => {
    guardarRascunho();
    render(<CSVImporter schema={schema} onImport={vi.fn()} templateName="entregas" />);

    fireEvent.click(
      await screen.findByRole("button", { name: /Começar do zero/i }),
    );

    await waitFor(() => expect(localStorage.getItem(chave)).toBeNull());
    expect(screen.queryByText("Importação começada")).toBeNull();
  });
});
