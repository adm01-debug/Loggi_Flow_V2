import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

// `bitrix_sync_enabled` esta em feature_flags (desligada) e nenhum codigo a
// lia: o botao sincronizava com o CRM de todo jeito e a tela nao explicava.

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  flags: { flags: [] as unknown[], isLoading: false },
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => mocks.flags,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock("@/integrations/supabase/client", () => {
  const vazio = Promise.resolve({ data: [], error: null });
  const cadeia: Record<string, unknown> = {};
  const metodos = [
    "select",
    "order",
    "limit",
    "in",
    "eq",
    "maybeSingle",
    "single",
    "upsert",
    "insert",
    "update",
  ];
  for (const m of metodos) cadeia[m] = () => cadeia;
  Object.assign(cadeia, {
    then: vazio.then.bind(vazio),
    catch: vazio.catch.bind(vazio),
    finally: vazio.finally.bind(vazio),
  });
  return {
    supabase: {
      from: () => cadeia,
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

describe("IntegracaoBitrix respeita bitrix_sync_enabled", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.invoke.mockResolvedValue({
      data: { coletas_synced: 0, entregas_synced: 0 },
      error: null,
    });
  });

  it("desabilita o botao e diz o motivo quando a flag esta desligada", async () => {
    mocks.flags = {
      flags: [{ key: "bitrix_sync_enabled", is_enabled: false }],
      isLoading: false,
    };
    montar();

    const botao = await screen.findByRole("button", {
      name: /Sincronização Desativada/i,
    });
    expect(botao).toBeDisabled();
    expect(botao).toHaveAttribute(
      "title",
      expect.stringContaining("bitrix_sync_enabled"),
    );

    fireEvent.click(botao);
    await waitFor(() => expect(mocks.invoke).not.toHaveBeenCalled());
  });

  it("sincroniza quando a flag esta ligada", async () => {
    mocks.flags = {
      flags: [{ key: "bitrix_sync_enabled", is_enabled: true }],
      isLoading: false,
    };
    montar();

    const botao = await screen.findByRole("button", {
      name: /Sincronizar Agora/i,
    });
    expect(botao).toBeEnabled();

    fireEvent.click(botao);
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith(
        "bitrix24-integration",
        expect.objectContaining({
          body: expect.objectContaining({ action: "sync_deals" }),
        }),
      ),
    );
  });

  it("flag ausente nao desliga a sincronizacao", async () => {
    mocks.flags = { flags: [], isLoading: false };
    montar();

    expect(
      await screen.findByRole("button", { name: /Sincronizar Agora/i }),
    ).toBeEnabled();
  });
});
