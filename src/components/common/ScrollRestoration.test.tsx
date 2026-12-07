import { describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ScrollRestoration } from "./ScrollRestoration";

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
});
