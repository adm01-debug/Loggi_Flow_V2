import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const byParams = vi.fn();

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  RODONAVES_STATUS_MAP: {},
  useRodonavesTracking: () => ({ trackBatchByParams: byParams }),
}));

import { RTETrackingPanel } from "./RTETrackingPanel";

describe("RTETrackingPanel - busca por CT-e", () => {
  it("manda o numero do CT-e como texto, que e o que a edge aceita", async () => {
    const user = userEvent.setup();
    render(<RTETrackingPanel />);
    await user.click(screen.getByRole("tab", { name: /por parâmetros/i }));
    await user.type(
      screen.getByLabelText("CNPJ Remetente *"),
      "12345678901234",
    );
    await user.type(screen.getByLabelText("CT-e Número"), "987654");
    await user.click(
      screen.getByRole("button", { name: /buscar por parâmetros/i }),
    );

    expect(byParams).toHaveBeenCalledWith(
      expect.objectContaining({ cTeNumber: "987654" }),
    );
  });
});
