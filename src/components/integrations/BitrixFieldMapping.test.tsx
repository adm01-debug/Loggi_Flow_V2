import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

type Linha = { id: string; field_mapping: Record<string, unknown> } | null;

const m = vi.hoisted(() => ({
  linha: null as Linha,
  update: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("sonner", () => ({ toast: m.toast }));

vi.mock("@/integrations/supabase/client", () => {
  const leitura: Record<string, unknown> = {};
  for (const k of ["select", "order", "limit"]) leitura[k] = () => leitura;
  leitura.maybeSingle = () => Promise.resolve({ data: m.linha, error: null });
  return {
    supabase: {
      from: () => ({
        ...leitura,
        update: (valores: { field_mapping: Record<string, unknown> }) => {
          m.update(valores);
          if (m.linha) m.linha.field_mapping = valores.field_mapping;
          return { eq: () => Promise.resolve({ error: null, count: 1 }) };
        },
      }),
    },
  };
});

import { BitrixFieldMapping } from "./BitrixFieldMapping";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(BitrixFieldMapping),
    ),
  );
}

describe("BitrixFieldMapping", () => {
  beforeEach(() => {
    m.linha = { id: "c1", field_mapping: {} };
    m.update.mockClear();
    m.toast.success.mockClear();
    m.toast.error.mockClear();
  });

  it("avisa que falta owner_id quando o mapa esta vazio", async () => {
    montar();
    expect(await screen.findByText(/owner_id não configurado/)).toBeTruthy();
  });

  it("cria owner_id como numero", async () => {
    montar();
    await screen.findByText(/owner_id não configurado/);
    fireEvent.change(screen.getByLabelText("Campo"), {
      target: { value: "owner_id" },
    });
    fireEvent.change(screen.getByLabelText("Valor"), {
      target: { value: "42" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Adicionar/ }));
    await waitFor(() =>
      expect(m.update).toHaveBeenCalledWith({
        field_mapping: { owner_id: 42 },
      }),
    );
    expect(m.toast.success).toHaveBeenCalledWith("Campo adicionado.");
  });

  it("rejeita owner_id nao numerico sem gravar", async () => {
    montar();
    await screen.findByText(/owner_id não configurado/);
    fireEvent.change(screen.getByLabelText("Campo"), {
      target: { value: "owner_id" },
    });
    fireEvent.change(screen.getByLabelText("Valor"), {
      target: { value: "abc" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Adicionar/ }));
    await waitFor(() => expect(m.toast.error).toHaveBeenCalled());
    expect(m.update).not.toHaveBeenCalled();
  });

  it("edita um campo existente", async () => {
    m.linha = { id: "c1", field_mapping: { owner_id: 1 } };
    montar();
    fireEvent.click(await screen.findByLabelText("Editar owner_id"));
    fireEvent.change(screen.getByLabelText("Valor"), {
      target: { value: "7" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Salvar campo/ }));
    await waitFor(() =>
      expect(m.update).toHaveBeenCalledWith({
        field_mapping: { owner_id: 7 },
      }),
    );
  });

  it("remove um campo depois de confirmar", async () => {
    m.linha = {
      id: "c1",
      field_mapping: { owner_id: 1, responsible_id: 2 },
    };
    montar();
    fireEvent.click(await screen.findByLabelText("Remover responsible_id"));
    fireEvent.click(await screen.findByRole("button", { name: "Remover" }));
    await waitFor(() =>
      expect(m.update).toHaveBeenCalledWith({
        field_mapping: { owner_id: 1 },
      }),
    );
  });
});
