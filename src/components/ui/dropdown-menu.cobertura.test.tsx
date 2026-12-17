import { describe, expect, it, vi } from "vitest";
import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./dropdown-menu";

describe("DropdownMenu", () => {
  it("nao mostra o conteudo enquanto fechado", () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Abrir</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Editar</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByText("Abrir")).toBeTruthy();
    expect(screen.queryByText("Editar")).toBeNull();
  });

  it("aberto mostra rotulo, grupo, itens, separador e atalho", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Abrir</DropdownMenuTrigger>
        <DropdownMenuContent ref={ref} className="meu-conteudo">
          <DropdownMenuLabel inset>Conta</DropdownMenuLabel>
          <DropdownMenuSeparator className="sep" />
          <DropdownMenuGroup>
            <DropdownMenuItem inset>
              Perfil
              <DropdownMenuShortcut className="atalho">
                Ctrl+P
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByText("Conta").className).toContain("pl-8");
    expect(screen.getByRole("separator").className).toContain("sep");
    const item = screen.getByRole("menuitem", { name: /Perfil/ });
    expect(item.className).toContain("pl-8");
    expect(screen.getByText("Ctrl+P").className).toContain("atalho");
    expect(ref.current?.className).toContain("meu-conteudo");
  });

  it("clicar em um item dispara onSelect", () => {
    const onSelect = vi.fn();
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Abrir</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={onSelect}>Excluir</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("menuitem", { name: "Excluir" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("item desabilitado fica marcado como desabilitado", () => {
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Abrir</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem disabled>Bloqueado</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const item = screen.getByRole("menuitem", { name: "Bloqueado" });
    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(item.hasAttribute("data-disabled")).toBe(true);
  });

  it("checkbox item reflete checked e chama onCheckedChange", () => {
    const onCheckedChange = vi.fn();
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Abrir</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem checked onCheckedChange={onCheckedChange}>
            Mostrar barra
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked={false}>
            Mostrar rodape
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const on = screen.getByRole("menuitemcheckbox", { name: "Mostrar barra" });
    const off = screen.getByRole("menuitemcheckbox", {
      name: "Mostrar rodape",
    });
    expect(on.getAttribute("aria-checked")).toBe("true");
    expect(off.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(on);
    expect(onCheckedChange).toHaveBeenCalledWith(false);
  });

  it("radio group seleciona e notifica o valor", () => {
    const onValueChange = vi.fn();
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Abrir</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup value="a" onValueChange={onValueChange}>
            <DropdownMenuRadioItem value="a">Opcao A</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="b">Opcao B</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(
      screen
        .getByRole("menuitemradio", { name: "Opcao A" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(
      screen
        .getByRole("menuitemradio", { name: "Opcao B" })
        .getAttribute("aria-checked"),
    ).toBe("false");
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Opcao B" }));
    expect(onValueChange).toHaveBeenCalledWith("b");
  });

  it("submenu aberto renderiza gatilho com inset e conteudo", () => {
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Abrir</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuSub open>
            <DropdownMenuSubTrigger inset className="sub-gatilho">
              Mais
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="sub-conteudo">
              <DropdownMenuItem>Item do submenu</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const trigger = screen.getByRole("menuitem", { name: "Mais" });
    expect(trigger.className).toContain("pl-8");
    expect(trigger.className).toContain("sub-gatilho");
    const subItem = screen.getByRole("menuitem", { name: "Item do submenu" });
    expect(subItem.closest("[role=menu]")?.className).toContain("sub-conteudo");
  });
});
