import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const modo = vi.hoisted(() => ({ celular: false, tablet: false }));

vi.mock("@/hooks/common/useMediaQuery", () => ({
  useIsMobile: () => modo.celular,
  useIsTablet: () => modo.tablet,
}));

import { ResponsiveTable, type ResponsiveColumn } from "./ResponsiveTable";

interface Item {
  id: string;
  numero: string;
  cliente: string;
  peso: string;
}

const dados: Item[] = [
  { id: "a", numero: "ENT-0001", cliente: "Padaria Sol", peso: "12 kg" },
  { id: "b", numero: "ENT-0002", cliente: "Mercado Luz", peso: "8 kg" },
];

const colunas: ResponsiveColumn<Item>[] = [
  { key: "numero", header: "Número", priority: 1, render: (i) => i.numero },
  { key: "cliente", header: "Cliente", priority: 1, render: (i) => i.cliente },
  { key: "peso", header: "Peso", priority: 2, render: (i) => i.peso },
];

/**
 * Etapa 164: no celular, puxar a lista para baixo (com o dedo, a partir do
 * topo) recarrega e mostra o estado "Atualizando"; no desktop nao acontece.
 */
function toque(tipo: "touchstart" | "touchmove" | "touchend", y: number) {
  const evento = new Event(tipo, { bubbles: true });
  const pontos = tipo === "touchend" ? [] : [{ clientX: 10, clientY: y }];
  Object.defineProperty(evento, "touches", { value: pontos });
  Object.defineProperty(evento, "changedTouches", { value: [{ clientX: 10, clientY: y }] });
  document.body.dispatchEvent(evento);
}

/**
 * Etapa 165: no tablet (769-1024px) a tabela continua tabela, mas sem as
 * colunas de prioridade 2 — em vez de herdar o desktop inteiro.
 */
describe("ResponsiveTable — etapa 165 (tablet)", () => {
  it("no tablet a tabela esconde as colunas de prioridade 2", () => {
    modo.celular = false;
    modo.tablet = true;
    render(
      <ResponsiveTable
        ariaLabel="Remessas"
        data={dados}
        columns={colunas}
        keyExtractor={(i) => i.id}
      />,
    );
    expect(screen.getByRole("table")).toBeTruthy();
    const cabecalhoPeso = screen.getByRole("columnheader", { name: "Peso" });
    expect(cabecalhoPeso.className).toContain("hidden lg:table-cell");
    const cabecalhoCliente = screen.getByRole("columnheader", { name: "Cliente" });
    expect(cabecalhoCliente.className).not.toContain("hidden lg:table-cell");
    modo.tablet = false;
  });

  it("no desktop todas as colunas de prioridade 1 e 2 aparecem", () => {
    modo.celular = false;
    modo.tablet = false;
    render(
      <ResponsiveTable
        ariaLabel="Remessas"
        data={dados}
        columns={colunas}
        keyExtractor={(i) => i.id}
      />,
    );
    const cabecalhoPeso = screen.getByRole("columnheader", { name: "Peso" });
    expect(cabecalhoPeso.className).not.toContain("hidden lg:table-cell");
  });
});

describe("ResponsiveTable — etapa 164 (puxar para atualizar)", () => {
  it("no celular puxar para baixo chama a recarga e mostra o estado", async () => {
    modo.celular = true;
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (q: string) => ({
        matches: q.includes("pointer: coarse"),
        media: q,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    });
    const recarregar = vi.fn(() => new Promise((r) => setTimeout(r, 0)));
    render(
      <ResponsiveTable
        ariaLabel="Remessas"
        data={dados}
        columns={colunas}
        keyExtractor={(i) => i.id}
        onRecarregar={recarregar}
      />,
    );
    toque("touchstart", 40);
    toque("touchmove", 200);
    toque("touchend", 200);
    await screen.findByText("Atualizando…");
    expect(recarregar).toHaveBeenCalledTimes(1);
  });

  it("no desktop a recarga por gesto nao existe", () => {
    modo.celular = false;
    const recarregar = vi.fn();
    render(
      <ResponsiveTable
        ariaLabel="Remessas"
        data={dados}
        columns={colunas}
        keyExtractor={(i) => i.id}
        onRecarregar={recarregar}
      />,
    );
    toque("touchstart", 40);
    toque("touchmove", 200);
    toque("touchend", 200);
    expect(recarregar).not.toHaveBeenCalled();
  });
});

/**
 * Etapa 150 do PLANO_UX_NAVEGACAO_200_ETAPAS: a listagem principal vira
 * cartoes no celular, com a coluna essencial primeiro e o resto em "ver
 * detalhes"; no desktop continua tabela.
 */
describe("ResponsiveTable (etapa 150)", () => {
  it("no celular mostra cartoes com as colunas essenciais e os detalhes atras do resumo", () => {
    modo.celular = true;
    render(
      <ResponsiveTable
        ariaLabel="Remessas rastreadas"
        data={dados}
        columns={colunas}
        keyExtractor={(i) => i.id}
      />,
    );

    const lista = screen.getByRole("list", { name: "Remessas rastreadas" });
    expect(lista.getAttribute("data-lista-navegavel")).toBe("");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("ENT-0001")).toBeTruthy();
    expect(screen.getAllByText("Ver detalhes")).toHaveLength(2);
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("no celular Enter abre o registro e Espaco marca a linha", () => {
    modo.celular = true;
    const abrir = vi.fn();
    const marcar = vi.fn();
    render(
      <ResponsiveTable
        ariaLabel="Remessas"
        data={dados}
        columns={colunas}
        keyExtractor={(i) => i.id}
        onRowClick={abrir}
        onSelecionar={marcar}
        selecionado={(i) => i.id === "b"}
      />,
    );

    const cartoes = screen.getAllByRole("listitem");
    fireEvent.keyDown(cartoes[0], { key: "Enter" });
    fireEvent.keyDown(cartoes[0], { key: " " });
    expect(abrir).toHaveBeenCalledWith(dados[0]);
    expect(marcar).toHaveBeenCalledWith(dados[0]);
    expect(cartoes[1].getAttribute("aria-current")).toBe("true");
    expect(cartoes[0].getAttribute("aria-current")).toBeNull();
  });

  it("as setas percorrem os cartoes sem mouse", () => {
    modo.celular = true;
    render(
      <ResponsiveTable
        ariaLabel="Remessas"
        data={dados}
        columns={colunas}
        keyExtractor={(i) => i.id}
        onRowClick={() => {}}
      />,
    );

    const cartoes = screen.getAllByRole("listitem");
    cartoes[0].focus();
    fireEvent.keyDown(cartoes[0], { key: "ArrowDown" });
    expect(document.activeElement).toBe(cartoes[1]);
  });

  it("carregando mostra esqueleto nas duas versoes e respeita o estado vazio", () => {
    modo.celular = true;
    const { container, rerender } = render(
      <ResponsiveTable
        ariaLabel="Remessas"
        data={[]}
        columns={colunas}
        keyExtractor={(i) => i.id}
        carregando
        emptyState={<p>Nada aqui</p>}
      />,
    );

    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
    expect(screen.queryByText("Nada aqui")).toBeNull();
    expect(container.querySelectorAll(".card-base")).toHaveLength(5);

    modo.celular = false;
    rerender(
      <ResponsiveTable
        ariaLabel="Remessas"
        data={[]}
        columns={colunas}
        keyExtractor={(i) => i.id}
        carregando
        emptyState={<p>Nada aqui</p>}
      />,
    );

    expect(container.querySelector('[aria-busy="true"] table')).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(6);
  });

  it("no desktop continua tabela com cabecalho e clique na linha", () => {
    modo.celular = false;
    const abrir = vi.fn();
    render(
      <ResponsiveTable
        ariaLabel="Remessas rastreadas"
        data={dados}
        columns={colunas}
        keyExtractor={(i) => i.id}
        onRowClick={abrir}
      />,
    );

    expect(screen.getByRole("table", { name: "Remessas rastreadas" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Número" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Peso" })).toBeTruthy();
    fireEvent.click(screen.getByText("ENT-0002"));
    expect(abrir).toHaveBeenCalledWith(dados[1]);
  });
});
