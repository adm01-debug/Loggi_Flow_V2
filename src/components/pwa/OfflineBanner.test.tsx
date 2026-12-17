import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { OfflineBanner } from "./OfflineBanner";
import { gravarFila } from "@/lib/filaPendencias";

vi.mock("@/hooks/common/useOnlineStatus", () => ({
  useOnlineStatus: () => ({ isOnline: false, wasOffline: true }),
}));

const op = (id: string) => ({
  id,
  type: "update" as const,
  entity: "entrega",
  data: {},
  timestamp: 1,
});

function montar() {
  return render(
    <MemoryRouter>
      <OfflineBanner />
    </MemoryRouter>,
  );
}

describe("OfflineBanner (etapa 123)", () => {
  beforeEach(() => localStorage.clear());

  it("explica o que continua funcionando e o que fica em fila", () => {
    montar();
    expect(screen.getByText(/consultar o que já foi carregado/i)).toBeTruthy();
    expect(screen.getByText(/salvar fica em fila/i)).toBeTruthy();
  });

  it("mostra quantas operacoes esperam e leva para a lista", () => {
    gravarFila([op("1"), op("2")]);
    montar();
    expect(screen.getByText(/2 operações aguardando conexão/i)).toBeTruthy();
    expect(screen.getByRole("link", { name: /ver pendências/i })).toBeTruthy();
  });

  it("usa o singular para uma operacao", () => {
    gravarFila([op("1")]);
    montar();
    expect(screen.getByText(/1 operação aguardando conexão/i)).toBeTruthy();
  });
});
