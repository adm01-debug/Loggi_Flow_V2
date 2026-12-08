import { render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ReducedMotionProvider } from "./ReducedMotion";
import { MotionSeguro } from "./MotionSeguro";

function ler(caminho: string): string {
  return readFileSync(resolve(process.cwd(), caminho), "utf8");
}

describe("movimento reduzido no shell (etapa 189)", () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.reduceMotion;
  });

  it("mostra o conteudo com o movimento desligado", async () => {
    localStorage.setItem("motion-preference", "disabled");
    render(
      <ReducedMotionProvider>
        <MotionSeguro>
          <p>conteudo do shell</p>
        </MotionSeguro>
      </ReducedMotionProvider>,
    );

    expect(screen.getByText("conteudo do shell")).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.dataset.reduceMotion).toBe("true");
    });
  });

  it("mostra o conteudo com o movimento ligado", async () => {
    localStorage.setItem("motion-preference", "enabled");
    render(
      <ReducedMotionProvider>
        <MotionSeguro>
          <p>conteudo do shell</p>
        </MotionSeguro>
      </ReducedMotionProvider>,
    );

    expect(screen.getByText("conteudo do shell")).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.dataset.reduceMotion).toBe("false");
    });
  });

  it("o provedor envolve a aplicacao com o controle de animacao", () => {
    const provedores = ler("src/components/LazyProviders.tsx");
    expect(provedores).toContain("<ReducedMotionProvider>");
    expect(provedores).toContain("<MotionSeguro>");

    const controle = ler("src/components/accessibility/MotionSeguro.tsx");
    expect(controle).toContain("MotionConfig");
    expect(controle).toContain('"always"');
    expect(controle).toContain('"user"');
    expect(controle).toContain("motionEnabled");
  });

  it("o CSS desliga brilho e transicao da barra de carregamento", () => {
    const css = ler("src/index.css");
    expect(css).toContain("#nprogress .bar");
    expect(css).toMatch(
      /html\[data-reduce-motion="true"\] \*,[\s\S]*transition-duration: 0\.001ms !important;/,
    );
    expect(css).toMatch(/html\[data-reduce-motion="true"\] \.animate-shimmer/);
  });
});
