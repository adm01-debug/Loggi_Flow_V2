import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination } from "./Pagination";
import { FilterBar } from "./FilterBar";

describe("Tabelas e listagens anunciadas (etapa 146)", () => {
  it("associa o cabecalho a coluna e nomeia a tabela", () => {
    render(
      <Table aria-label="Remessas rastreadas">
        <TableHeader>
          <TableRow>
            <TableHead>Numero</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>ENT-2026-0001</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );

    expect(screen.getByRole("table", { name: "Remessas rastreadas" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Numero" }).getAttribute("scope")).toBe("col");
  });

  it("mantem o scope do cabecalho quando pedido como linha", () => {
    render(
      <Table>
        <TableBody>
          <TableRow>
            <TableHead scope="row">Coleta</TableHead>
            <TableCell>10</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );

    expect(screen.getByRole("rowheader", { name: "Coleta" }).getAttribute("scope")).toBe("row");
  });

  it("anuncia a contagem de registros filtrados", () => {
    render(<FilterBar search="" onSearchChange={() => {}} totalFiltered={12} totalOriginal={340} />);

    expect(screen.getByRole("status").textContent).toContain("12 de 340 registros");
  });

  it("anuncia a pagina atual", () => {
    render(
      <Pagination
        currentPage={2}
        totalPages={9}
        totalItems={170}
        pageSize={20}
        startIndex={21}
        endIndex={40}
        hasNextPage
        hasPrevPage
        pageSizeOptions={[20, 50]}
        onPageChange={() => {}}
        onPageSizeChange={() => {}}
        onNextPage={() => {}}
        onPrevPage={() => {}}
        onFirstPage={() => {}}
        onLastPage={() => {}}
      />
    );

    expect(screen.getByRole("status").textContent).toContain("Página 2 de 9");
  });
});
