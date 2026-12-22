import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  toastSuccess: vi.fn(),
  scanner: {
    onScan: undefined as undefined | ((r: { text: string }) => void),
  },
}));

const PROPS_DE_ANIMACAO = new Set([
  "initial",
  "animate",
  "exit",
  "transition",
  "whileHover",
  "whileTap",
]);

vi.mock("framer-motion", () => {
  const passaDireto = (tag: string) => {
    const Componente = ({
      children,
      ...props
    }: Record<string, unknown> & { children?: ReactNode }) => {
      const limpas = Object.fromEntries(
        Object.entries(props).filter(([k]) => !PROPS_DE_ANIMACAO.has(k)),
      );
      return createElement(tag, limpas, children);
    };
    Componente.displayName = `motion.${tag}`;
    return Componente;
  };
  const passaProxy = new Proxy(
    {},
    { get: (_alvo, tag: string) => passaDireto(tag) },
  ) as Record<string, unknown>;
  return {
    AnimatePresence: ({ children }: { children?: ReactNode }) => children,
    motion: passaProxy,
    m: passaProxy,
  };
});

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess },
}));

vi.mock("@/components/scanner/QRScannerModal", () => ({
  QRScannerModal: (props: {
    open: boolean;
    onOpenChange: (v: boolean) => void;
    onScan: (r: { text: string }) => void;
  }) => {
    mocks.scanner.onScan = props.onScan;
    return props.open
      ? createElement(
          "div",
          { "data-testid": "scanner" },
          createElement(
            "button",
            { onClick: () => props.onOpenChange(false) },
            "fechar scanner",
          ),
        )
      : null;
  },
}));

vi.mock("@/components/ai/AIAssistant", () => ({
  AIAssistant: () =>
    createElement("div", { "data-testid": "ai" }, "assistente"),
}));

import { MobileQuickActions } from "./MobileQuickActions";

beforeEach(() => {
  mocks.navigate.mockReset();
  mocks.toastSuccess.mockReset();
  mocks.scanner.onScan = undefined;
});

// O botao flutuante e sempre o ultimo botao do DOM (as acoes vem antes dele).
function fab() {
  const botoes = screen.getAllByRole("button");
  return botoes[botoes.length - 1];
}

function abrirMenu() {
  const { container } = render(<MobileQuickActions />);
  fireEvent.click(fab());
  return container;
}

describe("MobileQuickActions", () => {
  it("fechado mostra so o botao flutuante, sem as acoes", () => {
    render(<MobileQuickActions />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByText("Novo Despacho")).toBeNull();
    expect(screen.queryByTestId("scanner")).toBeNull();
  });

  it("clicar no botao abre as 4 acoes e clicar de novo fecha", () => {
    render(<MobileQuickActions />);
    fireEvent.click(fab());
    for (const rotulo of [
      "Novo Despacho",
      "Nova Coleta",
      "Escanear QR",
      "Assistente IA",
    ]) {
      expect(screen.getByText(rotulo)).toBeTruthy();
    }
    fireEvent.click(fab());
    expect(screen.queryByText("Novo Despacho")).toBeNull();
  });

  it("clicar no fundo escurecido fecha o menu", () => {
    const container = abrirMenu();
    const fundo = container.querySelector(".backdrop-blur-md") as HTMLElement;
    fireEvent.click(fundo);
    expect(screen.queryByText("Novo Despacho")).toBeNull();
  });

  it("Novo Despacho e Nova Coleta navegam para suas rotas", () => {
    abrirMenu();
    fireEvent.click(screen.getByText("Novo Despacho"));
    expect(mocks.navigate).toHaveBeenLastCalledWith("/despachos");
    fireEvent.click(screen.getByText("Nova Coleta"));
    expect(mocks.navigate).toHaveBeenLastCalledWith("/coletas?coleta=nova");
    expect(mocks.navigate).toHaveBeenCalledTimes(2);
  });

  it("Escanear QR fecha o menu e abre o scanner", () => {
    abrirMenu();
    fireEvent.click(screen.getByText("Escanear QR"));
    expect(screen.getByTestId("scanner")).toBeTruthy();
    expect(screen.queryByText("Novo Despacho")).toBeNull();
    fireEvent.click(screen.getByText("fechar scanner"));
    expect(screen.queryByTestId("scanner")).toBeNull();
  });

  it("leitura do QR mostra toast de sucesso com o texto lido", () => {
    render(<MobileQuickActions />);
    expect(mocks.scanner.onScan).toBeTypeOf("function");
    mocks.scanner.onScan?.({ text: "ABC-123" });
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);
    expect(mocks.toastSuccess.mock.calls[0][0]).toBe("Código lido: ABC-123");
  });

  it("Assistente IA abre a gaveta com o assistente carregado", async () => {
    abrirMenu();
    fireEvent.click(screen.getByText("Assistente IA"));
    expect(screen.getByText("Assistente de Logística")).toBeTruthy();
    expect(screen.queryByText("Novo Despacho")).toBeNull();
    await act(async () => {
      await Promise.resolve();
    });
    expect(await screen.findByTestId("ai")).toBeTruthy();
  });
});
