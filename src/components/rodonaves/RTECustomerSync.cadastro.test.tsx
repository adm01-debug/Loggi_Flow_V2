import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

const { rteMock, flag } = vi.hoisted(() => ({
  rteMock: {
    getCustomerByTaxId: vi.fn(),
    saveCustomerAsync: vi.fn(),
    customerSearchResult: undefined as unknown,
    customerResult: undefined as unknown,
  },
  flag: { auto: false },
}));

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => rteMock,
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlag: () => flag.auto,
}));

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => ({ confirm: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import { RTECustomerSync } from "./RTECustomerSync";

const cliente = {
  cnpj: "12.345.678/0001-90",
  razao_social: "Padaria Central Ltda",
  nome_fantasia: "Padaria Central",
};

function abrirEbuscar() {
  render(<RTECustomerSync cliente={cliente} />);
  fireEvent.click(screen.getByText("Sync RTE"));
  fireEvent.change(screen.getByPlaceholderText("00.000.000/0000-00"), {
    target: { value: cliente.cnpj },
  });
}

describe("RTECustomerSync — cadastro automatico (etapa 088)", () => {
  beforeEach(() => {
    flag.auto = false;
    rteMock.saveCustomerAsync.mockReset();
    rteMock.customerSearchResult = { data: { Name: "Outra Empresa", TaxIdRegistration: "99999999000199" } };
  });

  it("nao oferece cadastro com a flag desligada", () => {
    abrirEbuscar();
    expect(screen.queryByText("Cadastrar na RTE")).toBeNull();
  });

  it("oferece cadastro quando a flag esta ligada e o cliente nao existe", () => {
    flag.auto = true;
    abrirEbuscar();
    expect(screen.getByText("Cadastrar na RTE")).toBeTruthy();
  });

  it("envia o corpo montado do cliente local", async () => {
    flag.auto = true;
    rteMock.saveCustomerAsync.mockResolvedValue({});
    abrirEbuscar();
    fireEvent.click(screen.getByText("Cadastrar na RTE"));
    await Promise.resolve();
    expect(rteMock.saveCustomerAsync).toHaveBeenCalledWith({
      body: {
        TaxIdRegistration: "12345678000190",
        Name: "Padaria Central Ltda",
        TradeName: "Padaria Central",
        Email: null,
        Phone: null,
        Address: null,
      },
    });
  });
});
