import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";

vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
  }) => (
    <select
      aria-label="estado-destino"
      value={value ?? ""}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
      <option value="">Selecione</option>
      <option value="SP">SP</option>
    </select>
  ),
  SelectContent: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  SelectItem: () => null,
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

// O rascunho (etapas 090/093) le o usuario logado; o teste nao precisa do provider.
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" } }),
}));

import { QuotationForm } from "@/components/freight/QuotationForm";

describe("QuotationForm", () => {
  it("envia a UF e o peso que o usuario digitou, mesmo com onSubmit nova a cada render", () => {
    // `CotacaoFrete` recria `onSubmit` a cada render do fluxo; o formulario nao
    // pode remontar por causa disso (perdia UF e foco no meio do preenchimento).
    const enviados: unknown[] = [];
    const { rerender } = render(
      <QuotationForm onSubmit={(d) => enviados.push(d)} />,
    );
    fireEvent.change(screen.getByLabelText("estado-destino"), {
      target: { value: "SP" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Ex: 10/), {
      target: { value: "1" },
    });
    rerender(<QuotationForm onSubmit={(d) => enviados.push(d)} />);
    rerender(<QuotationForm onSubmit={(d) => enviados.push(d)} />);

    fireEvent.click(screen.getByRole("button", { name: /Calcular/i }));

    expect(enviados).toEqual([
      { estado_destino: "SP", peso_kg: 1, volumes: 1, valor_mercadoria: 0 },
    ]);
  });
});
