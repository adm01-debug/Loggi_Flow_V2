import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const insert = vi.fn((_tabela: string, _payload: unknown) =>
  Promise.resolve({ error: null }),
);

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => ({
      insert: (payload: unknown) => {
        insert(tabela, payload);
        return Promise.resolve({ error: null });
      },
    }),
  },
}));

const estado: { usuario: { id: string } | null } = { usuario: { id: "u-1" } };
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: estado.usuario }),
}));

import { useTelemetriaAcoes } from "./useTelemetriaAcoes";

const wrapper = ({ children }: { children: ReactNode }) => (
  <MemoryRouter initialEntries={["/coletas"]}>{children}</MemoryRouter>
);

function ultimoEnvio() {
  const chamadas = insert.mock.calls;
  return chamadas[chamadas.length - 1]?.[1] as Record<string, unknown> | undefined;
}

function metadata() {
  return (ultimoEnvio()?.metadata ?? {}) as Record<string, unknown>;
}

describe("useTelemetriaAcoes (etapa 195)", () => {
  beforeEach(() => {
    insert.mockClear();
    estado.usuario = { id: "u-1" };
    document.body.innerHTML = "";
  });

  it("registra o clique com rota, elemento e texto", async () => {
    const botao = document.createElement("button");
    botao.textContent = "Salvar coleta";
    document.body.appendChild(botao);

    const { unmount } = renderHook(() => useTelemetriaAcoes(), { wrapper });
    botao.click();

    await waitFor(() => expect(insert).toHaveBeenCalled());
    expect(ultimoEnvio()?.message).toBe("acao");
    expect(metadata()).toMatchObject({
      tipo: "acao",
      texto: "Salvar coleta",
      repetiu: false,
      rota: "/coletas",
    });
    unmount();
  });

  it("marca repeticao quando o mesmo elemento e clicado de novo", async () => {
    const botao = document.createElement("button");
    botao.textContent = "Enviar";
    document.body.appendChild(botao);

    const { unmount } = renderHook(() => useTelemetriaAcoes(), { wrapper });
    botao.click();
    botao.click();

    await waitFor(() => expect(insert).toHaveBeenCalledTimes(2));
    expect(metadata().repetiu).toBe(true);
    unmount();
  });

  it("registra erro de campo marcado como invalido no envio", async () => {
    const formulario = document.createElement("form");
    formulario.id = "form-coleta";
    const campo = document.createElement("input");
    campo.name = "destinatario";
    campo.setAttribute("aria-invalid", "true");
    formulario.appendChild(campo);
    document.body.appendChild(formulario);

    const { unmount } = renderHook(() => useTelemetriaAcoes(), { wrapper });
    formulario.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

    await waitFor(() => expect(insert).toHaveBeenCalled());
    expect(ultimoEnvio()?.message).toBe("formulario");
    expect(metadata()).toMatchObject({
      tipo: "formulario",
      campo: "destinatario",
      fluxo: "form-coleta",
    });
    unmount();
  });

  it("sem usuario logado nao grava nada", () => {
    estado.usuario = null;
    const botao = document.createElement("button");
    botao.textContent = "Salvar";
    document.body.appendChild(botao);

    const { unmount } = renderHook(() => useTelemetriaAcoes(), { wrapper });
    botao.click();
    expect(insert).not.toHaveBeenCalled();
    unmount();
  });
});
