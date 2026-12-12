import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { z } from "zod";

// O armazenamento real e o IndexedDB (`src/lib/rascunhoArquivo.test.ts` cobre a
// lib); aqui o alvo e a integracao entre o hook e o importador.
const { estado } = vi.hoisted(() => ({
  estado: { salvo: null as { arquivo: File; salvoEm: number } | null },
}));

vi.mock("@/lib/rascunhoArquivo", () => ({
  gravarArquivoRascunho: vi.fn(
    async (_fluxo: string, _userId: string | null, arquivo: File) => {
      estado.salvo = { arquivo, salvoEm: Date.now() };
      return true;
    },
  ),
  lerArquivoRascunho: vi.fn(async () => estado.salvo),
  limparArquivoRascunho: vi.fn(async () => {
    estado.salvo = null;
  }),
  limparTodosOsArquivosRascunho: vi.fn(async () => {
    estado.salvo = null;
  }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-teste" } }),
}));

const { CSVImporter } = await import("./CSVImporter");

// Etapa 092: arquivo ja escolhido nao volta do zero na proxima sessao.
const schema = z.object({ nome: z.string() });
const arquivo = () =>
  new File(["nome\nA\nB"], "entregas-novembro.csv", { type: "text/csv" });

describe("CSVImporter — rascunho da importação (etapa 092)", () => {
  beforeEach(() => {
    estado.salvo = { arquivo: arquivo(), salvoEm: Date.now() };
  });

  it("oferece retomar o arquivo já escolhido em vez de exigir upload de novo", async () => {
    const onImport = vi.fn().mockResolvedValue(undefined);
    render(
      <CSVImporter
        schema={schema}
        onImport={onImport}
        templateName="entregas"
      />,
    );

    expect(await screen.findByText("entregas-novembro.csv")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Continuar de onde parei/i }),
    );

    fireEvent.click(
      await screen.findByRole("button", { name: /AUTORIZAR/i }),
    );

    await waitFor(() => expect(onImport).toHaveBeenCalled());
    expect(screen.queryByText(/Rascunho de importação/i)).toBeNull();
  });

  it("começar de novo apaga o arquivo guardado", async () => {
    render(
      <CSVImporter
        schema={schema}
        onImport={vi.fn()}
        templateName="entregas"
      />,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: /Começar de novo/i }),
    );

    await waitFor(() => expect(estado.salvo).toBeNull());
    expect(screen.queryByText(/Rascunho de importação/i)).toBeNull();
  });
});