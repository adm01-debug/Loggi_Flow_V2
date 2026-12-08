import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const copiar = vi.fn();

vi.mock("@/hooks/common/useCopiarLinkDaVisao", () => ({
  useCopiarLinkDaVisao: () => ({ copiar, copiado: false }),
}));

import { BotaoCopiarLink } from "./BotaoCopiarLink";

describe("BotaoCopiarLink (etapa 185)", () => {
  it("tem rotulo acessivel e dispara a copia", async () => {
    copiar.mockResolvedValue("https://app.promo.com/coletas?page=2");
    render(<BotaoCopiarLink />);

    const botao = screen.getByRole("button", {
      name: "Copiar link desta visão",
    });
    fireEvent.click(botao);

    expect(copiar).toHaveBeenCalledTimes(1);
  });
});
