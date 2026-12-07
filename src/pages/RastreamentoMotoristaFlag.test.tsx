import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// `realtime-tracking-lalamove` estava no banco e nenhum codigo a lia: a tela
// consultava a Lalamove a cada 10 s com o interruptor desligado.

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

// Duas coletas: uma com fornecedor e codigo de rastreamento, outra sem nenhum
// dos dois, para o fallback da lista (numero da coleta e id) tambem rodar.
const COLETAS = [
  {
    id: "c1",
    numero_coleta: "COL-1",
    codigo_rastreamento: "ORD-1",
    fornecedor: { razao_social: "Fornecedor Um" },
  },
  {
    id: "c2",
    numero_coleta: "COL-2",
    codigo_rastreamento: null,
    fornecedor: null,
  },
];

vi.mock("@/integrations/supabase/client", () => {
  const criarBuilder = () => {
    const resultado = { data: COLETAS, error: null };
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: () => builder,
      is: () => builder,
      not: () => builder,
      order: () => builder,
      limit: () => Promise.resolve(resultado),
      insert: vi.fn().mockResolvedValue({ error: null }),
      then: (aceita: (v: unknown) => unknown) =>
        Promise.resolve(resultado).then(aceita),
    };
    return builder;
  };
  return {
    supabase: {
      from: () => criarBuilder(),
      functions: { invoke: invokeMock },
    },
  };
});

vi.mock("@/hooks/data/useRealtime", () => ({ useRealtime: () => undefined }));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children?: React.ReactNode }) =>
    children ?? null,
}));

vi.mock("react-map-gl/maplibre", () => {
  const Stub = ({ children }: { children?: React.ReactNode }) =>
    children ?? null;
  return { default: Stub, Map: Stub, Marker: Stub, NavigationControl: Stub };
});

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

const flags = vi.hoisted(() => ({
  linhas: [] as Array<{ key: string; is_enabled: boolean }>,
  carregando: false,
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    flags: flags.linhas,
    isLoading: flags.carregando,
  }),
}));

import RastreamentoMotorista from "./RastreamentoMotorista";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <RastreamentoMotorista />
    </QueryClientProvider>,
  );
}

describe("RastreamentoMotorista — flag realtime-tracking-lalamove", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.carregando = false;
    flags.linhas = [{ key: "realtime-tracking-lalamove", is_enabled: true }];
  });

  it("com a flag ligada, os controles de rastreio ficam disponíveis", () => {
    montar();
    expect(screen.queryByText(/Rastreamento Lalamove desativado/i)).toBeNull();
    expect(screen.getByRole("button", { name: /Iniciar Live/i })).toBeEnabled();
  });

  it("com a flag desligada, a tela avisa e os controles ficam travados", () => {
    flags.linhas = [{ key: "realtime-tracking-lalamove", is_enabled: false }];
    montar();
    expect(
      screen.getByText(/Rastreamento Lalamove desativado em Configurações/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Iniciar Live/i }),
    ).toBeDisabled();
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("com a flag ligada, o modo Live liga e desliga na própria tela", () => {
    montar();
    const botao = screen.getByRole("button", { name: /Iniciar Live/i });
    fireEvent.click(botao);
    expect(screen.getByRole("button", { name: /Parar Live/i })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: /Parar Live/i }));
    expect(screen.getByRole("button", { name: /Iniciar Live/i })).toBeEnabled();
  });

  it("flag ausente não trava a tela", () => {
    flags.linhas = [];
    montar();
    expect(screen.queryByText(/Rastreamento Lalamove desativado/i)).toBeNull();
  });
});
