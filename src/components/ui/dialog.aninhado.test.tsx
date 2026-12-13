import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogTitle } from "./dialog";

/**
 * Etapa 078 do PLANO_UX_NAVEGACAO_200_ETAPAS: dialogo aberto dentro de outro
 * dialogo. O fundo do filho nao escurece de novo, senao a tela atras de dois
 * modais fica preta. O conteudo do pai continua no contexto para o filho saber.
 */
function Aninhado() {
  return (
    <Dialog open>
      <DialogContent>
        <DialogTitle>Detalhe da coleta</DialogTitle>
        <Dialog open>
          <DialogContent>
            <DialogTitle>Reagendar coleta</DialogTitle>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}

function Sozinho() {
  return (
    <Dialog open>
      <DialogContent>
        <DialogTitle>Detalhe da coleta</DialogTitle>
      </DialogContent>
    </Dialog>
  );
}

const overlays = () =>
  Array.from(document.querySelectorAll(".fixed.inset-0.z-50")).filter((el) =>
    el.className.includes("data-[state=open]"),
  );

describe("Dialogo aninhado (etapa 078)", () => {
  it("o dialogo filho nao escurece o fundo de novo", () => {
    render(<Aninhado />);
    expect(screen.getByText("Detalhe da coleta")).toBeDefined();
    expect(screen.getByText("Reagendar coleta")).toBeDefined();

    const camadas = overlays();
    expect(camadas).toHaveLength(2);
    const escuros = camadas.filter((el) => el.className.includes("bg-black/60"));
    const claros = camadas.filter((el) => el.className.includes("bg-transparent"));
    expect(escuros).toHaveLength(1);
    expect(claros).toHaveLength(1);
  });

  it("sozinho, o dialogo escurece o fundo", () => {
    render(<Sozinho />);
    const camadas = overlays();
    expect(camadas).toHaveLength(1);
    expect(camadas[0].className).toContain("bg-black/60");
    expect(camadas[0].className).not.toContain("bg-transparent");
  });
});
