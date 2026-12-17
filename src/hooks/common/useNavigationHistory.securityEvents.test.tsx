import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { NavigationProvider, useNavigationHistory } from "./useNavigationHistory";

const tabelas: string[] = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn((tabela: string) => {
      tabelas.push(tabela);
      return { insert: vi.fn().mockResolvedValue({ error: null }) };
    }),
  },
}));
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => ({ user: { id: "u-1" } }) }));

function Probe() {
  const { currentLabel } = useNavigationHistory();
  return <span data-testid="label">{currentLabel}</span>;
}

describe("NavigationProvider — origem da navegacao (etapa 196)", () => {
  it("grava a tela em telemetry_logs e nao em security_events", () => {
    tabelas.length = 0;
    render(
      <MemoryRouter initialEntries={["/envios"]}>
        <NavigationProvider>
          <Routes>
            <Route path="*" element={<Probe />} />
          </Routes>
        </NavigationProvider>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("label")).toHaveTextContent("Envios");
    expect(tabelas).toContain("telemetry_logs");
    expect(tabelas).not.toContain("security_events");
  });
});
