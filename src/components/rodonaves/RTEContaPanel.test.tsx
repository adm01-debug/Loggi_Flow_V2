import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

const { toastSuccess } = vi.hoisted(() => ({ toastSuccess: vi.fn() }));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: vi.fn() },
}));

import { RTEContaPanel } from "./RTEContaPanel";

describe("RTEContaPanel (etapa 089)", () => {
  beforeEach(() => {
    localStorage.clear();
    toastSuccess.mockClear();
  });

  it("mostra o contrato esperado quando nada foi registrado", () => {
    render(<RTEContaPanel />);
    expect(screen.getByText("44.914.992/0001-38")).toBeTruthy();
    expect(screen.getAllByText(/Vila Guilherme/).length).toBeGreaterThan(0);
    expect(screen.getByText(/nunca registrado/)).toBeTruthy();
  });

  it("avisa quando o rank sai do contrato", () => {
    render(<RTEContaPanel />);
    const rank = screen.getByPlaceholderText("Diamond") as HTMLInputElement;
    fireEvent.change(rank, { target: { value: "Gold" } });
    expect(screen.getByText(/O rank mudou de Diamond para Gold/)).toBeTruthy();
  });

  it("registra a situacao e guarda a data de revisao", () => {
    render(<RTEContaPanel />);
    fireEvent.change(screen.getByPlaceholderText("Diamond"), {
      target: { value: "Diamond" },
    });
    fireEvent.click(screen.getByText("Registrar situação de hoje"));
    const salvo = JSON.parse(localStorage.getItem("rte-conta-situacao") as string);
    expect(salvo.rank).toBe("Diamond");
    expect(typeof salvo.atualizadoEm).toBe("string");
    expect(toastSuccess).toHaveBeenCalled();
  });
});
