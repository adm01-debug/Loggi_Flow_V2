import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  gravarTurno: vi.fn(),
  limparHistorico: vi.fn(),
  turnos: [] as Array<{ role: "user" | "assistant"; content: string }>,
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ session: { access_token: "tok-1", user: { id: "u1" } } }),
}));

// Referências estáveis: o componente usa carregarTurnos como dependência de efeito.
vi.mock("@/hooks/ai/useHistoricoChat", () => {
  const carregarTurnos = () => Promise.resolve(h.turnos);
  const retorno = {
    carregarTurnos,
    gravarTurno: h.gravarTurno,
    limparHistorico: h.limparHistorico,
  };
  return { useHistoricoChat: () => retorno };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [], isLoading: false }),
}));

import { AIAssistant } from "./AIAssistant";
import { toast } from "sonner";

const PLACEHOLDER = "Comando de voz ou texto...";

function sse(...pedacos: string[]) {
  return (
    pedacos
      .map(
        (c) =>
          `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`,
      )
      .join("") + "data: [DONE]\n\n"
  );
}

function respostaStream(...blocos: string[]) {
  const fila = blocos.map((b) => new TextEncoder().encode(b));
  return {
    ok: true,
    status: 200,
    body: {
      getReader: () => ({
        read: () =>
          Promise.resolve(
            fila.length > 0
              ? { done: false, value: fila.shift() }
              : { done: true, value: undefined },
          ),
      }),
    },
  } as unknown as Response;
}

function enviar(texto: string) {
  const campo = screen.getByPlaceholderText(PLACEHOLDER);
  fireEvent.change(campo, { target: { value: texto } });
  fireEvent.keyDown(campo, { key: "Enter" });
}

describe("AIAssistant (cobertura)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    h.turnos = [];
    h.gravarTurno.mockResolvedValue(undefined);
    h.limparHistorico.mockResolvedValue(undefined);
  });

  it("sem mensagens mostra a boas-vindas e o aviso de modo seguro", () => {
    render(<AIAssistant />);
    expect(
      screen.getByText("Bem-vindo, Operador de Elite"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Modo Seguro/)).toBeInTheDocument();
  });

  it("as sugestões da boas-vindas preenchem o campo sem enviar", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<AIAssistant />);
    fireEvent.click(
      screen.getByRole("button", { name: /Alertas críticos agora\?/ }),
    );
    expect(screen.getByPlaceholderText(PLACEHOLDER)).toHaveValue(
      "Quais são os alertas críticos agora?",
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Previsão de trânsito para hoje\?/ }),
    );
    expect(screen.getByPlaceholderText(PLACEHOLDER)).toHaveValue(
      "Previsão de trânsito para hoje?",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("o botão de enviar fica desabilitado com o campo vazio", () => {
    render(<AIAssistant />);
    const campo = screen.getByPlaceholderText(PLACEHOLDER);
    const botaoEnviar = document
      .querySelector("svg.lucide-send")
      ?.closest("button");
    expect(botaoEnviar).toBeDisabled();
    fireEvent.change(campo, { target: { value: "oi" } });
    expect(botaoEnviar).not.toBeDisabled();
  });

  it("Enter com o campo vazio ou só espaços não envia nada", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<AIAssistant />);
    enviar("   ");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envia a pergunta com token, histórico e stream e mostra a resposta em streaming", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(respostaStream(sse("Olá, ", "operador!")));
    vi.stubGlobal("fetch", fetchMock);
    render(<AIAssistant />);
    enviar("status das entregas");

    await waitFor(() =>
      expect(screen.getByText("Olá, operador!")).toBeInTheDocument(),
    );
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/functions/v1/ai-logistics-assistant");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer tok-1",
    );
    expect(JSON.parse(init.body as string)).toEqual({
      message: "status das entregas",
      conversationHistory: [],
      stream: true,
    });
    expect(screen.getByText("status das entregas")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(PLACEHOLDER)).toHaveValue("");
  });

  it("grava o turno do usuário e o da IA", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(respostaStream(sse("ok"))),
    );
    render(<AIAssistant />);
    enviar("pergunta");
    await waitFor(() => expect(h.gravarTurno).toHaveBeenCalledTimes(2));
    expect(h.gravarTurno).toHaveBeenNthCalledWith(1, "user", "pergunta");
    expect(h.gravarTurno).toHaveBeenNthCalledWith(2, "assistant", "ok");
  });

  it("acumula pedaços de várias leituras do stream na mesma resposta", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(respostaStream(sse("Parte 1 "), sse("Parte 2"))),
    );
    render(<AIAssistant />);
    enviar("junta");
    await waitFor(() =>
      expect(screen.getByText("Parte 1 Parte 2")).toBeInTheDocument(),
    );
  });

  it("ignora linhas de stream que não são JSON válido", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          respostaStream(`data: {quebrado\n\n${sse("resposta boa")}`),
        ),
    );
    render(<AIAssistant />);
    enviar("teste");
    await waitFor(() =>
      expect(screen.getByText("resposta boa")).toBeInTheDocument(),
    );
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("o atalho Analisar Atrasos envia a consulta pronta", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(respostaStream(sse("analisando")));
    vi.stubGlobal("fetch", fetchMock);
    render(<AIAssistant />);
    fireEvent.click(screen.getByRole("button", { name: "Analisar Atrasos" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const corpo = JSON.parse(
      (fetchMock.mock.calls[0][1] as RequestInit).body as string,
    );
    expect(corpo.message).toBe(
      "Analise todas as entregas com risco de atraso agora.",
    );
  });

  it("limita o histórico enviado às 10 últimas mensagens", async () => {
    h.turnos = Array.from({ length: 12 }, (_, i) => ({
      role: i % 2 === 0 ? ("user" as const) : ("assistant" as const),
      content: `msg-${i}`,
    }));
    const fetchMock = vi.fn().mockResolvedValue(respostaStream(sse("ok")));
    vi.stubGlobal("fetch", fetchMock);
    render(<AIAssistant />);
    await screen.findByText("msg-0");
    enviar("nova");
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const corpo = JSON.parse(
      (fetchMock.mock.calls[0][1] as RequestInit).body as string,
    );
    expect(corpo.conversationHistory).toHaveLength(10);
    expect(corpo.conversationHistory[0].content).toBe("msg-2");
    expect(corpo.conversationHistory[9].content).toBe("msg-11");
  });

  it("carrega o histórico salvo ao abrir", async () => {
    h.turnos = [
      { role: "user", content: "pergunta antiga" },
      { role: "assistant", content: "resposta antiga" },
    ];
    render(<AIAssistant />);
    expect(await screen.findByText("pergunta antiga")).toBeInTheDocument();
    expect(screen.getByText("resposta antiga")).toBeInTheDocument();
    expect(screen.queryByText("Bem-vindo, Operador de Elite")).toBeNull();
  });

  it("limpar histórico esvazia o chat e apaga o histórico salvo", async () => {
    h.turnos = [{ role: "user", content: "algo salvo" }];
    render(<AIAssistant />);
    await screen.findByText("algo salvo");
    const lixeira = document
      // A classe do lucide muda entre versoes (lucide-trash-2 / lucide-trash2).
      .querySelector('svg[class*="trash"]')
      ?.closest("button");
    expect(lixeira).not.toBeNull();
    fireEvent.click(lixeira as HTMLElement);
    await waitFor(() => expect(h.limparHistorico).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("algo salvo")).toBeNull();
    expect(
      screen.getByText("Bem-vindo, Operador de Elite"),
    ).toBeInTheDocument();
  });

  it("resposta 429 mostra o aviso de limite e a mensagem de contingência", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 429, body: null }),
    );
    render(<AIAssistant />);
    enviar("muito");
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Limite de requisições atingido.",
      ),
    );
    expect(
      await screen.findByText(/a inteligência está ocupada/),
    ).toBeInTheDocument();
  });

  it("outro erro HTTP mostra a mensagem genérica", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 500, body: null }),
    );
    render(<AIAssistant />);
    enviar("falha");
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Erro ao processar mensagem estratégica.",
      ),
    );
  });

  it("resposta sem corpo avisa que o stream não está disponível", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 200, body: null }),
    );
    render(<AIAssistant />);
    enviar("sem corpo");
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Stream não disponível"),
    );
  });

  it("falha de rede (valor não-Error) usa a mensagem padrão", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue("offline"));
    render(<AIAssistant />);
    enviar("rede");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Erro na IA"));
  });

  it("minimizar troca o painel por um botão flutuante e restaurar volta", () => {
    render(<AIAssistant />);
    const minimizar = document
      .querySelector("svg.lucide-panel-right-close")
      ?.closest("button");
    expect(minimizar).not.toBeNull();
    fireEvent.click(minimizar as HTMLElement);
    expect(screen.queryByText("Logi-GPT")).toBeNull();
    const flutuante = screen.getByRole("button");
    fireEvent.click(flutuante);
    expect(screen.getByText(/Logi-GPT/)).toBeInTheDocument();
  });

  it("desabilita o campo enquanto a resposta está em andamento", async () => {
    let liberar: ((r: Response) => void) | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockReturnValue(
        new Promise<Response>((resolve) => {
          liberar = resolve;
        }),
      ),
    );
    render(<AIAssistant />);
    enviar("demorada");
    await waitFor(() =>
      expect(screen.getByPlaceholderText(PLACEHOLDER)).toBeDisabled(),
    );
    expect(screen.getByText("Pensando...")).toBeInTheDocument();
    liberar?.(respostaStream(sse("pronto")));
    await waitFor(() =>
      expect(screen.getByPlaceholderText(PLACEHOLDER)).not.toBeDisabled(),
    );
    expect(screen.getByText("pronto")).toBeInTheDocument();
  });
});
