import * as React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Dialog, DialogContent, DialogPortal, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
});

function Campo() {
  return (
    <div>
      <input aria-label="campo" />
      <Select>
        <SelectTrigger aria-label="trig">{process.env.DBG_COMBO ? <input aria-label="combo" /> : <span>trig</span>}</SelectTrigger>
        <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
      {process.env.DBG_TABELA && <div><input aria-label="depois" /></div>}
    </div>
  );
}


describe("dbg2", () => {
  it("C: sem dialogo", async () => {
    render(<Campo />);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    expect(await screen.findByRole("option", { name: "Opcao A" })).toBeInTheDocument();
  });

  it("D: dialogo modal=false", async () => {
    render(<Dialog defaultOpen modal={false}><DialogContent autoFocusFirstField={false}><Campo /></DialogContent></Dialog>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    expect(await screen.findByRole("option", { name: "Opcao A" })).toBeInTheDocument();
  });

  it("E: open controlado, fora e dentro", async () => {
    const { rerender } = render(<Campo />);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    expect(await screen.findByRole("option", { name: "Opcao A" })).toBeInTheDocument();
    rerender(<Dialog defaultOpen><DialogContent autoFocusFirstField={false}><Campo /></DialogContent></Dialog>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    expect(await screen.findByRole("option", { name: "Opcao A" })).toBeInTheDocument();
  });

  it("F: dialogo montado fechado e aberto depois", async () => {
    const A = ({ open }: { open: boolean }) => (<Dialog open={open}><DialogContent autoFocusFirstField={false}><Campo /></DialogContent></Dialog>);
    const { rerender } = render(<A open={false} />);
    rerender(<A open />);
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeTruthy());
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    expect(await screen.findByRole("option", { name: "Opcao A" })).toBeInTheDocument();
  });
});


describe("dbg3", () => {
  it("G: campo depois do select", async () => {
    render(<Dialog defaultOpen><DialogContent autoFocusFirstField={false}>
      <Select>
        <SelectTrigger aria-label="trig"><span>trig</span></SelectTrigger>
        <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
      <input aria-label="depois" />
    </DialogContent></Dialog>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    expect(await screen.findByRole("option", { name: "Opcao A" })).toBeInTheDocument();
  });

  it("H: trigger com tabIndex=-1", async () => {
    render(<Dialog defaultOpen><DialogContent autoFocusFirstField={false}>
      <input aria-label="campo" />
      <Select>
        <SelectTrigger aria-label="trig" tabIndex={-1}><span>trig</span></SelectTrigger>
        <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
    </DialogContent></Dialog>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    expect(await screen.findByRole("option", { name: "Opcao A" })).toBeInTheDocument();
  });
});


describe("dbg4", () => {
  it("I: gatilho manual, foco direto no span externo", async () => {
    render(<Dialog defaultOpen><DialogContent autoFocusFirstField={false}>
      <input aria-label="campo" />
      <Select>
        <SelectTrigger aria-label="trig"><span>trig</span></SelectTrigger>
        <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
      <span tabIndex={0} aria-label="porta">porta</span>
    </DialogContent></Dialog>);
    (screen.getByLabelText("porta") as HTMLElement).focus();
    await new Promise(r => setTimeout(r, 20));
    console.log("DBG foco final=", document.activeElement?.getAttribute("aria-label"));
  });
});


describe("dbg5", () => {
  beforeAll(() => {
    document.addEventListener("focusout", (e: any) => {
      console.log("EV out target=", e.target?.getAttribute?.("aria-label") ?? e.target?.getAttribute?.("role"), "rel=", e.relatedTarget?.getAttribute?.("aria-label") ?? e.relatedTarget?.getAttribute?.("role") ?? e.relatedTarget?.tagName);
    }, true);
    document.addEventListener("focusin", (e: any) => {
      console.log("EV in  target=", e.target?.getAttribute?.("aria-label") ?? e.target?.getAttribute?.("role") ?? e.target?.tagName);
    }, true);
  });

  it("J: eventos de foco ao abrir select", async () => {
    render(<Dialog defaultOpen><DialogContent autoFocusFirstField={false}>
      <input aria-label="campo" />
      <Select>
        <SelectTrigger aria-label="trig"><span>trig</span></SelectTrigger>
        <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
    </DialogContent></Dialog>);
    console.log("--- montou ---");
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 10));
  });
});


describe("dbg6", () => {
  it("L: dialogo sem DialogPortal (content bruto do radix)", async () => {
    const Radix = await import("@radix-ui/react-dialog");
    const RadixSelect = await import("@radix-ui/react-select");
    render(<Radix.Root open modal={false}><Radix.Content className="x">
      <input aria-label="campo" />
      <RadixSelect.Root>
        <RadixSelect.Trigger aria-label="trig" style={{ display: "inline-flex" }}>trig</RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content><RadixSelect.Item value="a">Opcao A</RadixSelect.Item></RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
    </Radix.Content></Radix.Root>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 30));
    console.log("DBG lista=", document.querySelectorAll('[role="listbox"]').length, "estouros ate aqui ok");
  });
});


describe("dbgL", () => {
  it("L2: dialogo bruto COM portal interno de conteudo", async () => {
    const Radix = await import("@radix-ui/react-dialog");
    render(<Radix.Root open modal={false}><Radix.Portal><Radix.Content className="x">
      <input aria-label="campo" />
      <Select>
        <SelectTrigger aria-label="trig"><SelectValue placeholder="x" /></SelectTrigger>
        <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
    </Radix.Content></Radix.Portal></Radix.Root>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 30));
    console.log("DBG lista=", document.querySelectorAll('[role="listbox"]').length);
  });

  it("L3: dialogo bruto modal COM portal interno", async () => {
    const Radix = await import("@radix-ui/react-dialog");
    render(<Radix.Root open><Radix.Portal><Radix.Content className="x">
      <input aria-label="campo" />
      <Select>
        <SelectTrigger aria-label="trig"><SelectValue placeholder="x" /></SelectTrigger>
        <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
    </Radix.Content></Radix.Portal></Radix.Root>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 30));
    console.log("DBG lista=", document.querySelectorAll('[role="listbox"]').length);
  });

  it("L4: wrapper do projeto COM sobreposicao extra", async () => {
    render(<Dialog defaultOpen><DialogContent autoFocusFirstField={false}>
      <input aria-label="campo" />
      <Select>
        <SelectTrigger aria-label="trig"><SelectValue placeholder="x" /></SelectTrigger>
        <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
    </DialogContent></Dialog>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 300));
    console.log("DBG LOG", JSON.stringify((window as any).__dbg));
  });
});


describe("dbgM", () => {
  it("L5: dialogo bruto modal, lista sem portal", async () => {
    const Radix = await import("@radix-ui/react-dialog");
    const RS = await import("@radix-ui/react-select");
    render(<Radix.Root open><Radix.Portal><Radix.Content className="x">
      <input aria-label="campo" />
      <RS.Root>
        <RS.Trigger aria-label="trig" style={{ display: "inline-flex" }}>trig</RS.Trigger>
        <RS.Content><RS.Item value="a">Opcao A</RS.Item></RS.Content>
      </RS.Root>
    </Radix.Content></Radix.Portal></Radix.Root>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 30));
    console.log("DBG lista=", document.querySelectorAll('[role="listbox"]').length);
  });

  it("L6: dialogo bruto modal, lista com portal position=popper", async () => {
    const Radix = await import("@radix-ui/react-dialog");
    const RS = await import("@radix-ui/react-select");
    render(<Radix.Root open><Radix.Portal><Radix.Content className="x">
      <input aria-label="campo" />
      <RS.Root>
        <RS.Trigger aria-label="trig" style={{ display: "inline-flex" }}>trig</RS.Trigger>
        <RS.Portal>
          <RS.Content position="popper" sideOffset={4}><RS.Viewport><RS.Item value="a">Opcao A</RS.Item></RS.Viewport></RS.Content>
        </RS.Portal>
      </RS.Root>
    </Radix.Content></Radix.Portal></Radix.Root>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 2000));
    const tr = (globalThis as any).__trace || [];
    console.log("DBG TRACE " + tr.length + " :: " + tr.slice(0, 15).join(" | "));
  });

  it("L7: dialogo do projeto aberto sem modal", async () => {
    render(<Dialog defaultOpen modal={false}><DialogPortal><DialogContent autoFocusFirstField={false}>
      <input aria-label="campo" />
      <Select>
        <SelectTrigger aria-label="trig"><SelectValue placeholder="x" /></SelectTrigger>
        <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
    </DialogContent></DialogPortal></Dialog>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 30));
    console.log("DBG lista=", document.querySelectorAll('[role="listbox"]').length);
  });
});


describe("dbgV", () => {
  it("V1: modal + select sem portal + Viewport", async () => {
    const Radix = await import("@radix-ui/react-dialog");
    const RS = await import("@radix-ui/react-select");
    render(<Radix.Root open><Radix.Portal><Radix.Content className="x">
      <input aria-label="campo" />
      <RS.Root>
        <RS.Trigger aria-label="trig" style={{ display: "inline-flex" }}>trig</RS.Trigger>
        <RS.Content><RS.Viewport><RS.Item value="a">Opcao A</RS.Item></RS.Viewport></RS.Content>
      </RS.Root>
    </Radix.Content></Radix.Portal></Radix.Root>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 50));
    console.log("V1 ok lista=", document.querySelectorAll('[role="listbox"]').length);
  });

  it("V2: modal + select sem portal com Icon", async () => {
    const Radix = await import("@radix-ui/react-dialog");
    const RS = await import("@radix-ui/react-select");
    render(<Radix.Root open><Radix.Portal><Radix.Content className="x">
      <input aria-label="campo" />
      <RS.Root>
        <RS.Trigger aria-label="trig" style={{ display: "inline-flex" }}><span>trig</span><RS.Icon>x</RS.Icon></RS.Trigger>
        <RS.Content><RS.Viewport><RS.Item value="a"><RS.ItemText>Opcao A</RS.ItemText><RS.ItemIndicator>*</RS.ItemIndicator></RS.Item></RS.Viewport></RS.Content>
      </RS.Root>
    </Radix.Content></Radix.Portal></Radix.Root>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 50));
    console.log("V2 ok lista=", document.querySelectorAll('[role="listbox"]').length);
  });

  it("V3: wrappers do projeto sem portal (portal=false)", async () => {
    render(<Dialog defaultOpen><DialogPortal><DialogContent autoFocusFirstField={false}>
      <input aria-label="campo" />
      <Select>
        <SelectTrigger aria-label="trig"><SelectValue placeholder="x" /></SelectTrigger>
        <SelectContent portal={false}><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
    </DialogContent></DialogPortal></Dialog>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 50));
    console.log("V3 ok lista=", document.querySelectorAll('[role="listbox"]').length);
  });
});


describe("dbgW", () => {
  it("W1: modal + select com portal, position item-aligned", async () => {
    const Radix = await import("@radix-ui/react-dialog");
    const RS = await import("@radix-ui/react-select");
    render(<Radix.Root open><Radix.Portal><Radix.Content className="x">
      <input aria-label="campo" />
      <RS.Root>
        <RS.Trigger aria-label="trig" style={{ display: "inline-flex" }}>trig</RS.Trigger>
        <RS.Portal><RS.Content position="item-aligned"><RS.Viewport><RS.Item value="a">Opcao A</RS.Item></RS.Viewport></RS.Content></RS.Portal>
      </RS.Root>
    </Radix.Content></Radix.Portal></Radix.Root>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 50));
    console.log("W1 ok");
  });

  it("W2: modal + select com portal, sem Viewport", async () => {
    const Radix = await import("@radix-ui/react-dialog");
    const RS = await import("@radix-ui/react-select");
    render(<Radix.Root open><Radix.Portal><Radix.Content className="x">
      <input aria-label="campo" />
      <RS.Root>
        <RS.Trigger aria-label="trig" style={{ display: "inline-flex" }}>trig</RS.Trigger>
        <RS.Portal><RS.Content position="popper"><RS.Item value="a">Opcao A</RS.Item></RS.Content></RS.Portal>
      </RS.Root>
    </Radix.Content></Radix.Portal></Radix.Root>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 1500));
    { const tr = (globalThis as any).__trace || []; require("fs").writeFileSync("/tmp/tr2.txt", tr.slice(0, 6).join("\n\n")); console.log("W2 dump " + tr.length); }
  });

  it("W3: modal + select com portal, so conteudo com texto", async () => {
    const Radix = await import("@radix-ui/react-dialog");
    const RS = await import("@radix-ui/react-select");
    render(<Radix.Root open><Radix.Portal><Radix.Content className="x">
      <input aria-label="campo" />
      <RS.Root>
        <RS.Trigger aria-label="trig" style={{ display: "inline-flex" }}>trig</RS.Trigger>
        <RS.Portal><RS.Content position="popper">texto</RS.Content></RS.Portal>
      </RS.Root>
    </Radix.Content></Radix.Portal></Radix.Root>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 50));
    console.log("W3 ok");
  });
});

describe("dbg", () => {
  it("0: debug do alvo", async () => {
    let alvo: any = null;
    const orig = HTMLElement.prototype.focus;
    (HTMLElement.prototype as any).focus = function (this: any, ...a: any[]) { alvo = this; return orig.apply(this, a as any); };
    (Element.prototype as any).focus = (HTMLElement.prototype as any).focus;
    render(<Dialog defaultOpen><DialogContent autoFocusFirstField={false}><Campo /></DialogContent></Dialog>);
    console.log("DBG1 ativo=", document.activeElement?.tagName, document.activeElement?.getAttribute("aria-label"));
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 30));
    console.log("DBG2 focoAplicado=", alvo?.tagName, alvo?.getAttribute("aria-label"), alvo?.getAttribute("role"), "ativo=", document.activeElement?.tagName, document.activeElement?.getAttribute("aria-label"), "lista=", document.querySelectorAll('[role="listbox"]').length);
  });

  it("A: dialogo nativo, trigger do select recebe foco sozinho", async () => {
    render(<Dialog defaultOpen><DialogContent autoFocusFirstField={false}><Campo /></DialogContent></Dialog>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    expect(await screen.findByRole("option", { name: "Opcao A" })).toBeInTheDocument();
  });

  it("B: dialogo nativo com foco inicial no campo", async () => {
    render(<Dialog defaultOpen><DialogContent><Campo /></DialogContent></Dialog>);
    await waitFor(() => expect(screen.getByLabelText("campo")).toHaveFocus());
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    expect(await screen.findByRole("option", { name: "Opcao A" })).toBeInTheDocument();
  });
});
