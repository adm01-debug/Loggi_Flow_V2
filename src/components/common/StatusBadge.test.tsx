import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusBadge } from "./StatusBadge";
import { statusConfigs } from "./statusHelpers";

// Valores dos enums do banco (pg_enum em 2026-12-23): todo status que a tela recebe
// precisa de nome e cor, senao o selo mostra o codigo cru.
const COLETA_STATUS = [
  "aguardando_liberacao",
  "solicitada",
  "em_transito",
  "chegou_expedicao",
  "conferencia_ok",
  "divergencia",
  "finalizada",
];
const ENTREGA_STATUS = [
  "aguardando_producao",
  "pronto_despacho",
  "cotacao_frete",
  "nf_emitida",
  "despachado",
  "em_transito",
  "saiu_entrega",
  "entregue",
  "ocorrencia",
  "finalizado",
];

describe("StatusBadge", () => {
  it("todo status de coleta e de entrega do banco tem nome", () => {
    const faltando = [...COLETA_STATUS, ...ENTREGA_STATUS].filter(
      (s) => !(s in statusConfigs),
    );
    expect(faltando).toEqual([]);
  });

  it("mostra o nome em vez do codigo", () => {
    render(<StatusBadge status="em_transito" />);
    expect(screen.getByText("Em Trânsito")).toBeInTheDocument();
    expect(screen.queryByText("em_transito")).not.toBeInTheDocument();
  });

  it("so pinta de vermelho o que e problema", () => {
    const vermelhos = Object.entries(statusConfigs)
      .filter(([, c]) => c.variant === "destructive")
      .map(([s]) => s)
      .sort();
    expect(vermelhos).toEqual(["atrasado", "error", "ocorrencia"]);
  });

  it("status desconhecido troca _ por espaco", () => {
    render(<StatusBadge status="status_novo_x" />);
    expect(screen.getByText("status novo x")).toBeInTheDocument();
  });
});
