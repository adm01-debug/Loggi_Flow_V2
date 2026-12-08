import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ScrollRestoration, registrarPosicao } from "./ScrollRestoration";

let direcaoAtual = "forward";
vi.mock("@/hooks/common/useNavigationHistory", () => ({
  useNavigationHistory: () => ({
    direction: direcaoAtual,
    recentPages: [],
    currentLabel: "",
    getPageLabel: () => "",
    goBack: () => {},
    backTargetLabel: null,
    canGoBack: false,
  }),
}));

function Tela({ texto }: { texto: string }) {
  return <h1>{texto}</h1>;
}

describe("ScrollRestoration — foco (etapa 121)", () => {
  it("foca o titulo mesmo quando ele aparece depois (tela lazy)", async () => {
    const principal = document.createElement("main");
    principal.id = "main-content";
    document.body.appendChild(principal);
    // jsdom nao implementa scrollTo em elementos.
    principal.scrollTo = (() => {}) as HTMLElement["scrollTo"];

    render(
      <MemoryRouter initialEntries={["/segunda"]}>
        <ScrollRestoration />
        <Routes>
          <Route path="/segunda" element={<Tela texto="Segunda" />} />
        </Routes>
      </MemoryRouter>,
    );

    // O h1 so entra no DOM depois do efeito — como acontece com a tela lazy.
    principal.innerHTML = "<h1>Segunda</h1>";
    principal.querySelector("h1")?.remove();
    setTimeout(() => {
      principal.innerHTML = "<h1>Segunda</h1>";
    }, 30);

    await waitFor(() => expect(document.activeElement?.tagName).toBe("H1"), { timeout: 2000 });
    principal.remove();
  });

  it("desmontado nao foca mais o titulo que aparece depois", async () => {
    const principal = document.createElement("main");
    principal.id = "main-content";
    document.body.appendChild(principal);
    principal.scrollTo = (() => {}) as HTMLElement["scrollTo"];

    const { unmount } = render(
      <MemoryRouter initialEntries={["/vazia"]}>
        <ScrollRestoration />
      </MemoryRouter>,
    );
    unmount();
    // Timer/rAF em voo apos a desmonte: antes, o callback seguia e focava.
    principal.innerHTML = "<h1>Depois</h1>";
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(document.activeElement?.tagName).not.toBe("H1");
    principal.remove();
  });
});

describe("ScrollRestoration — volta ao topo (etapa 122)", () => {
  function preparar() {
    const principal = document.createElement("main");
    principal.id = "main-content";
    document.body.appendChild(principal);
    const scrollTo = vi.fn();
    principal.scrollTo = scrollTo as unknown as HTMLElement["scrollTo"];
    return { principal, scrollTo };
  }

  beforeEach(() => {
    direcaoAtual = "forward";
  });

  it("entrar numa tela nova comeca no topo", async () => {
    const { principal, scrollTo } = preparar();
    registrarPosicao("/clientes", 640);

    render(
      <MemoryRouter initialEntries={["/clientes"]}>
        <ScrollRestoration />
      </MemoryRouter>,
    );

    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" }));
    principal.remove();
  });

  it("voltar retoma a posicao anterior", async () => {
    const { principal, scrollTo } = preparar();
    registrarPosicao("/clientes", 640);
    direcaoAtual = "back";

    render(
      <MemoryRouter initialEntries={["/clientes"]}>
        <ScrollRestoration />
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith({ top: 640, behavior: "instant" }),
    );
    expect(scrollTo).not.toHaveBeenCalledWith({ top: 0, behavior: "instant" });
    principal.remove();
  });
});
