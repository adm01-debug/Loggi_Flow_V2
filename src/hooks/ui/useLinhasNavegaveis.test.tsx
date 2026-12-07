import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useLinhasNavegaveis } from "./useLinhasNavegaveis";

function Tabela({
  onAbrir,
  onSelecionar,
}: {
  onAbrir?: (i: number) => void;
  onSelecionar?: (i: number) => void;
}) {
  const { propsLinha } = useLinhasNavegaveis();
  return (
    <table>
      <tbody>
        {[0, 1, 2].map((i) => (
          <tr
            key={i}
            data-teste={`linha-${i}`}
            {...propsLinha({
              onAbrir: onAbrir ? () => onAbrir(i) : undefined,
              onSelecionar: onSelecionar ? () => onSelecionar(i) : undefined,
            })}
          >
            <td>Linha {i}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function linha(i: number) {
  return screen.getByText(`Linha ${i}`).closest("tr") as HTMLElement;
}

describe("useLinhasNavegaveis", () => {
  it("setas percorrem as linhas", () => {
    render(<Tabela />);
    linha(0).focus();
    fireEvent.keyDown(linha(0), { key: "ArrowDown" });
    expect(document.activeElement).toBe(linha(1));
    fireEvent.keyDown(linha(1), { key: "ArrowUp" });
    expect(document.activeElement).toBe(linha(0));
  });

  it("Home e End vao as pontas", () => {
    render(<Tabela />);
    linha(1).focus();
    fireEvent.keyDown(linha(1), { key: "End" });
    expect(document.activeElement).toBe(linha(2));
    fireEvent.keyDown(linha(2), { key: "Home" });
    expect(document.activeElement).toBe(linha(0));
  });

  it("Enter abre e Espaco marca a linha em foco", () => {
    const onAbrir = vi.fn();
    const onSelecionar = vi.fn();
    render(<Tabela onAbrir={onAbrir} onSelecionar={onSelecionar} />);
    linha(1).focus();
    fireEvent.keyDown(linha(1), { key: "Enter" });
    fireEvent.keyDown(linha(1), { key: " " });
    expect(onAbrir).toHaveBeenCalledWith(1);
    expect(onSelecionar).toHaveBeenCalledWith(1);
  });

  it("tecla dentro de um botao da linha nao navega", () => {
    render(<Tabela />);
    const alvo = document.createElement("button");
    linha(0).appendChild(alvo);
    fireEvent.keyDown(alvo, { key: "ArrowDown" });
    expect(document.activeElement).not.toBe(linha(1));
  });
});
