import * as React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  (window as any).__fsLog = [];
  const _f = HTMLElement.prototype.focus;
  (HTMLElement.prototype as any).focus = function (this: HTMLElement, ...a: any[]) {
    (window as any).__fsLog.push("focus->" + (this.getAttribute("aria-label") || this.getAttribute("role") || this.tagName));
    return (_f as any).apply(this, a);
  };
  (Element.prototype as any).focus = (HTMLElement.prototype as any).focus;
  document.addEventListener("focusout", (e: any) => console.log("EV out", e.target?.getAttribute?.("aria-label") ?? e.target?.tagName, "->", e.relatedTarget?.getAttribute?.("aria-label") ?? e.relatedTarget?.tagName ?? "null"), true);
  document.addEventListener("focusin", (e: any) => console.log("EV in ", e.target?.getAttribute?.("aria-label") ?? e.target?.tagName), true);
});

describe("select solto", () => {
  it("abre sem dialogo", async () => {
    render(<div><input aria-label="campo" /><Select><SelectTrigger aria-label="trig"><SelectValue placeholder="x" /></SelectTrigger><SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent></Select></div>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    expect(await screen.findByRole("option", { name: "Opcao A" })).toBeInTheDocument();
    await new Promise(r => setTimeout(r, 30));
    console.log("DBG LOG", JSON.stringify((window as any).__fsLog));
  });
});
