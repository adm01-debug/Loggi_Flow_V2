import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { toast } from "sonner";
import { useWhatsAppNotification } from "./useWhatsAppNotification";

const invokeMock = vi.hoisted(() => vi.fn());

// A flag `whatsapp_notifications_enabled` agora vale tambem no envio manual.
// Aqui ela fica ligada por padrao; cada teste que precisa desliga.
const flags = vi.hoisted(() => ({
  linhas: [] as Array<{ key: string; is_enabled: boolean }>,
  carregando: false,
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: flags.linhas, isLoading: flags.carregando }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

describe("useWhatsAppNotification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.linhas = [
      { key: "whatsapp_notifications_enabled", is_enabled: true },
    ];
    flags.carregando = false;
    invokeMock.mockResolvedValue({
      data: { success: true, messageId: "m-1" },
      error: null,
    });
  });

  it("alerta de coleta manda coleta_id para a edge function", async () => {
    const { result } = renderHook(() => useWhatsAppNotification());
    let retorno;
    await act(async () => {
      retorno = await result.current.sendCollectionAlert("41999998888", "c-1");
    });
    expect(invokeMock).toHaveBeenCalledWith("whatsapp-notification", {
      body: {
        action: "send_collection_alert",
        phone: "41999998888",
        coleta_id: "c-1",
      },
    });
    expect(retorno).toEqual({ success: true, messageId: "m-1" });
    expect(toast.success).toHaveBeenCalled();
  });

  it("mensagem avulsa leva template e variaveis", async () => {
    const { result } = renderHook(() => useWhatsAppNotification());
    await act(async () => {
      await result.current.sendCustomMessage("41999998888", "aviso", {
        message: "oi",
      });
    });
    expect(invokeMock).toHaveBeenCalledWith("whatsapp-notification", {
      body: {
        action: "send_custom",
        phone: "41999998888",
        template: "aviso",
        variables: { message: "oi" },
      },
    });
  });

  it("erro de transporte volta como falha e avisa na tela", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: { message: "boom" },
    });
    const { result } = renderHook(() => useWhatsAppNotification());
    let retorno;
    await act(async () => {
      retorno = await result.current.sendStatusUpdate("4199", "e-1");
    });
    expect(retorno).toEqual({ success: false, error: "boom" });
    expect(toast.error).toHaveBeenCalled();
    expect(result.current.isSending).toBe(false);
  });

  it("edge function que responde success=false repassa o motivo", async () => {
    invokeMock.mockResolvedValue({
      data: { success: false, error: "sem instancia" },
      error: null,
    });
    const { result } = renderHook(() => useWhatsAppNotification());
    let retorno;
    await act(async () => {
      retorno = await result.current.sendDeliveryConfirmation("4199", "e-2");
    });
    expect(retorno).toEqual({ success: false, error: "sem instancia" });
    expect(toast.error).toHaveBeenCalledWith("sem instancia");
  });

  it("excecao inesperada nao escapa do hook", async () => {
    invokeMock.mockRejectedValue(new Error("rede caiu"));
    const { result } = renderHook(() => useWhatsAppNotification());
    let retorno;
    await act(async () => {
      retorno = await result.current.sendStatusUpdate("4199", "e-3");
    });
    expect(retorno).toEqual({ success: false, error: "Unexpected error" });
    expect(result.current.isSending).toBe(false);
  });

  it("flag desligada nao manda mensagem ao cliente", async () => {
    flags.linhas = [
      { key: "whatsapp_notifications_enabled", is_enabled: false },
    ];
    const { result } = renderHook(() => useWhatsAppNotification());
    let retorno;
    await act(async () => {
      retorno = await result.current.sendStatusUpdate("41999998888", "e-9");
    });
    expect(invokeMock).not.toHaveBeenCalled();
    expect(retorno).toEqual({
      success: false,
      error: "whatsapp_desativado",
    });
    expect(toast.error).toHaveBeenCalledWith(
      "Notificações WhatsApp desativadas nas configurações",
    );
    expect(result.current.whatsappAtivo).toBe(false);
  });

  it("flag ausente nao desliga o envio", async () => {
    flags.linhas = [];
    const { result } = renderHook(() => useWhatsAppNotification());
    await act(async () => {
      await result.current.sendStatusUpdate("41999998888", "e-10");
    });
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(result.current.whatsappAtivo).toBe(true);
  });
});
