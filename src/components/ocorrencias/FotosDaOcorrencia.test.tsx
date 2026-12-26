import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FotosDaOcorrencia } from "./FotosDaOcorrencia";

const createSignedUrl = vi.hoisted(() => vi.fn());
const from = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from } },
}));

const BASE = "https://exemplo.supabase.co/storage/v1/object/sign";
const GRAVADA = `${BASE}/ocorrencias-fotos/u1/a.jpg?token=vencido`;
const NOVA = `${BASE}/ocorrencias-fotos/u1/a.jpg?token=novo`;

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <FotosDaOcorrencia fotos={[GRAVADA]} />
    </QueryClientProvider>,
  );
}

describe("FotosDaOcorrencia", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    from.mockReturnValue({ createSignedUrl });
  });

  it("exibe e abre a foto com link assinado na hora, de TTL curto", async () => {
    createSignedUrl.mockResolvedValue({
      data: { signedUrl: NOVA },
      error: null,
    });
    const abrir = vi.spyOn(window, "open").mockReturnValue(null);
    renderizar();

    expect(
      screen.getByRole("status", { name: "Carregando foto 1" }),
    ).toBeInTheDocument();
    expect(await screen.findByAltText("Foto 1")).toHaveAttribute("src", NOVA);
    expect(from).toHaveBeenCalledWith("ocorrencias-fotos");
    expect(createSignedUrl).toHaveBeenCalledWith("u1/a.jpg", 600);

    fireEvent.click(
      screen.getByRole("button", { name: "Abrir foto 1 da ocorrência" }),
    );
    expect(abrir).toHaveBeenCalledWith(NOVA, "_blank", "noopener,noreferrer");
    abrir.mockRestore();
  });

  it("cai na URL gravada quando a assinatura falha", async () => {
    createSignedUrl.mockResolvedValue({
      data: null,
      error: new Error("sem rede"),
    });
    renderizar();

    expect(await screen.findByAltText("Foto 1")).toHaveAttribute(
      "src",
      GRAVADA,
    );
  });
});
