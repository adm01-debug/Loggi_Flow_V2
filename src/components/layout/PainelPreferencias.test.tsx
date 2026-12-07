import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PainelPreferencias } from "./PainelPreferencias";

vi.mock("@/features/preferences/components/PreferencePanel", () => ({
  PreferencePanel: () => <div data-testid="painel-conteudo">conteúdo</div>,
}));

describe("PainelPreferencias (etapa 191)", () => {
  it("mostra o painel quando aberto", async () => {
    render(<PainelPreferencias aberto onOpenChange={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Preferências" })).toBeTruthy();
    expect(
      await screen.findByTestId("painel-conteudo"),
    ).toBeTruthy();
  });

  it("explica que a escolha vale para este navegador", async () => {
    render(<PainelPreferencias aberto onOpenChange={() => {}} />);
    expect(
      screen.getByText(/valem para este navegador/i),
    ).toBeTruthy();
  });

  it("nao monta o conteudo quando fechado", () => {
    render(<PainelPreferencias aberto={false} onOpenChange={() => {}} />);
    expect(screen.queryByTestId("painel-conteudo")).toBeNull();
  });

  it("o cabecalho oferece a entrada e monta o painel", () => {
    const header = readFileSync(
      resolve(process.cwd(), "src/components/layout/Header.tsx"),
      "utf8",
    );
    const gatilho = header.indexOf("setPreferenciasAbertas(true)");
    expect(gatilho).toBeGreaterThan(-1);
    expect(header.slice(gatilho, gatilho + 260)).toContain("Preferências");
    expect(header).toContain("<PainelPreferencias");
    expect(header).toContain("onOpenChange={setPreferenciasAbertas}");
  });
});
