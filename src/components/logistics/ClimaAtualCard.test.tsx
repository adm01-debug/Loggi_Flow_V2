import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/test/renderWithQuery";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

import { ClimaAtualCard } from "./ClimaAtualCard";

function renderCard(lat: number | null, lon: number | null) {
  const client: QueryClient = makeQueryClient();
  return render(
    <QueryClientProvider client={client}>
      <ClimaAtualCard lat={lat} lon={lon} />
    </QueryClientProvider>,
  );
}

describe("ClimaAtualCard", () => {
  beforeEach(() => {
    invokeMock.mockReset();
  });

  it("mostra estado vazio e nao chama a function sem coordenada exata", () => {
    renderCard(null, null);
    expect(screen.getByText(/Sem coordenada exata/)).toBeInTheDocument();
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("mostra carregando enquanto consulta", () => {
    invokeMock.mockReturnValue(new Promise(() => undefined));
    renderCard(-23.55, -46.63);
    expect(screen.getByText(/Consultando clima/)).toBeInTheDocument();
  });

  it("mostra o clima no sucesso", async () => {
    invokeMock.mockResolvedValue({
      data: {
        lat: -23.55,
        lon: -46.63,
        available: true,
        condition: "chuva leve",
        tempC: 21,
        humidity: 80,
        rainLast1hMm: 1.2,
        windMps: 3,
        summary: "x",
        fetchedAt: "2026-12-07T12:00:00.000Z",
      },
      error: null,
    });
    renderCard(-23.55, -46.63);
    expect(await screen.findByText(/chuva leve · 21°C/)).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByText("1.2 mm")).toBeInTheDocument();
    expect(screen.getByText("11 km/h")).toBeInTheDocument();
  });

  it("avisa quando o servico de clima esta indisponivel (sem chave)", async () => {
    invokeMock.mockResolvedValue({
      data: {
        lat: -23.55,
        lon: -46.63,
        available: false,
        summary: "Clima não avaliado (OPENWEATHER_API_KEY ausente)",
        fetchedAt: "2026-12-07T12:00:00.000Z",
      },
      error: null,
    });
    renderCard(-23.55, -46.63);
    expect(
      await screen.findByText(/Clima indisponível: Clima não avaliado/),
    ).toBeInTheDocument();
  });

  it("mostra erro e permite tentar de novo", async () => {
    invokeMock.mockResolvedValueOnce({ data: null, error: new Error("boom") });
    renderCard(-23.55, -46.63);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Não foi possível consultar o clima/,
    );
    invokeMock.mockResolvedValueOnce({
      data: {
        lat: -23.55,
        lon: -46.63,
        available: true,
        condition: "céu limpo",
        tempC: 30,
        summary: "x",
        fetchedAt: "2026-12-07T12:00:00.000Z",
      },
      error: null,
    });
    fireEvent.click(screen.getByRole("button", { name: /Tentar de novo/ }));
    await waitFor(() =>
      expect(screen.getByText(/céu limpo · 30°C/)).toBeInTheDocument(),
    );
    expect(invokeMock).toHaveBeenCalledTimes(2);
  });

  it("nao consulta com coordenada fora da faixa", () => {
    renderCard(123, -46.63);
    expect(screen.getByText(/Sem coordenada exata/)).toBeInTheDocument();
    expect(invokeMock).not.toHaveBeenCalled();
  });
});
