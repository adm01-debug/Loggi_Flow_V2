import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within, act } from "@testing-library/react";

const { rteMock, confirmMock, toastError } = vi.hoisted(() => ({
  rteMock: {
    cancelPickup: vi.fn(),
    reschedulePickup: vi.fn(),
    getAvailablePickupDates: vi.fn(),
    getPickupByProtocol: vi.fn(),
    createPickupByQuotation: vi.fn(),
    pickupRescheduleOrFinalize: vi.fn(),
    isCanceling: false,
    isRescheduling: false,
    pickupResult: undefined as unknown,
    availableDatesResult: undefined as unknown,
  },
  confirmMock: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => rteMock,
}));

// Etapa 076: a criacao por cotacao so aparece com a flag ligada.
const flagMock = vi.hoisted(() => ({ ligada: false }));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlag: () => ({ isEnabled: flagMock.ligada, isLoading: false }),
}));

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => ({ confirm: confirmMock }),
}));

vi.mock("sonner", () => ({
  toast: { error: toastError, success: vi.fn() },
}));

import { RTEPickupActions } from "./RTEPickupActions";

function resetRte() {
  rteMock.cancelPickup.mockReset();
  rteMock.reschedulePickup.mockReset();
  rteMock.getAvailablePickupDates.mockReset();
  rteMock.getPickupByProtocol.mockReset();
  rteMock.createPickupByQuotation.mockReset();
  rteMock.pickupRescheduleOrFinalize.mockReset();
  rteMock.isCanceling = false;
  rteMock.isRescheduling = false;
  rteMock.pickupResult = undefined;
  rteMock.availableDatesResult = undefined;
}

const campoProtocolo = () => screen.getByPlaceholderText("Protocolo RTE");
const botao = (nome: RegExp | string) =>
  screen.getByRole("button", { name: nome });

describe("RTEPickupActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRte();
  });

  it("sem a flag da etapa 076, a criação por cotação fica escondida", () => {
    flagMock.ligada = false;
    render(<RTEPickupActions coletaId="c1" />);
    expect(screen.queryByRole("button", { name: /Criar pela cotação/ })).toBeNull();
  });

  it("com a flag ligada, cria a coleta pela cotação e manda o coletaId", () => {
    flagMock.ligada = true;
    const onActionComplete = vi.fn();
    render(
      <RTEPickupActions coletaId="c1" onActionComplete={onActionComplete} />,
    );

    act(() => {
      fireEvent.click(botao(/Criar pela cotação/));
    });
    act(() => {
      fireEvent.change(screen.getByPlaceholderText("Ex: QT-12345"), {
        target: { value: "QT-777" },
      });
    });
    act(() => {
      fireEvent.click(botao(/^Criar coleta$/));
    });

    expect(rteMock.createPickupByQuotation).toHaveBeenCalledWith({
      body: { QuotationId: "QT-777" },
      coletaId: "c1",
    });
    expect(onActionComplete).toHaveBeenCalled();
    flagMock.ligada = false;
  });

  it("protocolo salvo na coleta já vem preenchido no campo", () => {
    flagMock.ligada = false;
    render(<RTEPickupActions protocoloInicial="55" />);
    expect(campoProtocolo()).toHaveValue(55);
  });

  it("ocorrência sem motivo não é enviada", () => {
    render(<RTEPickupActions pickupIdInicial="900" />);
    act(() => {
      fireEvent.click(botao(/Ocorrência/));
    });
    act(() => {
      fireEvent.click(botao(/Registrar ocorrência/));
    });

    expect(rteMock.pickupRescheduleOrFinalize).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith("Escolha o motivo da baixa");
  });

  it("ocorrência com motivo manda id, motivo, observação e finalização", () => {
    const onActionComplete = vi.fn();
    render(
      <RTEPickupActions pickupIdInicial="900" onActionComplete={onActionComplete} />,
    );
    act(() => {
      fireEvent.click(botao(/Ocorrência/));
    });
    act(() => {
      fireEvent.change(screen.getByPlaceholderText("Ex: 1"), {
        target: { value: "7" },
      });
      fireEvent.change(screen.getByPlaceholderText("O que aconteceu no portão"), {
        target: { value: "portão fechado" },
      });
    });
    act(() => {
      fireEvent.click(botao(/Registrar ocorrência/));
    });

    expect(rteMock.pickupRescheduleOrFinalize).toHaveBeenCalledWith({
      pickupId: 900,
      writeoffId: 7,
      writeoffObservation: "portão fechado",
      finalizingOccurrence: true,
    });
    expect(onActionComplete).toHaveBeenCalled();
  });

  it("desmarcar finalizar mantém a coleta aberta", () => {
    render(<RTEPickupActions pickupIdInicial="900" />);
    act(() => {
      fireEvent.click(botao(/Ocorrência/));
    });
    act(() => {
      fireEvent.change(screen.getByPlaceholderText("Ex: 1"), {
        target: { value: "7" },
      });
      fireEvent.click(screen.getByRole("checkbox"));
    });
    act(() => {
      fireEvent.click(botao(/Registrar ocorrência/));
    });

    expect(rteMock.pickupRescheduleOrFinalize).toHaveBeenCalledWith(
      expect.objectContaining({ finalizingOccurrence: false }),
    );
  });

  it("desabilita as ações enquanto não há protocolo", () => {
    render(<RTEPickupActions />);
    expect(botao(/Consultar/)).toBeDisabled();
    expect(botao(/Datas Disponíveis/)).toBeDisabled();
    expect(botao(/Reagendar/)).toBeDisabled();
    expect(botao(/Cancelar Coleta/)).toBeDisabled();
  });

  it("preenche o protocolo inicial a partir da prop e habilita as ações", () => {
    render(<RTEPickupActions protocolNumber={123} />);
    expect(campoProtocolo()).toHaveValue(123);
    expect(botao(/Consultar/)).toBeEnabled();
    expect(botao(/Cancelar Coleta/)).toBeEnabled();
  });

  it("habilita as ações ao digitar o protocolo", () => {
    render(<RTEPickupActions />);
    fireEvent.change(campoProtocolo(), { target: { value: "77" } });
    expect(botao(/Consultar/)).toBeEnabled();
  });

  it("consulta a coleta pelo protocolo numérico", () => {
    render(<RTEPickupActions protocolNumber={555} />);
    fireEvent.click(botao(/Consultar/));
    expect(rteMock.getPickupByProtocol).toHaveBeenCalledWith({
      protocol: 555,
    });
  });

  it("busca datas disponíveis e mostra o resultado em lista", () => {
    rteMock.availableDatesResult = {
      data: ["2026-12-10T10:00:00", "2026-12-11T10:00:00"],
    };
    render(<RTEPickupActions protocolNumber={9} />);
    expect(
      screen.queryByText("Datas Disponíveis", { selector: "div" }),
    ).toBeNull();

    fireEvent.click(botao(/Datas Disponíveis/));

    expect(rteMock.getAvailablePickupDates).toHaveBeenCalledWith({
      protocol: 9,
    });
    expect(screen.getByText("10/12/2026")).toBeInTheDocument();
    expect(screen.getByText("11/12/2026")).toBeInTheDocument();
  });

  it("avisa quando as datas chegam em formato inesperado", () => {
    rteMock.availableDatesResult = { data: { foo: "bar" } };
    render(<RTEPickupActions protocolNumber={9} />);
    fireEvent.click(botao(/Datas Disponíveis/));
    expect(
      screen.getByText("Dados recebidos - verifique o formato"),
    ).toBeInTheDocument();
  });

  it("clicar numa data disponível abre o reagendamento já preenchido", () => {
    rteMock.availableDatesResult = { data: ["2026-12-10T10:00"] };
    render(<RTEPickupActions protocolNumber={9} />);
    fireEvent.click(botao(/Datas Disponíveis/));
    fireEvent.click(screen.getByText("10/12/2026"));

    const dialogo = screen.getByRole("dialog");
    expect(
      within(dialogo).getByText("Reagendar Coleta RTE"),
    ).toBeInTheDocument();
    expect(
      (
        dialogo.querySelector(
          'input[type="datetime-local"]',
        ) as HTMLInputElement
      ).value,
    ).toBe("2026-12-10T10:00");
  });

  it("pede confirmação antes de cancelar, e só cancela se confirmado", () => {
    const onActionComplete = vi.fn();
    render(
      <RTEPickupActions
        protocolNumber={42}
        onActionComplete={onActionComplete}
      />,
    );
    fireEvent.click(botao(/Cancelar Coleta/));

    // Clicar no botão só abre a confirmação — ainda não cancela nada.
    expect(rteMock.cancelPickup).not.toHaveBeenCalled();
    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(confirmMock.mock.calls[0][0]).toMatchObject({
      type: "danger",
      description: expect.stringContaining("42"),
    });

    // Confirmar é o que de fato cancela o protocolo na Rodonaves.
    act(() => {
      confirmMock.mock.calls[0][0].onConfirm();
    });
    expect(rteMock.cancelPickup).toHaveBeenCalledWith({ protocol: 42 });
    expect(onActionComplete).toHaveBeenCalledTimes(1);
  });

  it("desabilita o cancelamento enquanto cancela", () => {
    rteMock.isCanceling = true;
    render(<RTEPickupActions protocolNumber={42} />);
    expect(botao(/Cancelar Coleta/)).toBeDisabled();
  });

  it("mostra o resultado da coleta consultada", () => {
    rteMock.pickupResult = {
      data: {
        Protocol: 8080,
        Status: "AGENDADA",
        PickupDate: "2026-12-15T12:00:00",
        Address: "Rua A, 10",
      },
    };
    render(<RTEPickupActions protocolNumber={8080} />);
    expect(screen.getByText("Coleta RTE")).toBeInTheDocument();
    expect(screen.getByText("AGENDADA")).toBeInTheDocument();
    expect(screen.getByText("15/12/2026")).toBeInTheDocument();
    expect(screen.getByText("Rua A, 10")).toBeInTheDocument();
  });

  it("usa campos em minúsculo e N/A quando o resultado vem incompleto", () => {
    rteMock.pickupResult = { data: { protocol: 7 } };
    render(<RTEPickupActions protocolNumber={7} />);
    expect(screen.getByText("N/A")).toBeInTheDocument();
    expect(screen.queryByText(/Rua/)).toBeNull();
  });

  it("reagenda com a data informada em ISO e fecha o diálogo", () => {
    const onActionComplete = vi.fn();
    render(
      <RTEPickupActions
        protocolNumber={31}
        onActionComplete={onActionComplete}
      />,
    );
    fireEvent.click(botao("Reagendar"));
    const dialogo = screen.getByRole("dialog");
    const campoData = dialogo.querySelector(
      'input[type="datetime-local"]',
    ) as HTMLInputElement;
    fireEvent.change(campoData, { target: { value: "2026-12-20T09:30" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: /Reagendar/ }));

    expect(rteMock.reschedulePickup).toHaveBeenCalledWith({
      protocol: 31,
      pickupDate: new Date("2026-12-20T09:30").toISOString(),
    });
    expect(onActionComplete).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("recusa reagendar sem nova data", () => {
    render(<RTEPickupActions protocolNumber={31} />);
    fireEvent.click(botao("Reagendar"));
    const dialogo = screen.getByRole("dialog");
    fireEvent.click(within(dialogo).getByRole("button", { name: /Reagendar/ }));
    expect(toastError).toHaveBeenCalledWith("Informe protocolo e nova data");
    expect(rteMock.reschedulePickup).not.toHaveBeenCalled();
  });

  it("recusa reagendar com protocolo apagado no diálogo", () => {
    render(<RTEPickupActions protocolNumber={31} />);
    fireEvent.click(botao("Reagendar"));
    const dialogo = screen.getByRole("dialog");
    fireEvent.change(within(dialogo).getByRole("spinbutton"), {
      target: { value: "" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: /Reagendar/ }));
    expect(toastError).toHaveBeenCalledWith("Informe protocolo e nova data");
    expect(rteMock.reschedulePickup).not.toHaveBeenCalled();
  });

  it("Cancelar no diálogo de reagendamento fecha sem chamar a API", () => {
    render(<RTEPickupActions protocolNumber={31} />);
    fireEvent.click(botao("Reagendar"));
    const dialogo = screen.getByRole("dialog");
    fireEvent.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(rteMock.reschedulePickup).not.toHaveBeenCalled();
  });

  it("desabilita o botão do diálogo enquanto reagenda", () => {
    rteMock.isRescheduling = true;
    render(<RTEPickupActions protocolNumber={31} />);
    fireEvent.click(botao("Reagendar"));
    const dialogo = screen.getByRole("dialog");
    expect(
      within(dialogo).getByRole("button", { name: /Reagendar/ }),
    ).toBeDisabled();
  });

  it("Esc com data preenchida pede confirmação em vez de fechar", () => {
    render(<RTEPickupActions protocolNumber={31} />);
    fireEvent.click(botao("Reagendar"));
    const dialogo = screen.getByRole("dialog");
    fireEvent.change(
      dialogo.querySelector('input[type="datetime-local"]') as HTMLInputElement,
      { target: { value: "2026-12-20T09:30" } },
    );
    fireEvent.keyDown(dialogo, { key: "Escape", code: "Escape" });

    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(confirmMock.mock.calls[0][0]).toMatchObject({
      title: "Descartar o que foi digitado?",
    });
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    // Confirmar o descarte é o que realmente fecha o diálogo.
    act(() => {
      confirmMock.mock.calls[0][0].onConfirm();
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
