import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";

const { rpcMock, captureMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  captureMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: rpcMock },
}));

vi.mock("@sentry/react", () => ({
  captureException: captureMock,
}));

import {
  AsyncErrorBoundary,
  ErrorBoundary,
  useErrorHandler,
} from "./ErrorBoundary";

const controle = { explodir: true };

function Instavel() {
  if (controle.explodir) throw new Error("falhou ao renderizar");
  return <p>tela recuperada</p>;
}

const originalLocation = window.location;
let locationFalsa: { href: string; reload: ReturnType<typeof vi.fn> };

describe("ErrorBoundary — acoes e fallback", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;
  let consoleWarn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    controle.explodir = true;
    rpcMock.mockReset();
    rpcMock.mockResolvedValue({ error: null });
    captureMock.mockReset();
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
    locationFalsa = { href: "http://localhost/pagina", reload: vi.fn() };
    Object.defineProperty(window, "location", {
      configurable: true,
      value: locationFalsa,
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    consoleError.mockRestore();
    consoleWarn.mockRestore();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("envia a excecao ao Sentry com a pilha de componentes", () => {
    render(
      <ErrorBoundary>
        <Instavel />
      </ErrorBoundary>,
    );
    expect(captureMock).toHaveBeenCalledTimes(1);
    const [erro, opcoes] = captureMock.mock.calls[0];
    expect((erro as Error).message).toBe("falhou ao renderizar");
    expect(opcoes.contexts.react.componentStack).toContain("Instavel");
  });

  it("mostra o fallback customizado em vez da tela padrao", () => {
    render(
      <ErrorBoundary fallback={<p>fallback proprio</p>}>
        <Instavel />
      </ErrorBoundary>,
    );
    expect(screen.getByText("fallback proprio")).toBeInTheDocument();
    expect(
      screen.queryByText("Recuperação de Falha Crítica"),
    ).not.toBeInTheDocument();
  });

  it("Tentar Restaurar limpa o erro e renderiza os filhos de novo", () => {
    render(
      <ErrorBoundary>
        <Instavel />
      </ErrorBoundary>,
    );
    controle.explodir = false;
    fireEvent.click(screen.getByRole("button", { name: /Tentar Restaurar/ }));
    expect(screen.getByText("tela recuperada")).toBeInTheDocument();
    expect(screen.queryByText(/Codigo do erro/)).not.toBeInTheDocument();
  });

  it("Voltar ao Seguro usa history.back quando ha historico", () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    vi.spyOn(window.history, "length", "get").mockReturnValue(3);
    render(
      <ErrorBoundary>
        <Instavel />
      </ErrorBoundary>,
    );
    controle.explodir = false;
    fireEvent.click(screen.getByRole("button", { name: /Voltar ao Seguro/ }));
    expect(back).toHaveBeenCalledTimes(1);
    expect(locationFalsa.href).toBe("http://localhost/pagina");
    expect(screen.getByText("tela recuperada")).toBeInTheDocument();
  });

  it("Voltar ao Seguro vai para a home quando nao ha historico", () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    vi.spyOn(window.history, "length", "get").mockReturnValue(1);
    render(
      <ErrorBoundary>
        <Instavel />
      </ErrorBoundary>,
    );
    controle.explodir = false;
    fireEvent.click(screen.getByRole("button", { name: /Voltar ao Seguro/ }));
    expect(back).not.toHaveBeenCalled();
    expect(locationFalsa.href).toBe("/");
  });

  it("Painel Principal navega para a raiz", () => {
    render(
      <ErrorBoundary>
        <Instavel />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Painel Principal/ }));
    expect(locationFalsa.href).toBe("/");
  });

  it("avisa no console quando a RPC responde com erro", async () => {
    rpcMock.mockResolvedValue({ error: { message: "rls negou" } });
    render(
      <ErrorBoundary>
        <Instavel />
      </ErrorBoundary>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(consoleWarn).toHaveBeenCalledWith(
      "Falha ao registrar crash em telemetry_logs:",
      "rls negou",
    );
  });

  it("avisa no console quando a RPC rejeita com Error ou valor simples", async () => {
    rpcMock.mockRejectedValueOnce(new Error("rede caiu"));
    const a = render(
      <ErrorBoundary>
        <Instavel />
      </ErrorBoundary>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(consoleWarn).toHaveBeenCalledWith(
      "Falha ao registrar crash em telemetry_logs:",
      "rede caiu",
    );
    a.unmount();

    rpcMock.mockRejectedValueOnce("texto solto");
    render(
      <ErrorBoundary>
        <Instavel />
      </ErrorBoundary>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(consoleWarn).toHaveBeenCalledWith(
      "Falha ao registrar crash em telemetry_logs:",
      "texto solto",
    );
  });

  it("em desenvolvimento mostra o console de debug com o erro", () => {
    vi.stubEnv("NODE_ENV", "development");
    render(
      <ErrorBoundary>
        <Instavel />
      </ErrorBoundary>,
    );
    expect(screen.getByText("Debug Console")).toBeInTheDocument();
    expect(screen.getByText("Error: falhou ao renderizar")).toBeInTheDocument();
  });

  it("fora de desenvolvimento nao mostra o console de debug", () => {
    vi.stubEnv("NODE_ENV", "production");
    render(
      <ErrorBoundary>
        <Instavel />
      </ErrorBoundary>,
    );
    expect(screen.queryByText("Debug Console")).not.toBeInTheDocument();
  });
});

describe("AsyncErrorBoundary", () => {
  beforeEach(() => {
    controle.explodir = true;
    rpcMock.mockReset();
    rpcMock.mockResolvedValue({ error: null });
    vi.spyOn(console, "error").mockImplementation(() => {});
    locationFalsa = { href: "http://localhost/", reload: vi.fn() };
    Object.defineProperty(window, "location", {
      configurable: true,
      value: locationFalsa,
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    vi.restoreAllMocks();
  });

  it("mostra mensagem de erro e Recarregar chama location.reload", () => {
    render(
      <AsyncErrorBoundary>
        <Instavel />
      </AsyncErrorBoundary>,
    );
    expect(screen.getByText("Erro ao carregar conteúdo")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Recarregar" }));
    expect(locationFalsa.reload).toHaveBeenCalledTimes(1);
  });

  it("renderiza os filhos quando nao ha erro", () => {
    controle.explodir = false;
    render(
      <AsyncErrorBoundary>
        <Instavel />
      </AsyncErrorBoundary>,
    );
    expect(screen.getByText("tela recuperada")).toBeInTheDocument();
  });
});

describe("useErrorHandler", () => {
  it("guarda o erro, limpa com resetError e relanca com throwError", () => {
    const { result } = renderHook(() => useErrorHandler());
    expect(result.current.error).toBeNull();
    expect(() => result.current.throwError()).not.toThrow();

    const falha = new Error("boom");
    act(() => result.current.handleError(falha));
    expect(result.current.error).toBe(falha);
    expect(() => result.current.throwError()).toThrow("boom");

    act(() => result.current.resetError());
    expect(result.current.error).toBeNull();
  });
});
