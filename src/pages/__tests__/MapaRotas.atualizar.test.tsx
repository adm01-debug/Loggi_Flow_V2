import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  waitFor,
  act,
  fireEvent,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { MapMarker } from "@/components/map";

// `refetchWithGeocoding` existia no hook sem botao, e o mapa preferia a copia
// local geocodificada: so um reload da pagina mostrava o que mudou no banco.

const entrega = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  numero_entrega: id,
  status: "em_transito",
  endereco_entrega: `Rua ${id}`,
  previsao_entrega: null,
  data_entrega_efetiva: null,
  latitude: -23.5,
  longitude: -46.6,
  geocoded_at: "2026-12-01T10:00:00+00:00",
  transportadora: null,
  cliente: null,
  ...extra,
});

const semCoordenada = { latitude: null, longitude: null, geocoded_at: null };

const mocks = vi.hoisted(() => ({
  buscar: vi.fn(),
  invoke: vi.fn(),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => {
  const vazio = () => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "order", "limit", "lte", "gte"]) q[m] = () => q;
    q.maybeSingle = () => Promise.resolve({ data: null, error: null });
    q.then = (ok: (v: unknown) => unknown) => ok({ data: [], error: null });
    return q;
  };
  const canal = { on: () => canal, subscribe: () => canal };
  return {
    supabase: {
      from: (tabela: string) =>
        tabela === "entregas"
          ? {
              select: () => ({ not: () => ({ order: mocks.buscar }) }),
              // RLS: operador nao grava coordenada.
              update: () => ({
                eq: () => Promise.resolve({ error: null, count: 0 }),
              }),
            }
          : vazio(),
      channel: () => canal,
      removeChannel: () => {},
    },
  };
});

vi.mock("@/lib/edgeClient", () => ({ invokeEdge: mocks.invoke }));
vi.mock("@/hooks/logistics/useMapWeatherSync", () => ({
  useMapWeatherSync: () => ({ riskZones: [] }),
}));
vi.mock("@/components/logistics/ClimaAtualCard", () => ({
  ClimaAtualCard: () => null,
}));
vi.mock("@/components/map/CinematicHUD", () => ({ CinematicHUD: () => null }));
vi.mock("@/components/map", () => ({
  MapboxMap: ({ markers }: { markers: MapMarker[] }) => (
    <ul>
      {markers.map((m) => (
        <li
          key={m.id}
          data-testid={`pino-${m.id}`}
          data-pos={`${m.lat},${m.lng}`}
        >
          {m.label} {m.isAnomaly ? "ocorrencia" : "normal"}
        </li>
      ))}
    </ul>
  ),
}));

import MapaRotas from "../MapaRotas";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MapaRotas />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

const resposta = (data: unknown[]) => ({ data, error: null });
const falha = { data: null, error: { message: "offline" } };
const botao = () => screen.getByRole("button", { name: /atualiza/i });
const pino = (id: string) => screen.queryByTestId(`pino-${id}`);
const recargaAutomatica = (client: QueryClient) =>
  act(() => client.refetchQueries({ type: "active" }));

describe("MapaRotas — atualizar o mapa sem recarregar a pagina", () => {
  beforeEach(() => {
    mocks.buscar.mockReset();
    mocks.invoke.mockReset();
  });

  it("o botao busca de novo, fica desabilitado enquanto roda e muda os pinos", async () => {
    mocks.buscar.mockResolvedValueOnce(resposta([entrega("a"), entrega("b")]));
    montar();
    await waitFor(() => expect(pino("b")).not.toBeNull());

    let liberar!: (v: unknown) => void;
    mocks.buscar.mockReturnValueOnce(new Promise((r) => (liberar = r)));
    fireEvent.click(botao());

    await waitFor(() => expect(botao()).toBeDisabled());
    expect(botao()).toHaveTextContent("Atualizando...");

    await act(async () =>
      liberar(resposta([entrega("a", { status: "ocorrencia" })])),
    );

    await waitFor(() => expect(botao()).toBeEnabled());
    expect(pino("a")).toHaveTextContent("ocorrencia");
    expect(pino("b")).toBeNull();
  });

  it("a recarga automatica tambem nao deixa o mapa com dado velho", async () => {
    mocks.buscar.mockResolvedValueOnce(resposta([entrega("a"), entrega("b")]));
    const client = montar();
    await waitFor(() => expect(pino("b")).not.toBeNull());
    // O efeito de geocoding roda num timer: espera a copia local existir.
    await act(() => new Promise((r) => setTimeout(r, 10)));

    mocks.buscar.mockResolvedValueOnce(
      resposta([entrega("a", { status: "ocorrencia" })]),
    );
    await recargaAutomatica(client);

    await waitFor(() => expect(pino("b")).toBeNull());
    expect(pino("a")).toHaveTextContent("ocorrencia");
  });

  it("mantem a coordenada localizada na sessao que o banco nao gravou, ate o endereco mudar", async () => {
    mocks.invoke.mockResolvedValue({ coordinates: { lat: -10, lng: -40 } });
    mocks.buscar.mockResolvedValueOnce(resposta([entrega("a", semCoordenada)]));
    const client = montar();
    await waitFor(() =>
      expect(pino("a")).toHaveAttribute("data-pos", "-10,-40"),
    );

    mocks.buscar.mockResolvedValueOnce(
      resposta([entrega("a", { ...semCoordenada, status: "ocorrencia" })]),
    );
    await recargaAutomatica(client);
    await waitFor(() => expect(pino("a")).toHaveTextContent("ocorrencia"));
    expect(pino("a")).toHaveAttribute("data-pos", "-10,-40");

    mocks.buscar.mockResolvedValueOnce(
      resposta([entrega("a", { endereco_entrega: "Rua nova" })]),
    );
    await recargaAutomatica(client);
    await waitFor(() => expect(pino("a")).toHaveTextContent("Rua nova"));
    expect(pino("a")).toHaveAttribute("data-pos", "-23.5,-46.6");
  });

  it("recarga que falha mostra o erro e mantem o mapa", async () => {
    mocks.buscar.mockResolvedValueOnce(resposta([entrega("a")]));
    montar();
    await waitFor(() => expect(pino("a")).not.toBeNull());

    mocks.buscar.mockResolvedValueOnce(falha);
    fireEvent.click(botao());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível atualizar as rotas",
    );
    expect(pino("a")).not.toBeNull();

    mocks.buscar.mockResolvedValueOnce(resposta([entrega("a")]));
    fireEvent.click(botao());
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("falha na primeira carga mostra o estado de erro, nao um mapa vazio", async () => {
    mocks.buscar.mockResolvedValue(falha);
    montar();
    expect(
      await screen.findByText("Erro ao carregar rotas"),
    ).toBeInTheDocument();
  });

  it("entrega que surge ao atualizar um mapa vazio e geocodificada uma vez so", async () => {
    // Lento de proposito: o efeito do hook dispara com o lote ainda rodando.
    mocks.invoke.mockImplementation(
      () =>
        new Promise((r) =>
          setTimeout(r, 30, { coordinates: { lat: -10, lng: -40 } }),
        ),
    );
    mocks.buscar.mockResolvedValueOnce(resposta([]));
    montar();
    await waitFor(() => expect(botao()).toBeEnabled());

    mocks.buscar.mockResolvedValueOnce(resposta([entrega("a", semCoordenada)]));
    fireEvent.click(botao());

    await waitFor(() =>
      expect(pino("a")).toHaveAttribute("data-pos", "-10,-40"),
    );
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
  });
});
