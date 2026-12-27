import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { withQuery } from "@/test/renderWithQuery";

const banco = vi.hoisted(() => ({
  linhas: [] as { transportadora: string | null; predicted_at: string }[],
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      let filtro: string | null = null;
      const chain = {
        select: () => chain,
        gte: () => chain,
        order: () => chain,
        limit: () => chain,
        eq: (_coluna: string, valor: string) => {
          filtro = valor;
          return chain;
        },
        then: (resolve: (v: unknown) => unknown) =>
          resolve({
            data: banco.linhas.filter(
              (l) => filtro === null || l.transportadora === filtro,
            ),
            error: null,
          }),
      };
      return chain;
    },
  },
}));

vi.mock("@/hooks/predictions/useMitigationActions", () => ({
  useMitigationActions: () => ({
    create: { mutate: vi.fn(), isPending: false },
    list: { data: [] },
  }),
}));

import { RootCausePanel } from "../RootCausePanel";

const linha = (transportadora: string | null) => ({
  entity_id: "e1",
  transportadora,
  was_accurate: false,
  actual_delay_hours: 2,
  horas_estimadas_atraso: 2,
  motivos: ["chuva"],
  predicted_at: new Date().toISOString(),
});

describe("RootCausePanel - filtro de transportadora", () => {
  beforeAll(() => {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.scrollIntoView = () => {};
  });

  beforeEach(() => {
    banco.linhas = [
      linha("Rodonaves"),
      linha("Braspress"),
      linha("Rodonaves"),
      linha(null),
    ];
  });

  it("oferece as transportadoras das predições e mantém a lista ao filtrar", async () => {
    const user = userEvent.setup();
    render(<RootCausePanel />, { wrapper: withQuery() });
    await screen.findByText("Predições analisadas");

    const [filtro] = screen.getAllByRole("combobox");
    await user.click(filtro);
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Todas transportadoras",
      "Braspress",
      "Rodonaves",
    ]);

    await user.click(screen.getByRole("option", { name: "Braspress" }));
    await waitFor(() =>
      expect(screen.getAllByText("Principal: Braspress")).toHaveLength(1),
    );

    await user.click(filtro);
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Todas transportadoras",
      "Braspress",
      "Rodonaves",
    ]);
  });
});
