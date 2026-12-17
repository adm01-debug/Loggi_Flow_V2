import * as React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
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
        <SelectTrigger aria-label="trig">{process.env.DBG_COMBO ? <input aria-label="combo" /> : <SelectValue placeholder="x" />}</SelectTrigger>
        <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
      </Select>
      {process.env.DBG_TABELA && <div><input aria-label="depois" /></div>}
    </div>
  );
}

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
