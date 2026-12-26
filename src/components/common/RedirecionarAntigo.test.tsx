import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { RedirecionarAntigo } from "./RedirecionarAntigo";
import { rotas } from "@/lib/routes";

const REDIRECIONAMENTOS_ANTIGOS = rotas
  .filter((rota) => rota.redirecionaPara)
  .map((rota) => ({ de: rota.path, para: rota.redirecionaPara as string }));

describe("RedirecionarAntigo", () => {
  it("leva o parametro da rota antiga para a rota nova", () => {
    render(
      <MemoryRouter initialEntries={["/envio/env-123"]}>
        <Routes>
          <Route path="/envio/:id" element={<RedirecionarAntigo para="/envios/:id" />} />
          <Route path="/envios/:id" element={<p>Envio env-123</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Envio env-123")).toBeInTheDocument();
  });

  it("sem parametro na rota, nao inventa valor", () => {
    render(
      <MemoryRouter initialEntries={["/home"]}>
        <Routes>
          <Route path="/home" element={<RedirecionarAntigo para="/" />} />
          <Route path="/" element={<p>Início</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Início")).toBeInTheDocument();
  });
});

describe("REDIRECIONAMENTOS_ANTIGOS", () => {
  it("todo endereco antigo e destino sao internos", () => {
    for (const { de, para } of REDIRECIONAMENTOS_ANTIGOS) {
      expect(de.startsWith("/")).toBe(true);
      expect(para.startsWith("/")).toBe(true);
    }
  });

  it("nao ha endereco antigo repetido", () => {
    const enderecos = REDIRECIONAMENTOS_ANTIGOS.map((r) => r.de);
    expect(new Set(enderecos).size).toBe(enderecos.length);
  });

  it("o /dashboard antigo cai no inicio", () => {
    expect(REDIRECIONAMENTOS_ANTIGOS.find((r) => r.de === "/dashboard")?.para).toBe("/");
  });
});
