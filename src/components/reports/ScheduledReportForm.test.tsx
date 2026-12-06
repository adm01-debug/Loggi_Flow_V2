import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ScheduledReportForm } from "./ScheduledReportForm";
import type { ScheduledReportFormData } from "@/hooks/analytics/useScheduledReports";

// Os Selects do Radix nao abrem em jsdom; o mock troca cada um por um <select>
// nativo com as mesmas opcoes, mantendo o `onValueChange` real do formulario.
type Opcao = { value?: string; children?: React.ReactNode };
type SelectProps = Opcao & { onValueChange?: (v: string) => void };
vi.mock("@/components/ui/select", async () => {
  const react = await import("react");
  return {
    Select: ({ value, onValueChange, children }: SelectProps) =>
      react.createElement(
        "select",
        {
          value,
          onChange: (e: React.ChangeEvent<HTMLSelectElement>) =>
            onValueChange?.(e.target.value),
        },
        children,
      ),
    SelectTrigger: () => null,
    SelectValue: () => null,
    SelectContent: ({ children }: Opcao) =>
      react.createElement(react.Fragment, null, children),
    SelectItem: ({ value, children }: Opcao) =>
      react.createElement("option", { value }, children),
  };
});

vi.mock("@/components/ui/switch", async () => {
  const react = await import("react");
  return {
    Switch: ({
      checked,
      onCheckedChange,
    }: {
      checked?: boolean;
      onCheckedChange?: (v: boolean) => void;
    }) =>
      react.createElement("input", {
        type: "checkbox",
        role: "switch",
        checked: !!checked,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
          onCheckedChange?.(e.target.checked),
      }),
  };
});

const BASE: ScheduledReportFormData = {
  name: "",
  report_type: "entregas",
  frequency: "weekly",
  day_of_week: 1,
  day_of_month: 1,
  time_of_day: "08:00",
  recipients: [""],
  is_active: true,
};

function Harness({
  onSubmit = vi.fn(),
  onCancel = vi.fn(),
}: {
  onSubmit?: (e: React.FormEvent) => void;
  onCancel?: () => void;
}) {
  const [formData, setFormData] = React.useState<ScheduledReportFormData>(BASE);
  return (
    <>
      <ScheduledReportForm
        formData={formData}
        setFormData={setFormData}
        isEdit={false}
        salvando={false}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
      <pre data-testid="estado">{JSON.stringify(formData)}</pre>
    </>
  );
}

const estado = () =>
  JSON.parse(screen.getByTestId("estado").textContent || "{}");

describe("ScheduledReportForm", () => {
  it("cada campo do agendamento chega ao formData", () => {
    render(<Harness />);
    // Ordem no DOM: tipo de relatorio, frequencia, dia da semana (semanal).
    const selects = screen.getAllByRole("combobox");

    fireEvent.change(screen.getByPlaceholderText(/resumo semanal/i), {
      target: { value: "Semanal de entregas" },
    });
    fireEvent.change(selects[0], { target: { value: "custos" } });
    fireEvent.change(selects[2], { target: { value: "5" } });
    fireEvent.change(screen.getByDisplayValue("08:00"), {
      target: { value: "19:30" },
    });
    fireEvent.click(screen.getByRole("switch"));

    expect(estado()).toMatchObject({
      name: "Semanal de entregas",
      report_type: "custos",
      day_of_week: 5,
      time_of_day: "19:30",
      is_active: false,
    });
  });

  it("frequencia mensal troca dia da semana por dia do mes", () => {
    render(<Harness />);
    expect(screen.getByText("Dia da Semana")).toBeInTheDocument();

    const frequencia = screen.getAllByRole("combobox")[1];
    fireEvent.change(frequencia, { target: { value: "monthly" } });

    expect(screen.queryByText("Dia da Semana")).not.toBeInTheDocument();
    expect(screen.getByText("Dia do Mês")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("spinbutton"), {
      target: { value: "12" },
    });
    expect(estado()).toMatchObject({ frequency: "monthly", day_of_month: 12 });

    fireEvent.change(frequencia, { target: { value: "daily" } });
    expect(screen.queryByText("Dia do Mês")).not.toBeInTheDocument();
  });

  it("destinatarios: adiciona, edita e remove", () => {
    render(<Harness />);
    // Com um unico destinatario nao existe botao de remover.
    expect(screen.getByText("Destinatários")).toBeInTheDocument();
    expect(screen.getAllByPlaceholderText("email@exemplo.com")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: /adicionar/i }));
    const emails = screen.getAllByPlaceholderText("email@exemplo.com");
    expect(emails).toHaveLength(2);

    fireEvent.change(emails[1], { target: { value: "op@exemplo.com" } });
    expect(estado().recipients).toEqual(["", "op@exemplo.com"]);

    // O primeiro botao-icone de lixeira remove o primeiro destinatario.
    const remover = screen
      .getAllByRole("button")
      .filter((b) => b.querySelector('svg[class*="trash"]'));
    expect(remover).toHaveLength(2);
    fireEvent.click(remover[0]);
    expect(estado().recipients).toEqual(["op@exemplo.com"]);
  });

  it("cancelar e enviar chamam os callbacks do pai", () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const onCancel = vi.fn();
    render(<Harness onSubmit={onSubmit} onCancel={onCancel} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    // O nome e `required`: sem ele o navegador barra o submit.
    fireEvent.change(screen.getByPlaceholderText(/resumo semanal/i), {
      target: { value: "Semanal de entregas" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Criar Agendamento" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
