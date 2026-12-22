import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Label } from "./label";
import { Slider } from "./slider";

describe("Slider", () => {
  it("aplica id, aria-label e aria-labelledby no thumb focavel", () => {
    render(
      <Slider
        id="peso"
        aria-label="Peso"
        aria-labelledby="peso-label"
        defaultValue={[50]}
      />,
    );
    const thumb = screen.getByRole("slider");
    expect(thumb.id).toBe("peso");
    expect(thumb.getAttribute("aria-label")).toBe("Peso");
    expect(thumb.getAttribute("aria-labelledby")).toBe("peso-label");
  });

  it("recebe nome acessivel do Label via aria-labelledby", () => {
    render(
      <div>
        <Label id="peso-preco-label">Peso de preco</Label>
        <Slider aria-labelledby="peso-preco-label" defaultValue={[30]} />
      </div>,
    );
    expect(screen.getByRole("slider", { name: "Peso de preco" })).toBeTruthy();
  });
});
