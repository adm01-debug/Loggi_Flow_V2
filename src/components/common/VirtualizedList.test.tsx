import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { VirtualizedList } from "./VirtualizedList";

describe("VirtualizedList", () => {
  it("sem altura calculada (jsdom) renderiza a lista inteira", () => {
    const itens = Array.from({ length: 200 }, (_, i) => i);
    render(
      <VirtualizedList
        items={itens}
        estimateSize={40}
        renderItem={(n) => <p key={n}>linha {n}</p>}
      />,
    );
    expect(screen.getAllByText(/^linha /)).toHaveLength(200);
  });
});
