import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MFAEnroll } from "./MFAEnroll";

const startEnrollment = vi.fn();
const verifyEnrollment = vi.fn();
let enrollmentData: unknown = null;

vi.mock("@/hooks/auth/useMFA", () => ({
  useMFA: () => ({
    startEnrollment,
    verifyEnrollment,
    enrollmentData,
    isLoading: false,
  }),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const DADOS = { id: "e1", totp: { qr_code: "", secret: "ABC123" } };

describe("MFAEnroll - saida segura durante a ativacao (etapa 103)", () => {
  beforeEach(() => {
    enrollmentData = null;
    startEnrollment.mockReset();
    verifyEnrollment.mockReset();
  });

  it("avisa o que acontece e oferece continuar antes de sair no meio", () => {
    enrollmentData = DADOS;
    const onCancel = vi.fn();
    render(<MFAEnroll onCancel={onCancel} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "O 2FA ainda não está ativo nesta conta",
    );

    fireEvent.click(screen.getByRole("button", { name: "Terminar de ativar" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(screen.getByRole("button", { name: "Sair mesmo assim" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("cancela direto quando a ativacao nem comecou", () => {
    const onCancel = vi.fn();
    render(<MFAEnroll onCancel={onCancel} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
