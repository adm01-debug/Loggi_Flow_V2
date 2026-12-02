import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

// Ficha docs/pendencias/03-29-qualitygate-estatico.md — a página lê o retrato estático
// public/quality-gate-report.json, que só é regerado à mão. Antes destes testes a página só
// imprimia a data da varredura: um retrato de semanas atrás era exibido como se fosse o estado
// atual do repositório. Estes testes fixam o aviso de idade.

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

import QualityGate from "./QualityGate";

const MS_POR_DIA = 24 * 60 * 60 * 1000;

const retrato = (generatedAt: string) => ({
  generatedAt,
  budget: { lintWarnings: 77, lintErrors: 0, tsErrors: 0 },
  totals: { files: 2, warnings: 5, errors: 0 },
  rules: [{ rule: "react-hooks/refs", warnings: 5, errors: 0 }],
  files: [
    {
      file: "src/a.tsx",
      warnings: 3,
      errors: 0,
      tsErrors: 0,
      rules: [{ rule: "react-hooks/refs", warnings: 3, errors: 0 }],
    },
    { file: "src/b.tsx", warnings: 2, errors: 0, tsErrors: 0, rules: [] },
  ],
});

function mockFetch(generatedAt: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(retrato(generatedAt)),
      }),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("QualityGate — idade do retrato", () => {
  it("avisa quando o retrato passou do limite de 7 dias", async () => {
    mockFetch(new Date(Date.now() - 10 * MS_POR_DIA).toISOString());
    render(<QualityGate />);

    await waitFor(() => {
      expect(screen.getByText("Retrato desatualizado")).toBeInTheDocument();
    });
    expect(
      screen.getByText(/A última varredura tem 10 dia\(s\)/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/podem não ser do código atual/),
    ).toBeInTheDocument();
  });

  it("não avisa quando o retrato é recente", async () => {
    mockFetch(new Date(Date.now() - 2 * MS_POR_DIA).toISOString());
    render(<QualityGate />);

    await waitFor(() => {
      expect(screen.getByText("Arquivos afetados")).toBeInTheDocument();
    });
    expect(screen.queryByText("Retrato desatualizado")).not.toBeInTheDocument();
    expect(screen.getByText(/há 2 dia\(s\)/)).toBeInTheDocument();
  });

  it("avisa quando generatedAt não é uma data válida", async () => {
    mockFetch("data-invalida");
    render(<QualityGate />);

    await waitFor(() => {
      expect(screen.getByText("Retrato desatualizado")).toBeInTheDocument();
    });
    expect(screen.getByText(/não tem data válida/)).toBeInTheDocument();
  });
});
