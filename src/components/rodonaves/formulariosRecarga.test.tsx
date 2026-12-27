import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { withQuery } from "@/test/renderWithQuery";
import { haTrabalhoEmAndamento } from "@/lib/momentoSeguro";
import { CHAVE_ORIGENS } from "@/lib/rodonaves/origens";

const chamada = vi.fn((_vars: unknown, opcoes?: { onSuccess?: () => void }) =>
  opcoes?.onSuccess?.(),
);

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () =>
    new Proxy(
      {},
      {
        get: (_alvo, nome: string) =>
          /Result$|Consultado$|^is[A-Z]/.test(nome) ? undefined : chamada,
      },
    ),
}));
// O seletor real reaplica a origem a cada render (laço que já existe na main) e
// prenderia o act(); aqui ela é aplicada uma vez só.
vi.mock("./RTEOrigemSelector", async () => {
  const { useEffect, useRef } = await import("react");
  const { origemPadrao, ...resto } = await import("@/lib/rodonaves/origens");
  type Aplicar = (origem: (typeof resto.ORIGENS_DECLARADAS)[number]) => void;
  return {
    RTEOrigemSelector: (props: { onOrigemSelecionada: Aplicar }) => {
      const aplicada = useRef(false);
      useEffect(() => {
        const origem = origemPadrao();
        if (aplicada.current || !origem) return;
        aplicada.current = true;
        props.onOrigemSelecionada(origem);
      }, [props]);
      return null;
    },
  };
});
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlag: () => false,
  useModoAprovacaoColeta: () => ({ modo: "confirmar" }),
}));
vi.mock("@/lib/edgeClient", () => ({
  invokeEdge: vi.fn(async () => ({ success: true, data: [] })),
}));
vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => ({ confirm: vi.fn() }),
}));

import { RodonavesQuotation } from "@/components/freight/RodonavesQuotation";
import { RTEAdvancedPickup } from "./RTEAdvancedPickup";
import { RTEAdvancedQuotation } from "./RTEAdvancedQuotation";
import { RTECustomerManager } from "./RTECustomerManager";
import { RTESelfAttendance } from "./RTESelfAttendance";

// Sem foco no campo: só a marca do formulário pode segurar a recarga.
const digitar = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id) as HTMLElement, {
    target: { value },
  });
const clicar = (name: RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const abrirAba = (name: RegExp) =>
  fireEvent.mouseDown(screen.getByRole("tab", { name }), { button: 0 });
const segura = () => Boolean(haTrabalhoEmAndamento());

describe("formulários de página seguram a recarga de versão nova", () => {
  beforeEach(() => {
    localStorage.clear();
    chamada.mockClear();
  });

  it("cotação Rodonaves: marca ao digitar e solta ao voltar ao início, enviar ou sair", () => {
    const tela = render(<RodonavesQuotation />, { wrapper: withQuery() });
    expect(segura()).toBe(false);

    digitar("rodonaves-peso", "10");
    expect(segura()).toBe(true);
    digitar("rodonaves-peso", "");
    expect(segura()).toBe(false);

    digitar("rodonaves-cep-origem", "01001000");
    digitar("rodonaves-cep-destino", "74000000");
    digitar("rodonaves-peso", "10");
    clicar(/Consultar Rodonaves/);
    expect(segura()).toBe(false);

    digitar("cub-length", "120");
    expect(segura()).toBe(true);
    tela.unmount();
    expect(segura()).toBe(false);
  });

  it("prazo não dá como enviados os campos que não foram junto", () => {
    const tela = render(<RodonavesQuotation />, { wrapper: withQuery() });
    digitar("rodonaves-cep-origem", "01001000");
    digitar("rodonaves-cep-destino", "74000000");
    digitar("rodonaves-peso", "10");
    clicar(/Calcular Prazo/);
    expect(segura()).toBe(true);
    digitar("rodonaves-peso", "");
    expect(segura()).toBe(false);
    tela.unmount();
  });

  it("envio que falha mantém a marca", () => {
    chamada.mockImplementationOnce(() => undefined);
    const tela = render(<RTEAdvancedPickup />, { wrapper: withQuery() });
    abrirAba(/Automática/);
    digitar("rte-coleta-avancada-chave-nf-e", "123");
    clicar(/Gerar Coleta Automática/);
    expect(segura()).toBe(true);
    clicar(/Gerar Coleta Automática/);
    expect(segura()).toBe(false);
    tela.unmount();
  });

  it("um formulário que sai não apaga a marca do outro", () => {
    const cotacao = render(<RodonavesQuotation />, { wrapper: withQuery() });
    const outra = render(<RTESelfAttendance />, { wrapper: withQuery() });
    digitar("rodonaves-peso", "10");
    digitar("rte-autoatendimento-nome-da-cidade", "Goiânia");
    outra.unmount();
    expect(segura()).toBe(true);
    cotacao.unmount();
    expect(segura()).toBe(false);
  });

  it("autoatendimento: a consulta solta só os campos que ela envia", () => {
    const tela = render(<RTESelfAttendance />, { wrapper: withQuery() });
    digitar("rte-autoatendimento-nome-da-cidade", "Goiânia");
    digitar("rte-autoatendimento-cep", "74000000");
    clicar(/Buscar Cidade/);
    expect(segura()).toBe(true);
    clicar(/Cidade por CEP/);
    expect(segura()).toBe(false);
    tela.unmount();
  });

  it("cotação avançada: origem cadastrada não conta como digitação", () => {
    localStorage.setItem(
      CHAVE_ORIGENS,
      JSON.stringify({ "207": { cep: "01001000", cnpj: "11222333000181" } }),
    );
    const tela = render(<RTEAdvancedQuotation />, { wrapper: withQuery() });
    expect(screen.getByLabelText("CEP Origem *")).toHaveProperty(
      "value",
      "01001000",
    );
    expect(segura()).toBe(false);

    digitar("rte-cot-avancada-cep-origem", "99999999");
    expect(segura()).toBe(true);
    digitar("rte-cot-avancada-cep-origem", "01001000");
    expect(segura()).toBe(false);

    abrirAba(/Contato/);
    digitar("rte-cot-avancada-id-da-cotacao", "QT-1");
    expect(segura()).toBe(true);
    clicar(/Atualizar Contato/);
    expect(segura()).toBe(false);
    tela.unmount();
  });

  it("clientes: marca, solta depois da busca que deu certo", async () => {
    const tela = render(<RTECustomerManager />, { wrapper: withQuery() });
    digitar("rte-clientes-cnpj-cpf", "11222333000181");
    expect(segura()).toBe(true);
    clicar(/^Buscar$/);
    await waitFor(() => expect(segura()).toBe(false));
    tela.unmount();
  });
});
