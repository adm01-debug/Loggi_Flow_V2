import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/hooks/common/useMediaQuery", () => ({
  useIsMobile: () => false,
}));

import { CinematicHUD } from "./CinematicHUD";

describe("CinematicHUD — rótulos refletem o estado real", () => {
  it("sem dado ao vivo e sem sincronia não afirma sinal nominal", () => {
    render(<CinematicHUD />);
    expect(screen.queryByText(/NOMINAL/)).toBeNull();
    expect(screen.getByText("SEM DADO AO VIVO")).toBeTruthy();
    expect(screen.getByText("SINAL_PARADO")).toBeTruthy();
  });

  it("com dado ao vivo mostra a hora da última sincronia", () => {
    const lastSync = new Date(2026, 11, 14, 9, 7);
    render(<CinematicHUD isLiveData lastSync={lastSync} />);
    expect(screen.getByText(/SYNC 09:07/)).toBeTruthy();
    expect(screen.getByText("DADO AO VIVO")).toBeTruthy();
  });
});
