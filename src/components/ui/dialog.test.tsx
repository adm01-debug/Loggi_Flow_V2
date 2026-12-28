import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./dialog";
import { Button } from "./button";
import { Input } from "./input";

/**
 * Etapa 081 do PLANO_UX_NAVEGACAO_200_ETAPAS: ao abrir, o foco vai para o
 * primeiro campo da janela (nao para o X de fechar); ao fechar, volta ao gatilho.
 */
function Janela({ autoFocusFirstField }: { autoFocusFirstField?: boolean }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Abrir</Button>
      </DialogTrigger>
      <DialogContent autoFocusFirstField={autoFocusFirstField}>
        <DialogTitle>Cadastro</DialogTitle>
        <Input aria-label="Nome" />
        <Input aria-label="E-mail" />
      </DialogContent>
    </Dialog>
  );
}

describe("DialogContent: foco (etapa 081)", () => {
  it("abre com o foco no primeiro campo", async () => {
    render(<Janela />);
    screen.getByRole("button", { name: "Abrir" }).focus();
    screen.getByRole("button", { name: "Abrir" }).click();
    const campo = await screen.findByLabelText("Nome");
    await new Promise((r) => setTimeout(r, 30));
    expect(document.activeElement).toBe(campo);
  });

  it("sem campo no foco automatico, foca o primeiro botao em vez do X", async () => {
    render(<Janela />);
    screen.getByRole("button", { name: "Abrir" }).click();
    const janela = await screen.findByRole("dialog");
    await new Promise((r) => setTimeout(r, 30));
    const x = screen.getByRole("button", { name: "Fechar" });
    expect(janela.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(x);
  });

  it("devolve o foco ao gatilho quando fecha", async () => {
    render(<Janela />);
    const gatilho = screen.getByRole("button", { name: "Abrir" });
    gatilho.focus();
    gatilho.click();
    await screen.findByLabelText("Nome");
    screen.getByRole("button", { name: "Fechar" }).click();
    await new Promise((r) => setTimeout(r, 30));
    expect(document.activeElement).toBe(gatilho);
  });
});

/**
 * Etapa E017 do PLANO-150: a coluna da grade do DialogContent nao cresce com o
 * conteudo (ex.: tabela larga da fatura) e o modal nao passa da tela no celular.
 */
describe("DialogContent: largura da coluna (E017)", () => {
  it("limita a coluna da grade com minmax(0,1fr)", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Fatura</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    const janela = await screen.findByRole("dialog");
    expect(janela).toHaveClass("grid", "grid-cols-[minmax(0,1fr)]");
  });

  it("mantem a coluna limitada quando a tela passa max-w por className", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent className="max-w-5xl">
          <DialogTitle>Fatura</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    const janela = await screen.findByRole("dialog");
    expect(janela).toHaveClass("max-w-5xl", "grid-cols-[minmax(0,1fr)]");
  });
});
