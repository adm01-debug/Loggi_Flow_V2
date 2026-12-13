import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Tabs } from "@/components/ui/tabs";
import { TelemetriaAbas } from "./TelemetriaAbas";

function renderizar() {
  return render(
    <Tabs defaultValue="database">
      <TelemetriaAbas />
    </Tabs>,
  );
}

describe("TelemetriaAbas", () => {
  it("oferece as seis fontes de telemetria do painel", () => {
    renderizar();
    const abas = screen.getAllByRole("tab");
    expect(abas).toHaveLength(6);
    expect(abas.map((aba) => aba.textContent?.trim())).toEqual([
      "Banco de Dados",
      "Bio_Sync",
      "Navegacao",
      "Aplicação & Erros",
      "DevOps (DORA)",
      "Incidentes",
    ]);
  });

  it("começa na aba do banco de dados", () => {
    renderizar();
    expect(
      screen.getByRole("tab", { name: /banco de dados/i }),
    ).toHaveAttribute("data-state", "active");
  });
});