import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";

const { rteMock, toastError } = vi.hoisted(() => ({
  rteMock: {
    getCustomerByTaxId: vi.fn(),
    customerSearchResult: undefined as unknown,
    customerResult: undefined as unknown,
  },
  toastError: vi.fn(),
}));

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => rteMock,
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlag: () => false,
}));

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => ({ confirm: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: { error: toastError, success: vi.fn() },
}));

import { RTECustomerSync } from "./RTECustomerSync";

describe("RTECustomerSync — CNPJ exato (etapa 087)", () => {
  beforeEach(() => {
    rteMock.getCustomerByTaxId.mockReset();
    toastError.mockReset();
    rteMock.customerSearchResult = undefined;
    rteMock.customerResult = undefined;
  });

  it("envia o CNPJ sem máscara", () => {
    render(<RTECustomerSync />);
    act(() => {
      fireEvent.click(screen.getByText("Sync RTE"));
    });
    act(() => {
      fireEvent.change(screen.getByPlaceholderText("00.000.000/0000-00"), {
        target: { value: "12.345.678/0001-90" },
      });
    });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "" }));
    });

    expect(rteMock.getCustomerByTaxId).toHaveBeenCalledWith({
      taxIdRegistration: "12345678000190",
    });
  });

  it("avisa quando a RTE só casou por sufixo", () => {
    rteMock.customerSearchResult = {
      data: { PersonId: 9, TaxIdRegistration: "00012345678000190", Name: "Vizinho" },
    };
    render(<RTECustomerSync cnpj="12345678000190" />);
    act(() => {
      fireEvent.click(screen.getByText("Sync RTE"));
    });

    expect(
      screen.getByText(/nao encontrado na RTE — a API casou apenas por sufixo/),
    ).toBeTruthy();
  });

  it("mostra o ID RTE do cliente exato", () => {
    rteMock.customerSearchResult = {
      data: { PersonId: 42, TaxIdRegistration: "12345678000190", Name: "Exato" },
    };
    render(<RTECustomerSync cnpj="12345678000190" />);
    act(() => {
      fireEvent.click(screen.getByText("Sync RTE"));
    });

    expect(screen.getByText("ID RTE: 42")).toBeTruthy();
    expect(screen.queryByText(/casou apenas por sufixo/)).toBeNull();
  });
});
