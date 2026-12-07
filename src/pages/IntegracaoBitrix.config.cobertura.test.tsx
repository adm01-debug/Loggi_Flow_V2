import * as React from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const h = vi.hoisted(() => ({
  salvar: vi.fn(),
  upsert: vi.fn(),
  upsertError: null as unknown,
  spaRows: [] as Array<{ key: string; value: unknown }>,
  config: null as null | Record<string, unknown>,
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [], isLoading: false }),
}));
vi.mock("@/hooks/integrations/useBitrixConfig", () => ({
  useBitrixConfig: () => ({
    data: h.config,
    salvar: { mutateAsync: h.salvar },
  }),
}));
vi.mock("@/components/integrations/BitrixFieldMapping", () => ({
  BitrixFieldMapping: () => null,
}));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/integrations/supabase/client", () => {
  const criar = (tabela: string) => {
    let contagem = false;
    const b: Record<string, unknown> = {
      select: (_c?: string, o?: { head?: boolean }) => {
        contagem = Boolean(o?.head);
        return b;
      },
      upsert: (rows: unknown, opts: unknown) => {
        h.upsert(tabela, rows, opts);
        return Promise.resolve({ error: h.upsertError });
      },
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => {
        let r: unknown = { data: [], error: null };
        if (contagem) r = { data: null, count: 0, error: null };
        else if (tabela === "business_rules_config")
          r = { data: h.spaRows, error: null };
        return Promise.resolve(r).then(ok, ko);
      },
    };
    for (const m of ["order", "limit", "in", "eq"]) b[m] = () => b;
    return b;
  };
  return {
    supabase: { from: criar, functions: { invoke: vi.fn() } },
  };
});

import IntegracaoBitrix from "./IntegracaoBitrix";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const spy = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <IntegracaoBitrix />
    </QueryClientProvider>,
  );
  return { spy };
}

async function abrirConfiguracoes() {
  const aba = await screen.findByRole("tab", { name: "Configurações" });
  fireEvent.mouseDown(aba, { button: 0 });
  return screen.findByPlaceholderText(/seu-dominio\.bitrix24/);
}

const campoSpa = (rotulo: string) =>
  screen.getByLabelText(rotulo) as HTMLInputElement;

beforeEach(() => {
  vi.clearAllMocks();
  h.config = null;
  h.upsertError = null;
  h.spaRows = [];
  h.salvar.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("IntegracaoBitrix — Abrir CRM", () => {
  it("sem URL de webhook informada avisa em vez de abrir o CRM", async () => {
    const abrir = vi.spyOn(window, "open").mockReturnValue(null);
    montar();
    fireEvent.click(await screen.findByRole("button", { name: /Abrir CRM/ }));
    expect(h.toast.info).toHaveBeenCalledWith(
      "Configure a URL do webhook do Bitrix24 para abrir o CRM.",
    );
    expect(abrir).not.toHaveBeenCalled();
  });

  it("com URL digitada abre somente o dominio, em nova aba segura", async () => {
    const abrir = vi.spyOn(window, "open").mockReturnValue(null);
    montar();
    const campo = await abrirConfiguracoes();
    fireEvent.change(campo, {
      target: { value: " https://acme.bitrix24.com.br/rest/1/chave/ " },
    });
    fireEvent.click(screen.getByRole("button", { name: /Abrir CRM/ }));
    expect(abrir).toHaveBeenCalledWith(
      "https://acme.bitrix24.com.br",
      "_blank",
      "noopener,noreferrer",
    );
  });
});

describe("IntegracaoBitrix — webhook", () => {
  it("o campo e mascarado e mostra o webhook ja salvo", async () => {
    h.config = {
      is_active: true,
      webhook_url: "https://a.bitrix24.com/rest/1/k/",
    };
    montar();
    const campo = (await abrirConfiguracoes()) as HTMLInputElement;
    expect(campo).toHaveAttribute("type", "password");
    expect(campo.value).toBe("https://a.bitrix24.com/rest/1/k/");
  });

  it("Salvar envia a URL digitada e confirma", async () => {
    const { spy } = montar();
    const campo = await abrirConfiguracoes();
    fireEvent.change(campo, {
      target: { value: "https://acme.bitrix24.com.br/rest/1/chave/" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(h.toast.success).toHaveBeenCalledWith(
        "Configuração salva com sucesso!",
      ),
    );
    expect(h.salvar).toHaveBeenCalledWith({
      webhook_url: "https://acme.bitrix24.com.br/rest/1/chave/",
    });
    expect(spy).not.toHaveBeenCalledWith({ queryKey: ["bitrix-spa-ids"] });
  });

  it("Salvar sem digitar mantem o webhook ja salvo (nao grava vazio)", async () => {
    h.config = {
      is_active: true,
      webhook_url: "https://a.bitrix24.com/rest/1/k/",
    };
    montar();
    await abrirConfiguracoes();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(h.salvar).toHaveBeenCalledTimes(1));
    expect(h.salvar).toHaveBeenCalledWith({
      webhook_url: "https://a.bitrix24.com/rest/1/k/",
    });
  });

  it("Abrir CRM usa o webhook salvo quando nada foi digitado", async () => {
    h.config = {
      is_active: true,
      webhook_url: "https://salvo.bitrix24.com.br/rest/1/k/",
    };
    const abrir = vi.spyOn(window, "open").mockReturnValue(null);
    montar();
    fireEvent.click(await screen.findByRole("button", { name: /Abrir CRM/ }));
    expect(h.toast.info).not.toHaveBeenCalled();
    expect(abrir).toHaveBeenCalledWith(
      "https://salvo.bitrix24.com.br",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("falha ao salvar mostra aviso com a acao e o detalhe", async () => {
    h.salvar.mockRejectedValue(new Error("falha de gravacao"));
    montar();
    const campo = await abrirConfiguracoes();
    fireEvent.change(campo, { target: { value: "https://x.bitrix24.com/r/" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledTimes(1));
    const texto = h.toast.error.mock.calls[0][0] as string;
    expect(texto).toContain("Não foi possível salvar a configuração");
    expect(texto).toContain("falha de gravacao");
    expect(h.toast.success).not.toHaveBeenCalled();
  });
});

describe("IntegracaoBitrix — IDs das SPAs", () => {
  it("preenche os campos com os valores salvos e permite editar", async () => {
    h.spaRows = [
      { key: "bitrix_spa_coletas_id", value: 11 },
      { key: "bitrix_spa_entregas_id", value: "22" },
      { key: "bitrix_spa_ocorrencias_id", value: null },
    ];
    montar();
    await abrirConfiguracoes();
    await waitFor(() => expect(campoSpa("Coletas").value).toBe("11"));
    expect(campoSpa("Entregas").value).toBe("22");
    expect(campoSpa("Ocorrencias").value).toBe("");
    fireEvent.change(campoSpa("Ocorrencias"), { target: { value: "33" } });
    expect(campoSpa("Ocorrencias").value).toBe("33");
  });

  it("Salvar IDs grava as tres chaves com upsert por key e invalida a consulta", async () => {
    h.spaRows = [
      { key: "bitrix_spa_coletas_id", value: 11 },
      { key: "bitrix_spa_entregas_id", value: 22 },
    ];
    const { spy } = montar();
    await abrirConfiguracoes();
    await waitFor(() => expect(campoSpa("Coletas").value).toBe("11"));
    fireEvent.change(campoSpa("Ocorrencias"), { target: { value: "33" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar IDs" }));
    await waitFor(() =>
      expect(h.toast.success).toHaveBeenCalledWith("IDs das SPAs salvos."),
    );
    expect(h.upsert).toHaveBeenCalledWith(
      "business_rules_config",
      [
        {
          key: "bitrix_spa_coletas_id",
          value: "11",
          description: "ID SPA de Compras no Bitrix24",
        },
        {
          key: "bitrix_spa_entregas_id",
          value: "22",
          description: "ID SPA de Entregas no Bitrix24",
        },
        {
          key: "bitrix_spa_ocorrencias_id",
          value: "33",
          description: "ID SPA de Ocorrencias no Bitrix24",
        },
      ],
      { onConflict: "key" },
    );
    expect(spy).toHaveBeenCalledWith({ queryKey: ["bitrix-spa-ids"] });
  });

  it("ID vazio, decimal ou negativo e recusado sem gravar nada", async () => {
    montar();
    await abrirConfiguracoes();
    fireEvent.click(screen.getByRole("button", { name: "Salvar IDs" }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledTimes(1));
    expect(h.toast.error.mock.calls[0][0]).toContain(
      "Informe um ID numerico para Coletas.",
    );
    fireEvent.change(campoSpa("Coletas"), { target: { value: "5" } });
    fireEvent.change(campoSpa("Entregas"), { target: { value: "2.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar IDs" }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledTimes(2));
    expect(h.toast.error.mock.calls[1][0]).toContain("para Entregas");
    fireEvent.change(campoSpa("Entregas"), { target: { value: "7" } });
    fireEvent.change(campoSpa("Ocorrencias"), { target: { value: "-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar IDs" }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledTimes(3));
    expect(h.toast.error.mock.calls[2][0]).toContain("para Ocorrencias");
    expect(h.upsert).not.toHaveBeenCalled();
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it("erro do banco ao gravar mostra aviso e nao confirma", async () => {
    h.upsertError = new Error("rls negou");
    montar();
    await abrirConfiguracoes();
    fireEvent.change(campoSpa("Coletas"), { target: { value: "1" } });
    fireEvent.change(campoSpa("Entregas"), { target: { value: "2" } });
    fireEvent.change(campoSpa("Ocorrencias"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar IDs" }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledTimes(1));
    expect(h.toast.error.mock.calls[0][0]).toContain(
      "Não foi possível salvar os identificadores",
    );
    expect(h.toast.success).not.toHaveBeenCalled();
  });
});
