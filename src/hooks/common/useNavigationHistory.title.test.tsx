import { describe, expect, it, vi, afterEach } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useNavigationHistory } from "./useNavigationHistory";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({ insert: vi.fn().mockResolvedValue({ error: null }) })),
  },
}));
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => ({ user: null }) }));

function Probe() {
  useNavigationHistory();
  return null;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Probe />
    </MemoryRouter>,
  );
}

describe("titulo da aba (etapa 016)", () => {
  const original = document.title;
  afterEach(() => {
    document.title = original;
  });

  it("usa o rotulo da rota atual", () => {
    document.title = "antes";
    renderAt("/envios");
    expect(document.title).toBe("Envios · Loggi Flow");
  });

  it("rotulo de rota desconhecida cai no ultimo segmento", () => {
    renderAt("/rota-que-nao-existe");
    expect(document.title).toBe("rota-que-nao-existe · Loggi Flow");
  });

  it("nao sobrescreve o titulo da tela de login", () => {
    document.title = "Entrar";
    renderAt("/auth");
    expect(document.title).toBe("Entrar");
  });
});
