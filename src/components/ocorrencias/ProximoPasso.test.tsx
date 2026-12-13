import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ProximoPasso } from "./ProximoPasso";

const agora = new Date();

function montar(tipo: string, horasAtras: number) {
  const criadaEm = new Date(agora.getTime() - horasAtras * 3600_000).toISOString();
  return render(
    <MemoryRouter>
      <ProximoPasso
        ocorrencia={{ id: "o1", tipo_ocorrencia: tipo, created_at: criadaEm }}
      />
    </MemoryRouter>,
  );
}

describe("ProximoPasso", () => {
  it("mostra o proximo passo do tipo ausente (reagendar)", () => {
    montar("ausente", 2);
    expect(screen.getByText(/Próximo passo: Reagendar entrega/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Reagendar entrega/i })).toBeTruthy();
  });

  it("mostra o prazo do SAC do tipo avaria", () => {
    montar("avaria", 2);
    expect(screen.getByText(/48h de prazo/i)).toBeTruthy();
  });

  it("marca SAC vencido quando passou do prazo do tipo", () => {
    montar("extravio", 100);
    expect(screen.getByText(/SAC vencido/i)).toBeTruthy();
  });

  it("nao marca SAC vencido dentro do prazo", () => {
    montar("extravio", 2);
    expect(screen.queryByText(/SAC vencido/i)).toBeNull();
  });
});
