import { beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "./command";

beforeAll(() => {
  // cmdk rola o item selecionado para a vista; jsdom nao implementa.
  Element.prototype.scrollIntoView = vi.fn();
});

function Exemplo({ onSelect }: { onSelect?: (v: string) => void }) {
  return (
    <Command>
      <CommandInput placeholder="Buscar comando" />
      <CommandList>
        <CommandEmpty>Nada encontrado</CommandEmpty>
        <CommandGroup heading="Sugestoes">
          <CommandItem value="calendario" onSelect={onSelect}>
            Calendario
            <CommandShortcut>Ctrl+K</CommandShortcut>
          </CommandItem>
          <CommandItem value="calculadora" onSelect={onSelect}>
            Calculadora
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Outros">
          <CommandItem value="emoji">Emoji</CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

describe("Command", () => {
  it("renderiza input, grupos, itens e atalho", () => {
    render(<Exemplo />);
    expect(screen.getByPlaceholderText("Buscar comando")).toBeTruthy();
    expect(screen.getByText("Sugestoes")).toBeTruthy();
    expect(screen.getByText("Outros")).toBeTruthy();
    expect(screen.getByText("Calendario")).toBeTruthy();
    expect(screen.getByText("Ctrl+K").className).toContain(
      "text-muted-foreground",
    );
    expect(screen.queryByText("Nada encontrado")).toBeNull();
  });

  it("filtra itens ao digitar e mostra o vazio sem resultado", () => {
    render(<Exemplo />);
    const input = screen.getByPlaceholderText("Buscar comando");
    fireEvent.change(input, { target: { value: "calc" } });
    expect(screen.getByText("Calculadora")).toBeTruthy();
    expect(screen.queryByText("Emoji")).toBeNull();
    fireEvent.change(input, { target: { value: "zzzz" } });
    expect(screen.getByText("Nada encontrado")).toBeTruthy();
    expect(screen.queryByText("Calculadora")).toBeNull();
  });

  it("clicar em um item chama onSelect com o valor dele", () => {
    const onSelect = vi.fn();
    render(<Exemplo onSelect={onSelect} />);
    fireEvent.click(screen.getByText("Calculadora"));
    expect(onSelect).toHaveBeenCalledWith("calculadora");
  });

  it("item desabilitado fica marcado e nao dispara onSelect", () => {
    const onSelect = vi.fn();
    render(
      <Command>
        <CommandList>
          <CommandItem value="x" disabled onSelect={onSelect}>
            Bloqueado
          </CommandItem>
        </CommandList>
      </Command>,
    );
    const item = screen.getByText("Bloqueado");
    expect(item.getAttribute("data-disabled")).toBe("true");
    fireEvent.click(item);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("repassa className ao input, lista e item", () => {
    render(
      <Command className="raiz">
        <CommandInput className="meu-input" placeholder="p" />
        <CommandList className="minha-lista">
          <CommandItem className="meu-item" value="a">
            A
          </CommandItem>
        </CommandList>
      </Command>,
    );
    expect(screen.getByPlaceholderText("p").className).toContain("meu-input");
    expect(screen.getByRole("listbox").className).toContain("minha-lista");
    expect(screen.getByText("A").className).toContain("meu-item");
  });
});

describe("CommandDialog", () => {
  it("aberto renderiza o conteudo dentro de um dialogo", () => {
    render(
      <CommandDialog open onOpenChange={() => undefined}>
        <CommandInput placeholder="Buscar no dialogo" />
        <CommandList>
          <CommandItem value="a">Item A</CommandItem>
        </CommandList>
      </CommandDialog>,
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByPlaceholderText("Buscar no dialogo")).toBeTruthy();
    expect(screen.getByText("Item A")).toBeTruthy();
  });

  it("fechado nao renderiza nada", () => {
    render(
      <CommandDialog open={false} onOpenChange={() => undefined}>
        <CommandInput placeholder="Buscar no dialogo" />
      </CommandDialog>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
