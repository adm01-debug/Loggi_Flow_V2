import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { RTERetiradaUnidade } from "./RTERetiradaUnidade";

const estado = vi.hoisted(() => ({
  unidade: null as Record<string, unknown> | null,
  enviados: [] as { telefone: string; entregaId: string }[],
  whatsappAtivo: true,
}));

const resultadoDaMalha = () =>
  Promise.resolve({
    data: estado.unidade ? [{ unidades_transportadora: estado.unidade }] : [],
    error: null,
  });

const ultimaMalha = () => resultadoDaMalha();
const ordenacao = () => ({ limit: ultimaMalha });
const atendido = () => ({ order: ordenacao });
const porCep = () => ({ eq: atendido });
const selecao = () => ({ eq: porCep });
const tabela = () => ({ select: selecao });

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => tabela() },
}));

vi.mock("@/hooks/notifications/useWhatsAppNotification", () => ({
  useWhatsAppNotification: () => ({
    isSending: false,
    whatsappAtivo: estado.whatsappAtivo,
    sendPickupInstructions: (telefone: string, entregaId: string) => {
      estado.enviados.push({ telefone, entregaId });
      return Promise.resolve();
    },
  }),
}));

const montar = (props?: Partial<Parameters<typeof RTERetiradaUnidade>[0]>) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <RTERetiradaUnidade
        entregaId="e-1"
        numeroEntrega="NF-900"
        enderecoEntrega="Rua das Flores, 100 - Centro, Sao Paulo - SP - 01310-100"
        contatoCliente={null}
        {...props}
      />
    </QueryClientProvider>,
  );
};

const unidadeCompleta = () => ({
  codigo: "SPO",
  nome: "Filial Sao Paulo",
  cidade: "Sao Paulo",
  uf: "SP",
  logradouro: "Av. Paulista",
  numero: "1000",
  complemento: null,
  bairro: "Bela Vista",
  cep: "01310100",
  telefone: "1130001000",
  horario_funcionamento: "Seg a Sex 8h-18h",
});

describe("RTERetiradaUnidade", () => {
  beforeEach(() => {
    estado.unidade = null;
    estado.enviados = [];
    estado.whatsappAtivo = true;
  });

  it("avisa quando o endereco da entrega nao tem CEP", () => {
    montar({ enderecoEntrega: "Rua das Flores, 100 - Centro" });
    expect(
      screen.getByText(/nao tem CEP/),
    ).toBeInTheDocument();
  });

  it("avisa quando o CEP nao tem malha gravada", async () => {
    montar();
    const aviso = await screen.findByText(/sem malha gravada/);
    expect(aviso.textContent).toContain("01310100");
  });

  it("lista o que falta cadastrar quando a unidade esta incompleta", async () => {
    estado.unidade = { codigo: "SPO", nome: "Filial Sao Paulo", cidade: "Sao Paulo" };
    montar();
    expect(
      await screen.findByText(/Falta cadastrar logradouro, numero/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Enviar no WhatsApp/ })).toBeDisabled();
  });

  it("mostra o endereco da filial e envia no WhatsApp", async () => {
    estado.unidade = unidadeCompleta();
    montar({ contatoCliente: "11999998888" });
    expect(await screen.findByText(/Av. Paulista, 1000/)).toBeInTheDocument();
    expect(screen.getByText(/Bela Vista/)).toBeInTheDocument();
    expect(screen.getByText(/Seg a Sex 8h-18h/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Enviar no WhatsApp/ }));
    expect(estado.enviados).toEqual([{ telefone: "11999998888", entregaId: "e-1" }]);
  });

  it("usa o titulo de devolucao quando vem da logistica reversa", async () => {
    estado.unidade = unidadeCompleta();
    montar({ titulo: "Devolução na filial" });
    expect(await screen.findByText("Devolução na filial")).toBeInTheDocument();
    expect(screen.queryByText("Retirada na filial")).not.toBeInTheDocument();
  });
});
