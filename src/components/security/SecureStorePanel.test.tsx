import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SecureStorePanel } from "./SecureStorePanel";

const invokeMock = vi.hoisted(() => vi.fn());

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

describe("SecureStorePanel", () => {
  beforeEach(() => {
    invokeMock.mockReset();
  });

  it("cifra o valor digitado e mostra o resultado", async () => {
    invokeMock.mockResolvedValue({
      data: { ciphertext: "cifrado-abc" },
      error: null,
    });
    render(<SecureStorePanel />);

    fireEvent.change(screen.getByPlaceholderText(/dado sensível/i), {
      target: { value: "12345678900" },
    });
    fireEvent.click(screen.getByRole("button", { name: /executar/i }));

    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    expect(invokeMock).toHaveBeenCalledWith("secure-store", {
      body: { action: "encrypt", value: "12345678900" },
    });
    expect(await screen.findByDisplayValue("cifrado-abc")).toBeTruthy();
  });

  it("nao chama a funcao sem valor digitado", () => {
    render(<SecureStorePanel />);
    fireEvent.click(screen.getByRole("button", { name: /executar/i }));
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("erro da funcao nao derruba a tela", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: new Error("decrypt_failed"),
    });
    render(<SecureStorePanel />);

    fireEvent.change(screen.getByPlaceholderText(/dado sensível/i), {
      target: { value: "qualquer" },
    });
    fireEvent.click(screen.getByRole("button", { name: /executar/i }));

    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/resultado/i)).toBeNull();
  });
});
