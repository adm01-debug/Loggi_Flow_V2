import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRef, createElement, type ReactNode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Button, buttonVariants } from "./button";

// O framer-motion real adia a troca de conteudo (animacao de saida) e nao
// avanca em jsdom; troca por elementos simples para testar a logica do Button.
const PROPS_DE_ANIMACAO = new Set([
  "initial",
  "animate",
  "exit",
  "transition",
  "variants",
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
  return {
    AnimatePresence: ({ children }: { children?: ReactNode }) => children,
    motion: new Proxy(
      {},
      { get: (_alvo, tag: string) => passaDireto(tag) },
    ) as Record<string, unknown>,
  };
});

describe("buttonVariants", () => {
  it("usa variante e tamanho default sem argumentos", () => {
    const cls = buttonVariants();
    expect(cls).toContain("from-primary");
    expect(cls).toContain("min-h-[44px]");
  });

  it.each([
    ["destructive", "from-destructive"],
    ["outline", "border-input"],
    ["secondary", "bg-secondary"],
    ["ghost", "hover:bg-accent"],
    ["link", "underline-offset-4"],
    ["premium", "before:absolute"],
    ["success", "from-success"],
    ["warning", "from-warning"],
    ["glow", "bg-primary"],
  ] as const)("variante %s inclui %s", (variant, expected) => {
    expect(buttonVariants({ variant })).toContain(expected);
  });

  it.each([
    ["sm", "min-h-[36px]"],
    ["lg", "min-h-[48px]"],
    ["xl", "min-h-[56px]"],
    ["icon", "min-w-[44px]"],
    ["icon-sm", "min-w-[36px]"],
    ["icon-lg", "min-w-[48px]"],
  ] as const)("tamanho %s inclui %s", (size, expected) => {
    expect(buttonVariants({ size })).toContain(expected);
  });
});

describe("Button", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renderiza botao com o texto, iconeLeft e iconRight e repassa ref", () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <Button
        ref={ref}
        iconLeft={<i data-testid="esq" />}
        iconRight={<i data-testid="dir" />}
      >
        Salvar
      </Button>,
    );
    const btn = screen.getByRole("button", { name: "Salvar" });
    expect(ref.current).toBe(btn);
    expect(screen.getByTestId("esq")).toBeTruthy();
    expect(screen.getByTestId("dir")).toBeTruthy();
  });

  it("clique chama onClick", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Ok</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Ok" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("loading=true mostra texto padrao, desabilita e esconde o conteudo", () => {
    render(<Button loading>Enviar</Button>);
    const btn = screen.getByRole("button") as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(screen.getByText("Carregando...")).toBeTruthy();
    expect(screen.queryByText("Enviar")).toBeNull();
    expect(btn.querySelector("svg.animate-spin")).not.toBeNull();
  });

  it("loading=true usa loadingText informado", () => {
    render(
      <Button loading loadingText="Salvando...">
        Enviar
      </Button>,
    );
    expect(screen.getByText("Salvando...")).toBeTruthy();
  });

  it("loading=success mostra texto de sucesso e volta ao normal apos 2s", () => {
    render(<Button loading="success">Enviar</Button>);
    const btn = screen.getByRole("button");
    expect(screen.getByText("Sucesso!")).toBeTruthy();
    expect(btn.className).toContain("!text-success");
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.queryByText("Sucesso!")).toBeNull();
    expect(screen.getByText("Enviar")).toBeTruthy();
    expect(screen.getByRole("button").className).not.toContain("!text-success");
  });

  it("loading=error mostra texto de erro e volta ao normal apos 2s", () => {
    render(
      <Button loading="error" errorText="Falhou">
        Enviar
      </Button>,
    );
    expect(screen.getByText("Falhou")).toBeTruthy();
    expect(screen.getByRole("button").className).toContain("!text-destructive");
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.queryByText("Falhou")).toBeNull();
    expect(screen.getByText("Enviar")).toBeTruthy();
  });

  it("successText customizado e exibido", () => {
    render(
      <Button loading="success" successText="Feito">
        Enviar
      </Button>,
    );
    expect(screen.getByText("Feito")).toBeTruthy();
  });

  it("mudar loading de true para false restaura o conteudo", () => {
    const { rerender } = render(<Button loading>Enviar</Button>);
    expect(screen.queryByText("Enviar")).toBeNull();
    rerender(<Button loading={false}>Enviar</Button>);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByText("Enviar")).toBeTruthy();
    expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it("mouseDown cria efeito ripple que some depois de 600ms", () => {
    const { container } = render(<Button>Ripple</Button>);
    const btn = screen.getByRole("button");
    fireEvent.mouseDown(btn, { clientX: 5, clientY: 5 });
    expect(container.querySelectorAll("span.rounded-full")).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(container.querySelectorAll("span.rounded-full")).toHaveLength(0);
  });

  it("enableRipple=false nao cria ripple", () => {
    const { container } = render(<Button enableRipple={false}>Sem</Button>);
    fireEvent.mouseDown(screen.getByRole("button"));
    expect(container.querySelectorAll("span.rounded-full")).toHaveLength(0);
  });

  it("botao desabilitado nao cria ripple e nao dispara onClick", () => {
    const onClick = vi.fn();
    const { container } = render(
      <Button disabled onClick={onClick}>
        Off
      </Button>,
    );
    const btn = screen.getByRole("button");
    fireEvent.mouseDown(btn);
    fireEvent.click(btn);
    expect(container.querySelectorAll("span.rounded-full")).toHaveLength(0);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("asChild nao aplica estados de loading ao filho", () => {
    render(
      <Button asChild loading>
        <a href="#x">Link</a>
      </Button>,
    );
    expect(screen.getByRole("link", { name: "Link" })).toBeTruthy();
    expect(screen.queryByText("Carregando...")).toBeNull();
  });
});
