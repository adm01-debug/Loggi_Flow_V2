import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Table, TableHead, TableHeader, TableRow } from "./table";

function renderCabecalho(className?: string) {
  render(
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className={className}>Valor</TableHead>
        </TableRow>
      </TableHeader>
    </Table>,
  );
  const th = screen.getByRole("columnheader", { name: "Valor" });
  return { th, envelope: th.firstElementChild as HTMLElement };
}

/**
 * E066: o envelope do título precisa ser um elemento em linha; como bloco flex
 * ele ocupa a célula inteira e ignora o text-align do th.
 */
describe("TableHead: alinhamento do título", () => {
  it.each(["text-right", "text-center"])("respeita %s do th", (alinhamento) => {
    const { th, envelope } = renderCabecalho(alinhamento);

    expect(th.classList.contains(alinhamento)).toBe(true);
    expect(th.classList.contains("text-left")).toBe(false);
    expect(envelope.classList.contains("inline-flex")).toBe(true);
    expect(envelope.classList.contains("flex")).toBe(false);
  });

  it("continua à esquerda quando a coluna não pede alinhamento", () => {
    const { th } = renderCabecalho();

    expect(th.classList.contains("text-left")).toBe(true);
  });
});
