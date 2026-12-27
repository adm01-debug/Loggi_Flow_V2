import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";

import { makeQueryClient } from "@/test/renderWithQuery";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke } },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [], isLoading: false }),
}));
// Comprovante de ocorrencia hoje e 403 na matriz: liberado aqui so para
// conferir o que a tela manda quando o botao estiver ativo.
vi.mock("@/lib/rodonaves", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rodonaves")>()),
  canDispatch: () => true,
}));

import { RTEDeliveryReceipts } from "./RTEDeliveryReceipts";

const BASE64 = "QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo=";

function responde(data: unknown) {
  invoke.mockResolvedValue({ data: { success: true, data }, error: null });
}

async function montar(aba?: RegExp) {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <RTEDeliveryReceipts />
    </QueryClientProvider>,
  );
  if (aba) await user.click(screen.getByRole("tab", { name: aba }));
  return user;
}

const corpoEnviado = () => invoke.mock.calls[0][1].body;

describe("RTEDeliveryReceipts", () => {
  beforeEach(() => invoke.mockReset());

  it("mostra a imagem que a API devolve em `image`", async () => {
    responde({ image: BASE64, message: null });
    const user = await montar();
    await user.click(
      screen.getByRole("button", { name: /comprovante normal/i }),
    );

    const img = await screen.findByRole("img", { name: "Comprovante" });
    expect(img.getAttribute("src")).toBe(`data:image/jpeg;base64,${BASE64}`);
  });

  it("o comprovante por protocolos aparece na tela, com a falha de cada um", async () => {
    responde({
      data: [
        { image: `data:image/png;base64,${BASE64}` },
        { protocolNumber: "222", _error: "nao encontrado" },
      ],
      _requested: 2,
    });
    const user = await montar(/lote/i);
    await user.type(
      screen.getByLabelText(/separados por vírgula/i),
      "111, 222",
    );
    await user.click(
      screen.getByRole("button", { name: /baixar por protocolos/i }),
    );

    const img = await screen.findByRole("img", { name: "Comprovante 1" });
    expect(img.getAttribute("src")).toBe(`data:image/png;base64,${BASE64}`);
    expect(screen.getByText(/protocolo 222.*nao encontrado/i)).toBeTruthy();
  });

  it("protocolo sem comprovante (204) nao some nem muda a numeracao", async () => {
    responde({ data: [null, { image: BASE64 }], _requested: 2 });
    const user = await montar(/lote/i);
    await user.type(
      screen.getByLabelText(/separados por vírgula/i),
      "111, 222",
    );
    await user.click(
      screen.getByRole("button", { name: /baixar por protocolos/i }),
    );

    expect(
      await screen.findByRole("img", { name: "Comprovante 2" }),
    ).toBeTruthy();
    expect(screen.getByText(/comprovante 1: sem imagem/i)).toBeTruthy();
  });

  it("o download em lote manda `protocols`, que a edge usa na rota alternativa", async () => {
    responde({ url: "https://s3.amazonaws.com/lote.zip" });
    const user = await montar(/lote/i);
    await user.type(
      screen.getByLabelText(/separados por vírgula/i),
      "111, 222",
    );
    await user.click(screen.getByRole("button", { name: /download em lote/i }));

    await waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(corpoEnviado().protocols).toEqual(["111", "222"]);
    expect(corpoEnviado().body).toEqual({ protocolNumber: ["111", "222"] });
  });

  it("manda billOfLadingId como texto no comprovante de ocorrencia", async () => {
    responde([]);
    const user = await montar(/ocorrência/i);
    await user.type(screen.getByLabelText(/bill of lading/i), "4567");
    await user.type(screen.getByLabelText(/código ocorrência/i), "1");
    await user.click(screen.getByRole("button", { name: /^comprovante$/i }));

    await waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(corpoEnviado().billOfLadingId).toBe("4567");
  });
});
