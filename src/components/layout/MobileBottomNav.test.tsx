import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const isAdminRef = { current: false };

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: isAdminRef.current }),
}));
vi.mock("@/hooks/common/useNavigationHistory", () => ({
  useNavigationHistory: () => ({ goBack: vi.fn(), canGoBack: false }),
}));

import { MobileBottomNav } from "./MobileBottomNav";

function abrirMenu() {
  render(
    <MemoryRouter>
      <MobileBottomNav />
    </MemoryRouter>,
  );
  // o gatilho do Sheet "Mais" abre a gaveta com os grupos secundarios
  const gatilho = screen.getAllByRole("button").find((b) =>
    /mais/i.test(b.textContent ?? ""),
  );
  if (gatilho) fireEvent.click(gatilho);
}

describe("MobileBottomNav — etapa 018 (item de admin)", () => {
  beforeEach(() => {
    isAdminRef.current = false;
    vi.clearAllMocks();
  });

  it("nao mostra Segurança para quem nao e admin", () => {
    abrirMenu();
    expect(screen.queryByText("Segurança")).not.toBeInTheDocument();
  });

  it("mostra Segurança para administrador", () => {
    isAdminRef.current = true;
    abrirMenu();
    expect(screen.getByText("Segurança")).toBeInTheDocument();
  });
});