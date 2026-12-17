import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AvisarClienteWhatsApp } from "./AvisarClienteWhatsApp";

const invokeMock = vi.hoisted(() => vi.fn());

// `whatsapp_notifications_enabled` passou a valer no envio manual; ligada por
// padrao aqui, o teste que precisa desliga.
const flags = vi.hoisted(() => ({
  linhas: [] as Array<{ key: string; is_enabled: boolean }>,
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: flags.linhas, isLoading: false }),
}));

// O primitivo de menu do Radix entraria no denominador de cobertura sem nada a
// provar aqui; o hook `useWhatsAppNotification` e a edge function sao o que
// este teste fixa, por isso ficam reais (so o cliente do Supabase e mockado).
type ItemProps = React.ComponentProps<"button">;
vi.mock("@/components/ui/dropdown-menu", async () => {
  const react = await import("react");
  return {
    DropdownMenuItem: ({
      className,
      onClick,
      disabled,
      title,
      children,
    }: ItemProps) =>
      react.createElement(
        "button",
        { type: "button", className, onClick, disabled, title },
        children,
      ),
  };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

describe("AvisarClienteWhatsApp", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    flags.linhas = [
      { key: "whatsapp_notifications_enabled", is_enabled: true },
    ];
    invokeMock.mockResolvedValue({
      data: { success: true, messageId: "m-1" },
      error: null,
    });
  });

  it("entrega em transito avisa o cliente com o status atual", async () => {
    render(
      <AvisarClienteWhatsApp
        entregaId="e-1"
        telefone=" 41999998888 "
        status="em_transito"
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /avisar cliente \(whatsapp\)/i }),
    );
    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    expect(invokeMock).toHaveBeenCalledWith("whatsapp-notification", {
      body: {
        action: "send_status_update",
        phone: "41999998888",
        entrega_id: "e-1",
      },
    });
  });

  it("entrega concluida oferece o envio do comprovante sob pedido", async () => {
    render(
      <AvisarClienteWhatsApp
        entregaId="e-3"
        telefone="41999998888"
        status="entregue"
      />,
    );
    const botao = screen.getByRole("button", {
      name: /enviar comprovante \(whatsapp\)/i,
    });
    fireEvent.click(botao);
    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    expect(invokeMock).toHaveBeenCalledWith("whatsapp-notification", {
      body: {
        action: "send_delivery_receipt",
        phone: "41999998888",
        entrega_id: "e-3",
      },
    });
  });

  it("entrega em transito nao oferece comprovante", () => {
    render(
      <AvisarClienteWhatsApp
        entregaId="e-4"
        telefone="41999998888"
        status="em_transito"
      />,
    );
    expect(
      screen.queryByRole("button", { name: /enviar comprovante/i }),
    ).toBeNull();
  });

  it("entrega concluida manda a confirmacao de entrega", async () => {
    render(
      <AvisarClienteWhatsApp
        entregaId="e-2"
        telefone="41999998888"
        status="entregue"
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /avisar cliente \(whatsapp\)/i }),
    );
    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    expect(invokeMock.mock.calls[0][1].body.action).toBe(
      "send_delivery_notification",
    );
  });

  it("entrega em ocorrencia oferece avisar o reagendamento (etapa 166)", async () => {
    render(
      <AvisarClienteWhatsApp
        entregaId="e-9"
        telefone="41999998888"
        status="ocorrencia"
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /avisar reagendamento/i }),
    );
    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    expect(invokeMock.mock.calls[0][1].body).toMatchObject({
      action: "send_reschedule_notice",
      phone: "41999998888",
      entrega_id: "e-9",
    });
  });

  it("sem telefone o item fica desabilitado e nao invoca a edge function", () => {
    render(
      <AvisarClienteWhatsApp
        entregaId="e-3"
        telefone="  "
        status="despachado"
      />,
    );
    const item = screen.getByRole("button", {
      name: /sem telefone do cliente/i,
    });
    expect(item).toBeDisabled();
    fireEvent.click(item);
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("flag desligada deixa o item desabilitado e nao invoca nada", () => {
    flags.linhas = [
      { key: "whatsapp_notifications_enabled", is_enabled: false },
    ];
    render(
      <AvisarClienteWhatsApp
        entregaId="e-4"
        telefone="41999998888"
        status="em_transito"
      />,
    );
    const item = screen.getByRole("button", { name: /whatsapp desativado/i });
    expect(item).toBeDisabled();
    expect(item.getAttribute("title")).toContain(
      "whatsapp_notifications_enabled",
    );
    fireEvent.click(item);
    expect(invokeMock).not.toHaveBeenCalled();
  });
});
