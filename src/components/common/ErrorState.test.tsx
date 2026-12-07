import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ErrorState, classificarFalha } from "./ErrorState";

const renderizar = (ui: React.ReactNode) =>
  render(<MemoryRouter>{ui}</MemoryRouter>);

describe("ErrorState (etapa 112)", () => {
  it("mostra o que falhou e oferece tentar de novo", () => {
    const onRetry = vi.fn();
    renderizar(<ErrorState onRetry={onRetry} detail="HTTP 500" />);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Nao foi possivel carregar esta area")).toBeTruthy();
    expect(screen.getByText("HTTP 500")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /tentar novamente/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("oferece caminho alternativo quando informado", () => {
    renderizar(<ErrorState alternativeTo="/envios" alternativeLabel="Voltar aos envios" />);

    expect(screen.getByRole("button", { name: /voltar aos envios/i })).toBeTruthy();
  });

  it("sem retry nem alternativa mostra so a explicacao", () => {
    renderizar(<ErrorState title="Falha ao salvar" description="Tente mais tarde." />);

    expect(screen.getByText("Falha ao salvar")).toBeTruthy();
    expect(screen.getByText("Tente mais tarde.")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("ErrorState - rede, lentidao e servidor (etapa 110)", () => {
  it("navegador offline mostra o texto e a acao de conexao", () => {
    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderizar(<ErrorState onRetry={vi.fn()} />);

    expect(screen.getByText("Sem conexão com a internet")).toBeTruthy();
    expect(screen.getByRole("button", { name: /tentar de novo/i })).toBeTruthy();
    onLine.mockRestore();
  });

  it("tempo esgotado pede para aguardar", () => {
    renderizar(<ErrorState error={{ status: 504 }} onRetry={vi.fn()} />);

    expect(
      screen.getByText("O servidor demorou demais para responder"),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /tentar de novo agora/i })).toBeTruthy();
    expect(screen.getByText(/aguarde alguns segundos/i)).toBeTruthy();
  });

  it("erro do servidor avisa que nao e a conexao do usuario", () => {
    renderizar(<ErrorState error={new Error("HTTP 503 Service Unavailable")} />);

    expect(screen.getByText("O servidor falhou ao responder")).toBeTruthy();
    expect(screen.getByText(/não é problema da sua conexão/i)).toBeTruthy();
  });

  it("titulo e texto escolhidos por quem chama vencem o texto padrao", () => {
    renderizar(<ErrorState title="Erro ao carregar clientes" error={{ status: 500 }} />);

    expect(screen.getByText("Erro ao carregar clientes")).toBeTruthy();
    expect(
      screen.getByText(/falha é do lado do sistema/i),
    ).toBeTruthy();
  });

  it("classifica por nome do erro, status e mensagem", () => {
    expect(classificarFalha({ name: "AbortError" })).toBe("timeout");
    expect(classificarFalha(new TypeError("Failed to fetch"))).toBe("rede");
    expect(classificarFalha({ status: 502 })).toBe("servidor");
    expect(classificarFalha(new Error("algo inesperado"))).toBe("desconhecido");
    expect(classificarFalha(undefined)).toBe("desconhecido");
  });
});
