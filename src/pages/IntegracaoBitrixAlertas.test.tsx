import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

// O trigger `on_critical_alert_bitrix_sync` enfileira alerta critico em
// `bitrix_sync_logs` com status 'PENDING_ALERT' e a acao `process_pending_alerts`
// existia na edge function sem nenhum chamador: nem tela, nem job de cron.

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  pendentes: 3,
  flags: {
    flags: [{ key: "bitrix_sync_enabled", is_enabled: true }] as unknown[],
    isLoading: false,
  },
  toastErro: vi.fn(),
  toastAviso: vi.fn(),
  toastOk: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => mocks.flags,
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...a: unknown[]) => mocks.toastOk(...a),
    error: (...a: unknown[]) => mocks.toastErro(...a),
    warning: (...a: unknown[]) => mocks.toastAviso(...a),
    info: (...a: unknown[]) => mocks.toastInfo(...a),
  },
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock("@/integrations/supabase/client", () => {
  const criarCadeia = () => {
    let contagem = false;
    const resolver = () =>
      contagem
        ? { data: null, count: mocks.pendentes, error: null }
        : { data: [], count: null, error: null };
    const cadeia: Record<string, unknown> = {
      select: (_colunas?: string, opcoes?: { head?: boolean }) => {
        if (opcoes?.head) contagem = true;
        return cadeia;
      },
      then: (aceita: (v: unknown) => unknown) =>
        Promise.resolve(resolver()).then(aceita),
    };
    for (const m of [
      "order",
      "limit",
      "in",
      "eq",
      "maybeSingle",
      "single",
      "upsert",
      "insert",
      "update",
    ]) {
      cadeia[m] = () => cadeia;
    }
    return cadeia;
  };
  return {
    supabase: {
      from: () => criarCadeia(),
      functions: { invoke: mocks.invoke },
    },
  };
});

import IntegracaoBitrix from "./IntegracaoBitrix";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(IntegracaoBitrix),
    ),
  );
}

const botaoAlertas = () =>
  screen.getByRole("button", {
    name: /Alerta\(s\) ao CRM|Sem Alertas na Fila/i,
  });

describe("IntegracaoBitrix: fila de alertas críticos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.pendentes = 3;
    mocks.flags = {
      flags: [{ key: "bitrix_sync_enabled", is_enabled: true }],
      isLoading: false,
    };
    mocks.invoke.mockResolvedValue({
      data: { pendentes: 3, enviados: 3, falhas: [] },
      error: null,
    });
  });

  it("mostra quantos alertas estão na fila e envia ao CRM", async () => {
    montar();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Enviar 3 Alerta\(s\) ao CRM/i }),
      ).toBeEnabled(),
    );
    fireEvent.click(botaoAlertas());
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalled());
    expect(mocks.invoke.mock.calls[0][0]).toBe("bitrix24-integration");
    expect(mocks.invoke.mock.calls[0][1]).toMatchObject({
      body: { action: "process_pending_alerts", limit: 50 },
    });
    await waitFor(() =>
      expect(mocks.toastOk).toHaveBeenCalledWith(
        "3 alerta(s) crítico(s) enviados ao CRM.",
      ),
    );
  });

  it("fila vazia deixa o botão travado e não chama a função", async () => {
    mocks.pendentes = 0;
    montar();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Sem Alertas na Fila/i }),
      ).toBeDisabled(),
    );
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("alerta que não saiu continua na fila e a tela avisa", async () => {
    mocks.invoke.mockResolvedValue({
      data: { pendentes: 3, enviados: 1, falhas: ["a", "b"] },
      error: null,
    });
    montar();
    await waitFor(() => expect(botaoAlertas()).toBeEnabled());
    fireEvent.click(botaoAlertas());
    await waitFor(() =>
      expect(mocks.toastAviso).toHaveBeenCalledWith(
        "1 de 3 alertas enviados; 2 continuam na fila.",
      ),
    );
  });

  it("sem responsável no Bitrix, a tela diz o que fazer em português", async () => {
    mocks.invoke.mockResolvedValue({
      data: { error: "bitrix_owner_id_not_configured" },
      error: null,
    });
    montar();
    await waitFor(() => expect(botaoAlertas()).toBeEnabled());
    fireEvent.click(botaoAlertas());
    await waitFor(() =>
      expect(mocks.toastErro).toHaveBeenCalledWith(
        "Falta o responsável (owner) do Bitrix24: os alertas continuam na fila.",
      ),
    );
  });

  it("com a sincronização desligada, o botão fica travado", async () => {
    mocks.flags = {
      flags: [{ key: "bitrix_sync_enabled", is_enabled: false }],
      isLoading: false,
    };
    montar();
    await waitFor(() => expect(botaoAlertas()).toBeDisabled());
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
});
