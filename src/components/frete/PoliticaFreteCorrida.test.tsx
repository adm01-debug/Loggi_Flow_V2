// E364: com a politica carregada da RPC o campo mostra o teto vigente e o
// botao "Salvar" so habilita quando o valor muda. O vazio/valor igual ao atual
// nunca e enviado ? quem decide o teto e o banco, a tela so mostra e envia.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const rpc = vi.hoisted(() => ({ chamadas: [] as unknown[], politica: {
  teto_automatico: 150,
  permite_rateio_por_valor: false,
  rateio_por_valor_apenas_percentual: true,
  atualizado_em: "2027-01-01T10:00:00Z",
  pode_alterar: true,
} }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (nome: string, args?: unknown) => {
      rpc.chamadas.push({ nome, args });
      if (nome === "corrida_politica_frete") return Promise.resolve({ data: rpc.politica, error: null });
      if (nome === "corrida_politica_frete_definir")
        return Promise.resolve({ data: { ...rpc.politica, teto_automatico: (args as { p_teto_automatico: number }).p_teto_automatico }, error: null });
      return Promise.resolve({ data: null, error: null });
    },
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { PoliticaFreteCorrida } from "./PoliticaFreteCorrida";

function montar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <PoliticaFreteCorrida podeVer />
    </QueryClientProvider>,
  );
}

describe("PoliticaFreteCorrida", () => {
  beforeEach(() => { rpc.chamadas.length = 0; });

  it("mostra o teto vigente e o campo preenchido, sem enviar nada", async () => {
    montar();
    expect(await screen.findByText("R$ 150,00")).toBeInTheDocument();
    const campo = screen.getByLabelText("Novo teto (R$)") as HTMLInputElement;
    expect(campo.value).toBe("150");
    expect(campo).toBeEnabled();
    expect(rpc.chamadas.map((c) => (c as { nome: string }).nome)).toEqual(["corrida_politica_frete"]);
  });

  it("salvar fica habilitado so quando o teto muda e envia o novo valor para o banco", async () => {
    montar();
    const campo = await screen.findByLabelText("Novo teto (R$)");
    expect(screen.getByRole("button", { name: /Salvar/ })).toBeDisabled();

    fireEvent.change(campo, { target: { value: "200" } });
    await waitFor(() => expect(screen.getByRole("button", { name: /Salvar/ })).toBeEnabled());
    const salvar = screen.getByRole("button", { name: /Salvar/ });

    fireEvent.click(salvar);
    await waitFor(() =>
      expect(rpc.chamadas.find((c) => (c as { nome: string }).nome === "corrida_politica_frete_definir")).toEqual({
        nome: "corrida_politica_frete_definir",
        args: { p_teto_automatico: 200, p_permite_rateio_por_valor: false, p_rateio_por_valor_apenas_percentual: true },
      }),
    );
  });

  it("valor invalido desabilita o salvar e nao envia", async () => {
    montar();
    const campo = await screen.findByLabelText("Novo teto (R$)");
    fireEvent.change(campo, { target: { value: "0" } });
    expect(screen.getByRole("button", { name: /Salvar/ })).toBeDisabled();
    expect(screen.getByText(/Informe um valor maior que zero/)).toBeInTheDocument();
  });
});
