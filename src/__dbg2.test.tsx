import * as React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FocusScope } from "@radix-ui/react-focus-scope";

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  const _f = HTMLElement.prototype.focus;
  (window as any).__log = [];
  (HTMLElement.prototype as any).focus = function (this: HTMLElement, ...a: any[]) {
    const log = (window as any).__log;
    if (log.length < 12) log.push("f->" + (this.getAttribute("aria-label") || this.getAttribute("role") || this.tagName));
    return (_f as any).apply(this, a);
  };
  (Element.prototype as any).focus = (HTMLElement.prototype as any).focus;
  document.addEventListener("focusin", (e: any) => { const l = (window as any).__log; if (l.length < 12) l.push("in:" + (e.target?.getAttribute?.("aria-label") || e.target?.getAttribute?.("role") || e.target?.tagName)); }, true);
  document.addEventListener("focusout", (e: any) => { const l = (window as any).__log; if (l.length < 12) l.push("out:" + (e.target?.getAttribute?.("aria-label") || e.target?.tagName) + "->" + (e.relatedTarget?.getAttribute?.("aria-label") || e.relatedTarget?.getAttribute?.("role") || e.relatedTarget?.tagName || "null")); }, true);
});

describe("scope", () => {
  it("trigger e lista dentro do mesmo FocusScope", async () => {
    render(<FocusScope trapped loop>
      <div>
        <input aria-label="campo" />
        <Select>
          <SelectTrigger aria-label="trig"><SelectValue placeholder="x" /></SelectTrigger>
          <SelectContent><SelectItem value="a">Opcao A</SelectItem></SelectContent>
        </Select>
      </div>
    </FocusScope>);
    fireEvent.keyDown(screen.getByLabelText("trig"), { key: "Enter" });
    await new Promise(r => setTimeout(r, 30));
    console.log("DBG LOG", JSON.stringify((window as any).__log));
  });
});
