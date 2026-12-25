// E018 — o rastreio público usa os tokens do tema claro, mesmo com o app no
// tema escuro: sem branco, cinza ou verde fixos que herdavam a cor do escuro.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const ENTREGA = vi.hoisted(() => ({
  numero_entrega: "E-1",
  status: "em_transito",
  codigo_rastreamento: "ABC123",
  nf_remessa: "999",
  previsao_entrega: "2026-12-30T12:00:00Z",
  data_despacho: "2026-12-20T12:00:00Z",
  data_entrega_efetiva: null,
  recebedor: null,
  created_at: "2026-12-19T12:00:00Z",
  updated_at: "2026-12-20T12:00:00Z",
  endereco_entrega: "Rua A, 1",
  comprovante_entrega_url: null,
  cliente_razao_social: "Cliente Teste",
}));

vi.mock("@/integrations/supabase/client", () => {
  const dados: Record<string, unknown> = {
    get_public_tracking: ENTREGA,
    is_public_tracking_enabled: true,
  };
  const rpc = (nome: string) => {
    const resposta = { data: dados[nome] ?? [], error: null };
    return Object.assign(Promise.resolve(resposta), {
      maybeSingle: () => Promise.resolve(resposta),
    });
  };
  return { supabase: { rpc } };
});

import RastreamentoPublico from "@/pages/RastreamentoPublico";

/** Classe com cor fixa: `bg-white` ou qualquer tom de slate/green. */
const temCorFixa = (classe: string) =>
  classe
    .split(/\s+/)
    .some(
      (token) =>
        token.endsWith("bg-white") ||
        token.includes("-slate-") ||
        token.includes("-green-"),
    );

async function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/rastrear/ABC123"]}>
        <Routes>
          <Route
            path="/rastrear/:trackingCode"
            element={<RastreamentoPublico />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole("button", { name: "Compartilhar no WhatsApp" });
  return utils;
}

describe("RastreamentoPublico — tema claro de verdade (E018)", () => {
  it("a raiz da tela aplica os tokens claros", async () => {
    const { container } = await renderizar();
    const raiz = container.firstElementChild as HTMLElement;
    expect(raiz.classList.contains("light")).toBe(true);
    expect(raiz.classList.contains("bg-background")).toBe(true);
    expect(raiz.classList.contains("text-foreground")).toBe(true);
  });

  it("nenhum elemento usa branco, cinza slate ou verde fixos", async () => {
    const { container } = await renderizar();
    const comCorFixa = [...container.querySelectorAll("[class]")]
      .map((el) => el.getAttribute("class") ?? "")
      .filter(temCorFixa);
    expect(comCorFixa).toEqual([]);
  });

  it("campo, copiar, WhatsApp e Compartilhar usam tokens do tema", async () => {
    await renderizar();
    expect(
      screen.getByPlaceholderText("Código de rastreio ou número da NF")
        .className,
    ).toContain("bg-card");
    expect(
      screen.getByRole("button", { name: "Copiar link de rastreio" }).className,
    ).toContain("hover:bg-muted");
    const whatsapp = screen.getByRole("button", {
      name: "Compartilhar no WhatsApp",
    });
    expect(whatsapp.className).toContain("text-foreground");
    expect(whatsapp.className).toContain("hover:bg-muted");
    const compartilhar = screen.getByRole("button", {
      name: /Compartilhar com alguém/,
    });
    expect(compartilhar.className).toContain("border-border");
    expect(screen.getByText("Compartilhar com alguém").className).toContain(
      "text-foreground",
    );
  });
});
