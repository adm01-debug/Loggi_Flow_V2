import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

// `feature_flags.ai-assistant-v2` existia no banco e nenhum codigo a lia: cada
// pergunta e uma chamada paga de IA e o interruptor nao tinha efeito.

const { gravarTurnoMock } = vi.hoisted(() => ({ gravarTurnoMock: vi.fn() }));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    session: { access_token: "t1", user: { id: "u1" } },
  }),
}));

vi.mock("@/hooks/ai/useHistoricoChat", () => ({
  useHistoricoChat: () => ({
    carregarTurnos: () => Promise.resolve([]),
    gravarTurno: gravarTurnoMock,
    limparHistorico: vi.fn(),
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const flags = vi.hoisted(() => ({
  linhas: [] as Array<{ key: string; is_enabled: boolean }>,
  carregando: false,
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    flags: flags.linhas,
    isLoading: flags.carregando,
  }),
}));

import { AIAssistant } from "./AIAssistant";
import { toast } from "sonner";

function respostaStream(texto: string) {
  const evento = `data: ${JSON.stringify({
    choices: [{ delta: { content: texto } }],
  })}\n\ndata: [DONE]\n\n`;
  return {
    ok: true,
    status: 200,
    body: {
      getReader: () => {
        let entregue = false;
        return {
          read: () =>
            Promise.resolve(
              entregue
                ? { done: true, value: undefined }
                : ((entregue = true),
                  {
                    done: false,
                    value: new TextEncoder().encode(evento),
                  }),
            ),
        };
      },
    },
  } as unknown as Response;
}

describe("AIAssistant — flag ai-assistant-v2", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // jsdom nao implementa scrollIntoView, usado no efeito de rolagem do chat.
    Element.prototype.scrollIntoView = vi.fn();
    flags.carregando = false;
    flags.linhas = [{ key: "ai-assistant-v2", is_enabled: true }];
  });

  it("com a flag ligada, a pergunta é enviada à IA", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(respostaStream("resposta da IA"));
    vi.stubGlobal("fetch", fetchMock);

    render(<AIAssistant />);
    const campo = screen.getByPlaceholderText("Comando de voz ou texto...");
    fireEvent.change(campo, { target: { value: "qual o atraso de hoje?" } });
    fireEvent.keyDown(campo, { key: "Enter" });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "/functions/v1/ai-logistics-assistant",
    );
  });

  it("com a flag desligada, nenhuma chamada de IA é feita", async () => {
    flags.linhas = [{ key: "ai-assistant-v2", is_enabled: false }];
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<AIAssistant />);
    expect(
      screen.getByText(/Assistente de IA desativado em Configurações/),
    ).toBeInTheDocument();

    const campo = screen.getByPlaceholderText("Comando de voz ou texto...");
    expect(campo).toBeDisabled();

    // Mesmo acionando o envio por tecla, nada sai.
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(gravarTurnoMock).not.toHaveBeenCalled();
  });

  it("enquanto as flags carregam, nenhuma chamada de IA sai", () => {
    flags.carregando = true;
    flags.linhas = [];
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<AIAssistant />);
    const campo = screen.getByPlaceholderText("Comando de voz ou texto...");
    // O campo segue habilitado (flag ausente nao desliga), mas o envio espera.
    expect(campo).not.toBeDisabled();
    fireEvent.change(campo, { target: { value: "oi" } });
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("com a flag desligada, os atalhos de insight ficam desabilitados", () => {
    flags.linhas = [{ key: "ai-assistant-v2", is_enabled: false }];
    vi.stubGlobal("fetch", vi.fn());
    render(<AIAssistant />);
    // Os tres atalhos disparam `sendMessage` direto, cada um uma chamada paga.
    for (const rotulo of [
      "Analisar Atrasos",
      "Otimizar Custos",
      "Melhor Transportadora",
    ]) {
      expect(screen.getByRole("button", { name: rotulo })).toBeDisabled();
    }
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("flag ausente no banco não desliga o assistente", () => {
    flags.linhas = [];
    vi.stubGlobal("fetch", vi.fn());
    render(<AIAssistant />);
    expect(
      screen.getByPlaceholderText("Comando de voz ou texto..."),
    ).not.toBeDisabled();
  });
});
