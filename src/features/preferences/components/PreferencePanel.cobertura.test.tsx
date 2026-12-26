import { createContext, useContext, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { UserPreferences } from "../types";

const h = vi.hoisted(() => ({
  updatePreference: vi.fn(),
  updateAccessibility: vi.fn(),
  updateGamification: vi.fn(),
  haptic: vi.fn(),
  prefs: null as unknown,
}));

vi.mock("../hooks/useUserPreferences", () => ({
  useUserPreferences: () => ({
    preferences: h.prefs,
    updatePreference: h.updatePreference,
    updateAccessibility: h.updateAccessibility,
    updateGamification: h.updateGamification,
  }),
}));
vi.mock("@/utils/haptics", () => ({ hapticFeedback: h.haptic }));

// O Select do Radix depende de APIs de ponteiro que o jsdom não tem; este
// substituto mantém o contrato (value/onValueChange/SelectItem) para testar o
// painel, não a biblioteca.
vi.mock("@/components/ui/select", () => {
  const Ctx = createContext<(v: string) => void>(() => undefined);
  return {
    Select: ({
      value,
      onValueChange,
      children,
    }: {
      value: string;
      onValueChange: (v: string) => void;
      children: ReactNode;
    }) => (
      <Ctx.Provider value={onValueChange}>
        <div data-testid="select" data-value={value}>
          {children}
        </div>
      </Ctx.Provider>
    ),
    SelectTrigger: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    SelectValue: () => null,
    SelectContent: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    SelectItem: ({
      value,
      children,
    }: {
      value: string;
      children: ReactNode;
    }) => {
      const onChange = useContext(Ctx);
      return (
        <button type="button" onClick={() => onChange(value)}>
          {children}
        </button>
      );
    },
  };
});

import { PreferencePanel } from "./PreferencePanel";

function prefsPadrao(): UserPreferences {
  return {
    density: "standard",
    theme: "dark",
    accessibility: {
      highContrast: false,
      reducedMotion: true,
      fontSize: "md",
      dyslexicFont: false,
    },
    language: "pt-BR",
    gamification: {
      showParticles: true,
      soundEffects: false,
      accentColor: "#0ea5e9",
      animationSpeed: "smooth",
      vibrationIntensity: "high",
    },
  };
}

function interruptorDe(rotulo: string) {
  const linha = screen.getByText(rotulo).closest("div.justify-between");
  expect(linha).not.toBeNull();
  return within(linha as HTMLElement).getByRole("switch");
}

describe("PreferencePanel (cobertura)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.prefs = prefsPadrao();
  });

  it("mostra as três seções", () => {
    render(<PreferencePanel />);
    expect(screen.getByText("Interface")).toBeInTheDocument();
    expect(screen.getByText("Acessibilidade")).toBeInTheDocument();
    expect(screen.getByText("Gamificação")).toBeInTheDocument();
  });

  it("marca o tema atual como selecionado", () => {
    render(<PreferencePanel />);
    expect(screen.getByRole("tab", { name: /Escuro/ })).toHaveAttribute(
      "data-state",
      "active",
    );
    expect(screen.getByRole("tab", { name: /Claro/ })).toHaveAttribute(
      "data-state",
      "inactive",
    );
  });

  it("trocar o tema grava a preferência e dá feedback tátil leve", () => {
    render(<PreferencePanel />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Claro/ }));
    expect(h.haptic).toHaveBeenCalledWith("light");
    expect(h.updatePreference).toHaveBeenCalledWith("theme", "light");
  });

  it("escolher Auto grava o tema system", () => {
    render(<PreferencePanel />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Auto/ }));
    expect(h.updatePreference).toHaveBeenCalledWith("theme", "system");
  });

  it("a densidade atual aparece destacada e as outras como contorno", () => {
    render(<PreferencePanel />);
    const padrao = screen.getByRole("button", { name: "Padrão" });
    const compacto = screen.getByRole("button", { name: "Compacto" });
    expect(padrao.className).toContain("text-primary-foreground");
    expect(compacto.className).not.toContain("text-primary-foreground");
  });

  it.each([
    ["Compacto", "compact"],
    ["Padrão", "standard"],
    ["Amplo", "comfortable"],
  ])("densidade %s grava %s com feedback médio", (rotulo, valor) => {
    render(<PreferencePanel />);
    fireEvent.click(screen.getByRole("button", { name: rotulo }));
    expect(h.haptic).toHaveBeenCalledWith("medium");
    expect(h.updatePreference).toHaveBeenCalledWith("density", valor);
  });

  it("os interruptores refletem o estado salvo", () => {
    render(<PreferencePanel />);
    expect(interruptorDe("Alto Contraste")).toHaveAttribute(
      "aria-checked",
      "false",
    );
    expect(interruptorDe("Reduzir Movimento")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(interruptorDe("Efeitos de Partículas")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(interruptorDe("Efeitos Sonoros")).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("Alto Contraste liga a acessibilidade highContrast", () => {
    render(<PreferencePanel />);
    fireEvent.click(interruptorDe("Alto Contraste"));
    expect(h.updateAccessibility).toHaveBeenCalledWith("highContrast", true);
  });

  it("Reduzir Movimento desliga reducedMotion", () => {
    render(<PreferencePanel />);
    fireEvent.click(interruptorDe("Reduzir Movimento"));
    expect(h.updateAccessibility).toHaveBeenCalledWith("reducedMotion", false);
  });

  it("Efeitos de Partículas desliga showParticles", () => {
    render(<PreferencePanel />);
    fireEvent.click(interruptorDe("Efeitos de Partículas"));
    expect(h.updateGamification).toHaveBeenCalledWith("showParticles", false);
  });

  it("Efeitos Sonoros liga soundEffects", () => {
    render(<PreferencePanel />);
    fireEvent.click(interruptorDe("Efeitos Sonoros"));
    expect(h.updateGamification).toHaveBeenCalledWith("soundEffects", true);
  });

  it("escolher tamanho de fonte grava fontSize", () => {
    render(<PreferencePanel />);
    fireEvent.click(screen.getByRole("button", { name: "Grande (115%)" }));
    expect(h.updateAccessibility).toHaveBeenCalledWith("fontSize", "lg");
  });

  it("escolher velocidade de animação grava animationSpeed", () => {
    render(<PreferencePanel />);
    fireEvent.click(screen.getByRole("button", { name: "Instantâneo" }));
    expect(h.updateGamification).toHaveBeenCalledWith("animationSpeed", "fast");
  });

  it("escolher intensidade hática grava vibrationIntensity", () => {
    render(<PreferencePanel />);
    fireEvent.click(screen.getByRole("button", { name: "Desativado" }));
    expect(h.updateGamification).toHaveBeenCalledWith(
      "vibrationIntensity",
      "none",
    );
  });

  it("valores ausentes de animação e vibração usam os padrões normal e low", () => {
    const prefs = prefsPadrao();
    prefs.gamification.animationSpeed =
      undefined as unknown as UserPreferences["gamification"]["animationSpeed"];
    prefs.gamification.vibrationIntensity =
      undefined as unknown as UserPreferences["gamification"]["vibrationIntensity"];
    h.prefs = prefs;
    render(<PreferencePanel />);
    const valores = screen.getAllByTestId("select").map((s) => s.dataset.value);
    expect(valores).toEqual(["md", "normal", "low"]);
  });

  it("passa o valor salvo para cada seletor", () => {
    render(<PreferencePanel />);
    const valores = screen.getAllByTestId("select").map((s) => s.dataset.value);
    expect(valores).toEqual(["md", "smooth", "high"]);
  });

  it("clicar numa cor de destaque grava accentColor", () => {
    render(<PreferencePanel />);
    fireEvent.click(screen.getByTitle("Emerald"));
    expect(h.updateGamification).toHaveBeenCalledWith("accentColor", "#10b981");
  });

  it("o azul do sistema abre a fila e o vermelho antigo saiu", () => {
    render(<PreferencePanel />);
    const amostras = within(
      screen.getByRole("group", { name: /cor de destaque/i }),
    ).getAllByRole("button");
    expect(amostras[0].getAttribute("title")).toBe("Azul do sistema");
    expect(screen.queryByTitle("Nexus Red")).toBeNull();
  });

  it("a cor de destaque atual fica ampliada", () => {
    render(<PreferencePanel />);
    expect(screen.getByTitle("Azul do sistema").className).toContain("scale-125");
    expect(screen.getByTitle("Amber").className).not.toContain("scale-125");
  });
});
